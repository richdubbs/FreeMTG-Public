/**
 * edh-j-395: the folds of its templates (parser/templates/zz-cloud/edh-j-395.json), called from render/fold.ts#foldAt. Each applies only when every part is exactly what the idiom says.
 *
 * `damageEachOpponentAndPlaneswalkerDealtDamageEver` (CR 120.1, 400.7, 608.2c; The Fallen; eff.edhj395.damage.eachOpponentAndPlaneswalker.dealtDamageBySourceEver): "~ deals 1 damage to each
 * opponent and planeswalker it has dealt damage to this game.": one `damage` step to each opponent the source has dealt damage to, and the same amount to each planeswalker it has.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function damageEachOpponentAndPlaneswalkerDealtDamageEver(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'damage' || s.guard !== undefined || s.as !== undefined || s.also === undefined || s.also.length !== 1) return null;
  if (!same(s.to, { ref: 'each', who: 'opponent', dealtDamageBySourceEver: true })) return null;
  const a = s.also[0]!;
  if (!same(a.to, { ref: 'each', filter: { types: ['Planeswalker'], dealtDamageBySourceEver: true } }) || !same(a.amount, s.amount) || Object.keys(a).sort().join() !== 'amount,to') return null;
  if (!same(s.source, { ref: 'self' }) || typeof s.amount !== 'number') return null;
  return { clauses: [plain(`~ deals ${K.qty(s.amount, st)} damage to each opponent and planeswalker it has dealt damage to this game`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-j-395 (render/fold.ts#foldAt). */
export function foldEdhJ395(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return damageEachOpponentAndPlaneswalkerDealtDamageEver(list, i, st);
}
