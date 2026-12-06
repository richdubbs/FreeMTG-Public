/**
 * edh-f-17 sentence joins (parser/lower/ability.ts#buildProgram). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
/** Runs of consecutive sentences that are one instruction (each given by its exact normalized words, or a pattern). */
const RUNS: readonly (readonly (string | RegExp)[])[] = [
  // Jhoira, Weatherlight Corsair (CR 608.2c, 401.4): both sentences read the cards of the reveal before them (eff.edhf17.putHit.loseLifeItsManaValue.restBottomRandom)
  ["you put that card onto the battlefield under your control and lose life equal to that permanent 's mana value .", 'that player puts the rest of the revealed cards on the bottom of their library in a random order .'],
  // Silver Surfer, Cosmic Voyager (CR 608.2c, 614.1c): the land sentence is about the cards the delayed trigger returns (eff.edhf17.returnThose.nextEnd.landsEnterTapped)
  ["return those cards to the battlefield under their owner 's control at the beginning of the next end step .", 'if a land enters this way , it enters tapped .'],
  // Bioplasm (CR 608.2c, 208.1): "it" and "the exiled creature card" are the card the first sentence exiles (eff.edhf17.exileTop.ifCreature.selfGetsItsPT)
  ['exile the top card of your library .', "if it's a creature card , ~ gets +x / + y until end of turn , where x is the exiled creature card 's power and y is its toughness ."],
  // Mirror of Fate (CR 406.3, 608.2c, 401.4): "the chosen cards" are the cards the first sentence chooses (eff.edhf17.chooseExiled.exileLibrary.chosenOnTop)
  ['choose up to seven face-up exiled cards you own .', 'exile all the cards from your library , then put the chosen cards on top of your library .'],
];
const is = (t: readonly Tok[], m: string | RegExp): boolean => (typeof m === 'string' ? norms(t) === m : m.test(norms(t)));

export function joinEdhF17<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const run = RUNS.find((r) => r.every((m, k) => pieces[i + k] !== undefined && is(pieces[i + k]!.tokens, m)));
    if (run !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + run.length).flatMap((x) => x.tokens) });
      i += run.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
