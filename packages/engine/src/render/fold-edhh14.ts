/**
 * edh-h-14 (group F, round edh-h-14): the fold of its template eff.edhh14.selfDamagesYou.andAttacks (parser/templates/zz-cloud/edh-h-14.json), called from render/fold.ts#foldAt.
 * It compares the whole step JSON, so the joined wording is offered for that program only, beside the two sentences the same steps always were.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { alt } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `selfDamagesYouAndAttacks` (CR 120.3, 508.1d, 611.2a; Kookus; family damage-to-you-and-attacks): the source deals a fixed amount of damage to its controller, and the source attacks this turn
 * if able: "~ deals 3 damage to you. ~ attacks this turn if able." or, in one sentence, "~ deals 3 damage to you and attacks this turn if able." (the same two instructions in the same order).
 */
function selfDamagesYouAndAttacks(list: EffectStep[], i: number): Folded | null {
  const [d, e] = list.slice(i, i + 2);
  if (d === undefined || e === undefined) return null;
  const amount = (d as { amount?: unknown }).amount;
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount < 1) return null;
  if (!same(d, { op: 'damage', source: { ref: 'self' }, to: { ref: 'you' }, amount })) return null;
  if (!same(e, { op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'restrict', subject: { ref: 'self' }, mode: 'mustIfAble', action: 'attack' }] })) return null;
  return { clauses: [plain(`~ deals ${amount} damage to you${alt('. ~ attacks this turn if able', ' and attacks this turn if able')}`, { standalone: true })], consumed: 2 };
}

export function foldEdhH14(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  return selfDamagesYouAndAttacks(list, i);
}
