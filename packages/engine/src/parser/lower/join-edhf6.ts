/**
 * edh-f-6 sentence join (parser/lower/ability.ts#buildProgram; CR 102.1, 115.1, 120.3, 615.1, 608.2c; Delirium): "Tap target creature that player controls. That creature deals damage
 * equal to its power to the player. Prevent all combat damage that would be dealt to and dealt by the creature this turn." is one instruction about one target and one player (the
 * opponent whose turn it is: the spell can be cast only during an opponent's turn), whom no sentence names: the sentences are joined and one template reads them
 * (eff.edhf6.tap.thatPlayersCreature.damagePower.preventCombat). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const SHAPE: readonly RegExp[] = [
  /^tap target creature that player controls \.$/,
  /^that creature deals damage equal to its power to the player \.$/,
  /^prevent all combat damage that would be dealt to and dealt by (the|that) creature this turn \.$/,
];

/**
 * `opponentsTurnSpell` (review of edh-f-6): the sentences are joined only where "that player" can only be the player whose turn it is: they are the FIRST sentences of the spell ability
 * (no trigger, no earlier sentence that could name a player) of a face that has the line "Cast this spell only during an opponent's turn." Anywhere else they stay apart and keep
 * their own readings ("Target opponent loses 2 life. Tap target creature that player controls. ..." is the target opponent).
 */
export function joinEdhF6<P extends { tokens: Tok[] }>(pieces: readonly P[], opponentsTurnSpell: boolean): P[] {
  if (!opponentsTurnSpell) return [...pieces];
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const run = pieces.slice(i, i + SHAPE.length);
    if (i === 0 && run.length === SHAPE.length && run.every((p, k) => SHAPE[k]!.test(norms(p.tokens)))) {
      out.push({ ...run[0]!, tokens: run.flatMap((p) => p.tokens) });
      i += SHAPE.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
