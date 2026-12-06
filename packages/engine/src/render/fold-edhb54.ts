/**
 * Commander round edh-b-54: the folds of the steps its templates build (render/fold.ts#foldAt tries `foldEdhB54` among the other slices' own folds). A fold applies only when every
 * part is exactly what the idiom says. CR cites are from the Comprehensive Rules text of 2026-09-25.
 *
 * `damageTheDifference` (CR 120.3, 608.2c, 608.2h, 120.8; Spiteful Repossession, eff.edhb54.damage.eachOpponentControlsMore.theDifference): "~ deals damage to each opponent who controls
 * more lands than you equal to the difference": to each opponent, the number of permanents of the description that opponent controls less the number you control, never less than 0
 * (an opponent who controls no more than you is dealt no damage, which is what the words say of them).
 */
import type { EffectStep, ObjectFilter } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function damageTheDifference(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'damage' || Object.keys(a).some((k) => !['op', 'source', 'to', 'amount', 'as', 'sentence'].includes(k)) || !same(a.source, { ref: 'self' }) || !same(a.to, { ref: 'each', who: 'opponent' })) return null;
  const q = a.amount as { q?: string; op?: string; args?: unknown[] };
  if (typeof q !== 'object' || q.q !== 'math' || q.op !== 'max' || q.args?.length !== 2 || q.args[0] !== 0) return null;
  const d = q.args[1] as { q?: string; op?: string; args?: { q?: string; of?: { ref?: string; filter?: ObjectFilter } }[] };
  if (typeof d !== 'object' || d.q !== 'math' || d.op !== '-' || d.args?.length !== 2) return null;
  const [theirs, yours] = [d.args[0]!.of?.filter, d.args[1]!.of?.filter];
  if (d.args.some((x) => x.q !== 'count' || x.of?.ref !== 'each' || Object.keys(x).length !== 2) || theirs === undefined || yours === undefined) return null;
  if (theirs.anyOf?.length !== 1 || !same(theirs, { anyOf: theirs.anyOf, controller: { ref: 'iterating' } }) || !same(yours, { anyOf: theirs.anyOf, controller: 'you' })) return null;
  const f = theirs.anyOf[0]!;
  if (f.zone !== undefined || f.controller !== undefined || f.owner !== undefined || f.is !== undefined) return null;
  // the step's own renderer records what the damage was dealt to ("the damage dealt this way" of a later sentence); its words are not used
  try { K.steps([a], st); } catch { return null; }
  return { clauses: [plain(`~ deals damage to each opponent who controls more ${K.np(f, st, { det: 'none', plural: true })} than you equal to the difference`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-b-54 (render/fold.ts#foldAt). */
export function foldEdhB54(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return damageTheDifference(list, i, st);
}
