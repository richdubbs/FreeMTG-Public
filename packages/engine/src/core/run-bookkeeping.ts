/**
 * The bookkeeping a run of the engine keeps beside its working state, per `Game` (how far its events were turned into triggers, the batches being worked
 * out, ...). A resume point (core/resume.ts) copies all of it with the state and puts it back when a run goes on from there, so the resumed run counts and
 * remembers exactly what the run did at that point. A module keeps such a record in a `runMap()` instead of a plain WeakMap.
 */
import type { Game } from './game';

const MAPS: WeakMap<Game, unknown>[] = [];

/** A WeakMap of per-run bookkeeping, copied with every resume point. */
export function runMap<T>(): WeakMap<Game, T> {
  const m = new WeakMap<Game, T>();
  MAPS.push(m as WeakMap<Game, unknown>);
  return m;
}

/** A copy of a bookkeeping value: maps, sets, arrays and plain records are copied; functions and other values are kept as they are. */
function copy(v: unknown): unknown {
  if (v === null || typeof v !== 'object') return v;
  if (v instanceof Map) return new Map([...v].map(([k, x]) => [k, copy(x)]));
  if (v instanceof Set) return new Set([...v].map(copy));
  if (Array.isArray(v)) return v.map(copy);
  if (Object.getPrototypeOf(v) !== Object.prototype) return v;
  const out: Record<string, unknown> = {};
  for (const k in v) out[k] = copy((v as Record<string, unknown>)[k]);
  return out;
}

export type RunBook = readonly { has: boolean; v: unknown }[];

/** The run's bookkeeping now, copied. */
export function saveRunBook(g: Game): RunBook {
  return MAPS.map((m) => (m.has(g) ? { has: true, v: copy(m.get(g)) } : { has: false, v: undefined }));
}

/** A copy of a saved bookkeeping (a resume point used again keeps its own). */
export function copyRunBook(book: RunBook): RunBook {
  return book.map((b) => ({ has: b.has, v: copy(b.v) }));
}

/** Put the run's bookkeeping back as it was saved (a record made after the save is removed). Each save is put back once. */
export function loadRunBook(g: Game, book: RunBook): void {
  MAPS.forEach((m, i) => {
    const b = book[i];
    if (b?.has === true) m.set(g, b.v);
    else m.delete(g);
  });
}
