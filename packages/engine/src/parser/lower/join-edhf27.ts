/**
 * edh-f-27 sentence joins (parser/lower/ability.ts#buildProgram). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
/** Runs of consecutive sentences that are one instruction (each given by its exact normalized words, or a pattern). */
const RUNS: readonly (readonly (string | RegExp)[])[] = [
  // Auratouched Mage (CR 701.23a, 303.4f, 608.2c): one instruction about the Aura card the search finds (eff.edhf27.searchAuraCouldEnchantSelf.attachedIfStillHere.elseHand)
  ['search your library for an aura card that could enchant it .', 'if ~ is still on the battlefield , put that aura card onto the battlefield attached to it .', 'otherwise , reveal the aura card and put it into your hand .', 'then shuffle .'],
  // Flameskull (CR 608.2c, 406.1, 611.2a): "those cards" are the exiled creature card and the exiled top card (eff.edhf27.exileIt.ifYouDo.exileTop.playOneOfThose)
  ['exile it .', 'if you do , exile the top card of your library .', 'until the end of your next turn , you may play one of those cards .'],
  // Jester's Mask (CR 401.4, 701.23a, 608.2c): "that many" and "those cards" read the sentences before them (eff.edhf27.handOnTop.searchThatMany.theyPutIntoHand)
  ['target opponent puts the cards from their hand on top of their library .', "search that player 's library for that many cards .", 'that player puts those cards into their hand , then shuffles .'],
  // Audacious Swap (CR 608.2c, 701.24a, 601.2): "it" and "they" of the later sentences are the exiled card and the owner of the first (eff.edhf27.ownerShufflesIn.exilesTop.landOrMayCast)
  [/^the owner of target .+ shuffles it into their library , then exiles the top card of their library \.$/, "if it's a land card , they put it onto the battlefield .", 'otherwise , they may cast it without paying its mana cost .'],
];
const is = (t: readonly Tok[], m: string | RegExp): boolean => (typeof m === 'string' ? norms(t) === m : m.test(norms(t)));

export function joinEdhF27<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
