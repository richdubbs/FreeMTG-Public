/**
 * edh-f-22 sentence joins (parser/lower/ability.ts#buildProgram). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
/** Runs of consecutive sentences that are one instruction (each given by its exact normalized words, or a pattern). */
const RUNS: readonly (readonly (string | RegExp)[])[] = [
  // Sirocco (CR 701.20a, 118.12, 608.2c): "revealed this way" and "that card" read the first sentence's reveal (eff.edhf22.revealsHand.eachBlueInstant.discardUnlessPay4Life)
  [/^target (player|opponent) reveals their hand \.$/, 'for each blue instant card revealed this way , that player discards that card unless they pay 4 life .'],
  // Coin of Fate (CR 608.2c-d, 118.3): "that card" and "the other" are the two cards exiled as the cost (eff.edhf22.opponentChoosesExiled.bottom.otherReturnsTapped)
  ['an opponent chooses one of the exiled cards .', 'you put that card on the bottom of your library and return the other to the battlefield tapped .'],
  // Swindler's Scheme (CR 701.20a, 701.6a, 608.2c): "it" and "the revealed card" are the card the first sentence reveals (eff.edhf22.mayRevealTop.ifSharesType.counter.theyMayCastIt)
  ['you may reveal the top card of your library .', 'if it shares a card type with that spell , counter that spell and that opponent may cast the revealed card without paying its mana cost .'],
  // Vizkopa Confessor (CR 118.4, 701.20a, 608.2c-d): "that many" is the life paid, "them" the revealed cards (eff.edhf22.payAnyLife.theyRevealThatMany.youExileOne)
  ['pay any amount of life .', /^target opponent reveals that many cards from their hand \.$/, 'you choose one of them and exile it .'],
];
const is = (t: readonly Tok[], m: string | RegExp): boolean => (typeof m === 'string' ? norms(t) === m : m.test(norms(t)));

export function joinEdhF22<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
