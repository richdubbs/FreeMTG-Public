/**
 * edh-f-16 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-f-16.json; any
 * other sentences stay as they are.
 *  - Head Games: see its line in RUNS.
 *  - Sword-Point Diplomacy (CR 701.20a, 118.12, 406.1): "Reveal the top three cards of your library. For each of those cards, put that card into your hand unless any opponent pays 3
 *    life. Then exile the rest." (eff.edhf16.revealTop.eachToHandUnlessOpponentPaysLife.exileRest): the payment is offered card by card, and "the rest" are the cards paid for.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  [/(^|, )reveal the top [a-z0-9]+ cards of your library \.$/, /^for each of those cards , put that card into your hand unless any opponent pays [a-z0-9]+ life \.$/, /^then exile the rest \.$/],
  // Head Games (CR 401.4, 701.23a, 400.3): the hand goes onto the library, you search that library for as many cards, and they become that player's hand (eff.edhf16.opponentHandOnLibrary.searchThatMany.theirHand.shuffle)
  [/(^|, |: )target opponent puts the cards from their hand on top of their library \.$/, /^search that player 's library for that many cards \.$/, /^the player puts those cards into their hand , then shuffles \.$/],
  // Guided Passage (CR 701.20a, 608.2d): the reveal, the opponent's three choices, the move and the shuffle (eff.edhf16.revealLibrary.opponentChoosesThreeKinds.hand.shuffle)
  [/(^|, |: )reveal the cards in your library \.$/, /^an opponent chooses from among them a creature card , a land card , and a noncreature , nonland card \.$/, /^you put the chosen cards into your hand \.$/, /^then shuffle \.$/],
  // Last Rites (CR 701.9a, 701.20a, 608.2c): your discard, the target player's reveal, your choices and their discard (eff.edhf16.discardAnyNumber.targetReveals.chooseThatManyNonland.discards)
  [/(^|, |: )discard any number of cards \.$/, /^target player reveals their hand , then you choose a nonland card from it for each card discarded this way \.$/, /^that player discards those cards \.$/],
];

export function joinEdhF16<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
