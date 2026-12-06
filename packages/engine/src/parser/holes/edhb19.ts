/**
 * edh-b-19 (Commander group B, EDHREC ranks 10,001-30,000; code edhb19): the round's hole readings.
 */
import type { Condition } from '../../types/ability';
import type { Alt, HoleCtx, HoleFn } from './core';
import { P, phraseAt } from './core';
import { possessivePlayerAt } from './player';

const W_ONE_OF = P('one of');
const W_OPPONENTS_WAS_DEALT_DAMAGE = P('opponents was dealt damage this turn');

/**
 * edh-b-19 (CR 120.1, 102.2, 102.3, 603.4; Antagonism: "At the beginning of each player's end step, this enchantment deals 2 damage to that player unless one of their opponents
 * was dealt damage this turn."): "one of their opponents was dealt damage this turn": damage of any kind (combat or not, CR 120.2) was dealt this turn to an opponent of the
 * player an earlier clause named (the pronoun, an anaphor: no antecedent leaves the sentence manual). The opponents are that player's (CR 102.2: in a multiplayer game every
 * other player), not the controller's: the players other than that one, `{ ref: 'each', who: 'otherPlayer', than: <that player> }` (effects/refs.ts). Only the possessive pronoun "their"; a named player ("one of your opponents")
 * is no wording Oracle prints for this condition.
 */
export function oneOfTheirOpponentsWasDealtDamage(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  const of = phraseAt(ctx, pos, W_ONE_OF);
  if (of < 0 || ctx.toks[of]?.norm !== 'their') return out;
  for (const p of possessivePlayerAt(ctx, of)) {
    const v = p.ref as unknown as Record<string, unknown>;
    if (p.end !== of + 1 || v === null || typeof v !== 'object' || !('$anaphor' in v)) continue;
    const e = phraseAt(ctx, p.end, W_OPPONENTS_WAS_DEALT_DAMAGE);
    if (e < 0) continue;
    const value = { cond: 'happened', event: { ev: 'damage', recipient: { player: { ref: 'each', who: 'otherPlayer', than: v } } }, scope: 'turn' } as unknown as Condition;
    out.push({ end: e, value });
  }
  return out;
}

const BASIC_LAND_TYPE_WORDS: Readonly<Record<string, string>> = { plains: 'Plains', island: 'Island', swamp: 'Swamp', mountain: 'Mountain', forest: 'Forest' };

/**
 * edh-b-19 (CR 205.3i, 305.6, 614.12a, 607.2d; Roots of Life: "As this enchantment enters, choose Island or Swamp."): the `BasicLandTypeChoices` hole, two to four basic land
 * type words to choose among, in Oracle's list form (two joined by "or"; three or four with commas and ", or" before the last; no word twice), value the type names (string[]):
 * the choice offers exactly those. All five are "a basic land type" (rep.enters.choose.landtype), never this list.
 */
export const basicLandTypeChoices: HoleFn = (ctx, pos) => {
  const typeAt = (p: number): string | undefined => {
    const t = ctx.toks[p];
    return t !== undefined && t.kind === 'WORD' ? BASIC_LAND_TYPE_WORDS[t.norm] : undefined;
  };
  const first = typeAt(pos);
  if (first === undefined) return [];
  const names = [first];
  let p = pos + 1;
  while (ctx.toks[p]?.norm === ',' && typeAt(p + 1) !== undefined) { names.push(typeAt(p + 1)!); p += 2; }
  const comma = ctx.toks[p]?.norm === ',';
  if (comma !== names.length > 1) return [];
  if (comma) p++;
  if (ctx.toks[p]?.norm !== 'or') return [];
  const last = typeAt(p + 1);
  if (last === undefined) return [];
  names.push(last);
  return new Set(names).size === names.length && names.length <= 4 ? [{ end: p + 2, value: names }] : [];
};
