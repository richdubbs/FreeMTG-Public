/**
 * edh-b-16 sentence joins (parser/lower/ability.ts#joinChoosesDestroyRest calls it first; fail closed: joined only for exactly these shapes, else the sentences stay as they are).
 *
 * CR 402.1, 500.1, 608.2c (Mindstorm Crown): "Draw a card if you had no cards in hand at the beginning of this turn. If you had a card in hand, ~ deals 1 damage to you." is one
 * instruction: the second sentence's "had a card in hand" is the same moment the first names (the beginning of this turn; ruling 2004-12-01), which only the first sentence says, so
 * the two are joined and one template reads both (eff.edhb16.draw.ifNoHandAtTurnStart.elseDamage).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const HAND_FIRST = /^draw a card if you had no cards in hand at the beginning of this turn \.$/;
const HAND_SECOND = /^if you had a card in hand , /;

export function joinEdhB16<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    if (next !== undefined && HAND_FIRST.test(norms(p.tokens)) && HAND_SECOND.test(norms(next.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
