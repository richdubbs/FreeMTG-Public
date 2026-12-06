/**
 * Commander round edh-b-59: the folds of the steps its templates build (render/fold.ts#foldAt tries `foldEdhB59` among the other slices' own folds). A fold applies only when every
 * part is exactly what the idiom says. CR cites are from the Comprehensive Rules text of 2026-09-25.
 *
 * `sacrificesAllBut` (CR 701.21a, 608.2d; Choice of Damnations, ruling 2005-06-01; eff.edhb59.player.sacrifices.allBut): "<player> sacrifices all but N <permanents> of their choice": a
 * sacrifice by that player's own choice of as many as that player controls less N, never fewer than none (with N or fewer, nothing is sacrificed): the permanents kept are N of their choice.
 */
import type { EffectStep, ObjectFilter, Quantity } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function sacrificesAllBut(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'sacrificeChoice' || Object.keys(a).some((k) => !['op', 'who', 'filter', 'count', 'sentence'].includes(k)) || a.who.ref === 'you' || a.who.ref === 'each') return null;
  const q = a.count as { q?: string; op?: string; args?: unknown[] };
  if (typeof q !== 'object' || q.q !== 'math' || q.op !== 'max' || q.args?.length !== 2 || q.args[0] !== 0) return null;
  const d = q.args[1] as { q?: string; op?: string; args?: unknown[] };
  if (typeof d !== 'object' || d.q !== 'math' || d.op !== '-' || d.args?.length !== 2) return null;
  const all = d.args[0] as { q?: string; of?: { ref?: string; filter?: ObjectFilter } };
  const keep = d.args[1] as Quantity;
  if (all.q !== 'count' || Object.keys(all).length !== 2 || all.of?.ref !== 'each' || !same(all.of.filter, { anyOf: [a.filter], controller: a.who })) return null;
  const f = a.filter;
  if (f.zone !== undefined || f.controller !== undefined || f.owner !== undefined || f.is !== undefined) return null;
  const who = K.player(a.who, st, 'subject');
  if (who.plural) return null;
  const n = typeof keep === 'number' ? (keep >= 1 ? numWord(keep) : null) : K.qty(keep, st);
  if (n === null) return null;
  const what = Object.values(f).some((v) => v !== undefined) ? K.np(f, st, { det: 'none', plural: true }) : 'permanents';
  return { clauses: [plain(`${who.text} sacrifices all but ${n} ${what} of their choice`, { standalone: true })], consumed: 1 };
}

/**
 * `distributeAmongItAndGroup` (CR 608.2d, 122.1; Stumpsquall Hydra, rulings 2020-11-10; eff.edhb59.distribute.counters.itAndAnyNumber): "distribute X +1/+1 counters among it and any
 * number of commanders": counters divided, as the step is carried out, among the object itself and the permanents of a description (no target; the object may have left).
 */
function distributeAmongItAndGroup(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'putCounters' || a.distribute !== true || Object.keys(a).some((k) => !['op', 'on', 'kind', 'count', 'distribute', 'sentence'].includes(k))) return null;
  const on = a.on as { ref?: string; of?: { ref?: string; filter?: ObjectFilter }[] };
  if (on.ref !== 'union' || on.of?.length !== 2 || !same(on.of[0], { ref: 'self' }) || on.of[1]!.ref !== 'each' || on.of[1]!.filter === undefined || Object.keys(on.of[1]!).length !== 2) return null;
  const f = on.of[1]!.filter;
  if (f.zone !== undefined || f.is !== undefined) return null;
  const n = typeof a.count === 'number' ? (a.count >= 2 ? numWord(a.count) : null) : (a.count as { q?: string }).q === 'X' && Object.keys(a.count).length === 1 ? 'x' : null;
  if (n === null) return null;
  return { clauses: [plain(`distribute ${n} ${a.kind} counters among it and any number of ${K.np(f, st, { det: 'none', plural: true })}`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-b-59 (render/fold.ts#foldAt). */
export function foldEdhB59(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return sacrificesAllBut(list, i, st) ?? distributeAmongItAndGroup(list, i, st);
}
