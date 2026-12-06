/**
 * edh-j-605 (Commander replacement worker, round edh-j-605): the fold of its template eff.edhj605.eachOtherOpponent.chooseCopyTargets (parser/templates/zz-cloud/edh-j-605.json), called
 * from render/fold.ts#foldAt.
 *
 * `eachOtherOpponentCopy` (CR 707.10c, 608.2d, 115.1; Zevlor, Elturel Exile): "for each other opponent, choose that player or a permanent they control, copy that spell, and the copy
 * targets the chosen player or permanent": one `copy` of the spell of the event with `eachOtherOpponent`, nothing else. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function eachOtherOpponentCopy(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'copy' || s.eachOtherOpponent !== true) return null;
  if (!same(s, { op: 'copy', what: { ref: 'event', role: 'spell' }, result: 'spell', who: { ref: 'you' }, eachOtherOpponent: true })) return null;
  return { clauses: [plain('for each other opponent, choose that player or a permanent they control, copy that spell, and the copy targets the chosen player or permanent', { standalone: true })], consumed: 1 };
}

/** The folds of edh-j-605 (render/fold.ts#foldAt). */
export function foldEdhJ605(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachOtherOpponentCopy(list, i, st);
}
