/**
 * edh-k-5 sentence join (parser/lower/ability.ts#buildProgram; CR 102.1, 508.1d, 302.6, 603.7; Siren's Call): "At the beginning of the next end step, destroy all non-Wall creatures that
 * player controls that didn't attack this turn. Ignore this effect for each creature the player didn't control continuously since the beginning of the turn." is one instruction about
 * one player, the player whose turn it is (the spell can be cast only during an opponent's turn), whom no sentence of this ability names: the two sentences are joined and one template
 * reads them (eff.edhk5.nextEnd.destroyActivePlayersIdleNonWalls). Joined only as the first sentences of a spell ability of a face that has the line "Cast this spell only during an
 * opponent's turn, before attackers are declared."; anywhere else they stay apart and keep their own readings.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const SHAPE: readonly RegExp[] = [
  /^creatures the active player controls attack this turn if able \.$/,
  /^at the beginning of the next end step , destroy all non-wall creatures that player controls that didn't attack this turn \.$/,
  /^ignore this effect for each creature the player didn't control continuously since the beginning of the turn \.$/,
];

export function joinEdhK5<P extends { tokens: Tok[] }>(pieces: readonly P[], opponentsTurnSpell: boolean): P[] {
  if (!opponentsTurnSpell) return [...pieces];
  const run = pieces.slice(0, SHAPE.length);
  if (run.length === SHAPE.length && run.every((p, k) => SHAPE[k]!.test(norms(p.tokens)))) {
    return [{ ...run[0]!, tokens: run.flatMap((p) => p.tokens) }, ...pieces.slice(SHAPE.length)];
  }
  return [...pieces];
}
