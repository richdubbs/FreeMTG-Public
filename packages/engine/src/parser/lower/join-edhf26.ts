/**
 * edh-f-26 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-f-26.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const EXILE_TOP = /^exile the top card of your library \.$/;
const RUNS: readonly (readonly RegExp[])[] = [
  // Firemind's Foresight (CR 701.23a, 608.2c): the search, its two repeats and the shuffle (eff.edhf26.search.byManaValue.threeTwoOne.shuffle)
  [/(^|, |: )search your library for an instant card with mana value 3 , reveal it , and put it into your hand \.$/, /^then repeat this process for instant cards with mana values 2 and 1 \.$/, /^then shuffle \.$/],
  // Queen Kayla bin-Kroog (CR 701.9a, 608.2c): the discard and draw, the three choices and the return (eff.edhf26.discardHand.drawThatMany.chooseDiscardedByManaValue.return)
  [/(^|, |: )discard all the cards in your hand , then draw that many cards \.$/, /^you may choose an artifact or creature card with mana value 1 you discarded this way , then do the same for artifact or creature cards with mana values 2 and 3 \.$/, /^return those cards to the battlefield \.$/],
  // Temporal Firestorm (CR 702.33d, 702.26a): the choice and the phasing out (eff.edhf26.chooseUpToKicked.creaturesPlaneswalkers.phaseOut)
  [/(^|, |: )choose up to x creatures and\/or planeswalkers you control , where x is the number of times ~ was kicked \.$/, /^those permanents phase out \.$/],
  // Knight-Errant of Eos (CR 701.20e, 702.51a): the look, the reveal and the move (eff.edhf26.lookTop.revealUpToTwoCreatures.manaValueConvokers.hand.shuffle)
  [/(^|, |: )look at the top [a-z0-9]+ cards of your library \.$/, /^you may reveal up to two creature cards with mana value x or less from among them , where x is the number of creatures that convoked ~ \.$/, /^put the revealed cards into your hand , then shuffle \.$/],
  // Tariff (CR 202.3, 118.12): the instruction and its rule for ties (eff.edhf26.eachPlayer.sacrificesGreatestManaValueCreature.unlessPaysItsManaCost)
  [/(^|, |: )each player sacrifices the creature they control with the greatest mana value unless they pay that creature 's mana cost \.$/, /^if two or more creatures a player controls are tied for greatest , that player chooses one \.$/],
  // Rally the Horde (CR 406.1, 608.2c): the three exiles, the repeat and the tokens (eff.edhf26.exileTopThrice.repeatWhileLastNonland.tokensPerNonland)
  [/(^|, |: )exile the top card of your library \.$/, EXILE_TOP, EXILE_TOP, /^if the last card exiled isn't a land card , repeat this process \.$/, /^create .+ for each nonland card exiled this way \.$/],
];

export function joinEdhF26<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    // the run of Rally the Horde is the whole process: with a sentence before it "this process" would be more than the three exiles (CR 608.2c), so it is joined only as the first sentences
    const shape = RUNS.find((r) => { if (r[1] === EXILE_TOP && i !== 0) return false; const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))) && !norms(run[0]!.tokens).slice(0, -2).includes(' . '); });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
