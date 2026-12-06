/**
 * edh-j-109 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-109.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // CR 603.7, 506.4, 119.1 (Delif's Cone): the delayed trigger's "you may gain life" and the "If you do" that follows it are one delayed ability (eff.edhj109.thisTurn.whenObj.attacksUnblocked.mayGainPower.noCombatDamage)
  [/^this turn , when .* attacks and isn't blocked , you may gain life equal to its power \.$/, /^if you do , it assigns no combat damage this turn \.$/],
  // CR 508.1d, 115.1 (The Brothers' War): the choice of two players and what their creatures must do to each other are one instruction (eff.edhj109.chooseTwoPlayers.untilYourNextTurn.theirCreaturesAttackTheOther)
  [/^choose two target (players|opponents) \.$/, /^until your next turn , each creature they control attacks the other chosen player each combat if able \.$/],
];

export function joinEdhJ109<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const shape = RUNS.find((r) => { const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))); });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
