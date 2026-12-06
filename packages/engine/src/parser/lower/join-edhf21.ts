/**
 * edh-f-21 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-f-21.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Dubious Challenge (CR 701.20e, 406.1, 110.2): the look and exile, the opponent's option and the rest (eff.edhf21.lookTop.exileUpToTwoCreatures.opponentMayTakeOne.restYours)
  [/(^|, |: )look at the top [a-z0-9]+ cards of your library , exile up to two creature cards from among them , then shuffle \.$/, /^target opponent may choose one of the exiled cards and put it onto the battlefield under their control \.$/, /^put the rest onto the battlefield under your control \.$/],
  // Scrying Glass (CR 608.2d, 701.20a): the two choices, the reveal and the test of the revealed hand (eff.edhf21.chooseNumberAndColor.opponentReveals.exactCount.draw)
  [/(^|, |: )choose a number greater than 0 and a color \.$/, /^target opponent reveals their hand \.$/, /^if that opponent reveals exactly the chosen number of cards of the chosen color , you draw [a-z0-9]+ cards? \.$/],
  // Allure of the Unknown (CR 701.20a, 608.2d, 118.9): the reveal, the opponent's exile, the rest to hand and the free cast (eff.edhf21.revealTop.opponentExilesNonland.restHand.opponentMayCastFree)
  [/(^|, |: )reveal the top [a-z0-9]+ cards of your library \.$/, /^an opponent exiles a nonland card from among them , then you put the rest into your hand \.$/, /^that opponent may cast the exiled card without paying its mana cost \.$/],
];

export function joinEdhF21<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const shape = RUNS.find((r) => { const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))) && !norms(run[0]!.tokens).slice(0, -2).includes(' . '); });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
