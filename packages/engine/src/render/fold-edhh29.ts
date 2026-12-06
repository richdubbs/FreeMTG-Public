/**
 * edh-h-29 (Commander group F, third wave): the folds of its readings, called from render/fold.ts#foldAt. Each applies only when every part is exactly what the idiom says.
 *
 * `putOrRemoveOneWhenRemovedModes` (CR 122.1, 608.2d, 603.12, 700.2; Immard, the Stormcleaver; parser/lower/ability.ts#reflexiveModes): "put a charge counter on it or remove one from
 * it. When you remove a counter this way, choose one -- • ... • ...": the choice of edh-d-63 (put one counter of a kind on an object, or remove one of that kind from it) whose removal
 * is named and followed, in its own branch, by a reflexive trigger with modes that waits for a counter the removal took off.
 *
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { cloneState, type RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function putOrRemoveOneWhenRemovedModes(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, a, b] = [list[i], list[i + 1], list[i + 2]];
  if (c?.op !== 'chooseValue' || a?.op !== 'if' || b?.op !== 'if' || [c, a, b].some((x) => x.guard !== undefined)) return null;
  if (!same(c, { op: 'chooseValue', who: { ref: 'you' }, what: 'option', as: 'counterMode', link: 'counterMode', options: ['put', 'remove'] })) return null;
  if (!same(a.cond, { cond: 'chosen', link: 'counterMode', equals: 'put' }) || !same(b.cond, { cond: 'chosen', link: 'counterMode', equals: 'remove' })) return null;
  if (a.then.length !== 1 || b.then.length !== 2 || a.else !== undefined || b.else !== undefined || Object.keys(a).length !== 3 || Object.keys(b).length !== 3) return null;
  const [put, rem, rf] = [a.then[0], b.then[0], b.then[1]];
  if (put?.op !== 'putCounters' || rem?.op !== 'removeCounters' || rf?.op !== 'reflexive' || rem.as === undefined) return null;
  if (!same(put, { op: 'putCounters', on: put.on, kind: put.kind, count: 1 }) || put.kind === 'any' || !same(rem, { op: 'removeCounters', from: put.on, kind: put.kind, count: 1, as: rem.as })) return null;
  if (rf.modes === undefined || rf.targets.length !== 0 || rf.do.length !== 0 || !same(rf.when, { did: rem.as, if: { cond: 'compare', left: { q: 'countersRemoved', step: rem.as }, op: '>=', right: 1 } }) || Object.keys(rf).length !== 5) return null;
  if (list.slice(i + 3).some((x) => JSON.stringify(x).includes('"counterMode"') || JSON.stringify(x).includes(`"${rem.as}"`))) return null;
  const text = K.steps([put], cloneState(st), {});
  K.steps([put], st, {}); // the object is named for the words after it
  return { clauses: [plain(`${text} or remove one from it. when you remove a counter this way, ${K.program({ targets: [], modes: rf.modes, steps: [] }, st)}`, { standalone: true })], consumed: 3 };
}

/** The folds of edh-h-29 (render/fold.ts#foldAt). */
export function foldEdhH29(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return putOrRemoveOneWhenRemovedModes(list, i, st);
}
