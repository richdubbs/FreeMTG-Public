/**
 * edh-j-375 (code edhj375; template eff.edhj375.exileSpell.exileUntilNonland.damageDifference.castFree), called from render/fold.ts#foldAt. (A fold file never imports a value from
 * fold.ts: fold.ts imports it back, an import cycle.)
 *
 * `exileSpellUntilNonlandDifference` (CR 406.1, 608.2c, 608.2h, 400.7, 202.3, 120.3, 601.2, 118.9; Lady Loki, Agent of Chaos): "exile it, then exile cards from the top of your library
 * until you exile a nonland card. ~ deals damage to each opponent equal to the difference between that spell's mana value and that nonland card's mana value. You may cast that card
 * without paying its mana cost.": the spell of the trigger is exiled, the top of your library is exiled up to a nonland card, each opponent is dealt the difference of the two mana
 * values, and you may cast the nonland card for free. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function exileSpellUntilNonlandDifference(list: EffectStep[], i: number): Folded | null {
  const [m, u, d, c] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
  if (m?.op !== 'move' || u?.op !== 'exileUntil' || d?.op !== 'damage' || c?.op !== 'cast' || u.as === undefined) return null;
  const spell = { ref: 'event', role: 'spell' };
  const hit = { ref: 'bound', name: u.as };
  if (!same(m, { op: 'move', what: spell, to: { zone: 'exile' } })) return null;
  if (!same(u, { op: 'exileUntil', who: { ref: 'you' }, filter: { notTypes: ['Land'] }, as: u.as })) return null;
  const mv = (of: unknown) => ({ q: 'stat', stat: 'manaValue', of });
  const diff = { q: 'math', op: '-', args: [{ q: 'math', op: 'max', args: [mv(spell), mv(hit)] }, { q: 'math', op: 'min', args: [mv(spell), mv(hit)] }] };
  if (!same(d, { op: 'damage', source: { ref: 'self' }, to: { ref: 'each', who: 'opponent' }, amount: diff })) return null;
  if (!same(c, { op: 'cast', who: { ref: 'you' }, what: hit, free: true, optional: true })) return null;
  const text = "exile it, then exile cards from the top of your library until you exile a nonland card. ~ deals damage to each opponent equal to the difference between that spell's mana value and that nonland card's mana value. you may cast that card without paying its mana cost";
  return { clauses: [plain(text, { standalone: true })], consumed: 4 };
}

export function foldEdhJ375(list: EffectStep[], i: number): Folded | null {
  return exileSpellUntilNonlandDifference(list, i);
}
