/**
 * " (Bob's)" after the name of a permanent or spell when another player controls an object of the same name in that zone too, so a log line says whose
 * it is ("Goblin Piker (Bob's) blocks Goblin Piker (Carol's)"); nothing otherwise, and nothing for a face-down object or one in another zone.
 *
 * Perf: a combat of hundreds of creatures names each of them; `twinNamer` reads the zone once (names and controllers do not change while one batch of
 * lines is written), and `withTwinNamer` lets `whoseIfTwin` use one such reading for everything written inside it.
 */
import type { ObjectId, PlayerId } from '../types/ids';
import type { Game } from './game';

type Zone = 'battlefield' | 'stack';

export function twinNamer(g: Game): (id: ObjectId) => string {
  const index: Partial<Record<Zone, Map<string, Set<PlayerId>>>> = {};
  const byName = (zone: Zone): Map<string, Set<PlayerId>> => {
    let m = index[zone];
    if (m) return m;
    m = new Map();
    for (const id of g.s.zones[zone]) {
      const o = g.s.objects[id];
      if (o === undefined || o.faceDown === true) continue;
      const name = g.nameOf(id);
      let set = m.get(name);
      if (!set) m.set(name, (set = new Set()));
      set.add(o.controller);
    }
    return (index[zone] = m);
  };
  return (id) => {
    const o = g.s.objects[id];
    if (o === undefined || (o.zone !== 'battlefield' && o.zone !== 'stack') || o.faceDown === true) return '';
    const set = byName(o.zone).get(g.nameOf(id));
    return set !== undefined && [...set].some((c) => c !== o.controller) ? ` (${g.player(o.controller).name}'s)` : '';
  };
}

let scoped: { g: Game; namer: (id: ObjectId) => string } | null = null;

/** Runs `fn` with one reading of the zones for every `whoseIfTwin` call inside it (a batch of simultaneous combat damage). */
export function withTwinNamer<T>(g: Game, fn: () => T): T {
  const before = scoped;
  scoped = { g, namer: twinNamer(g) };
  try {
    return fn();
  } finally {
    scoped = before;
  }
}

export function whoseIfTwin(g: Game, id: ObjectId): string {
  return scoped !== null && scoped.g === g ? scoped.namer(id) : twinNamer(g)(id);
}
