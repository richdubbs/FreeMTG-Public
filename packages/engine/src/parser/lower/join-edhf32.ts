/**
 * edh-f-32 sentence joins (parser/lower/ability.ts#buildProgram). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
/** Runs of consecutive sentences that are one instruction (each given by its exact normalized words, or a pattern). */
const RUNS: readonly (readonly (string | RegExp)[])[] = [
  // Sanity Grinding (CR 701.20a, 107.4, 701.17a, 401.4): the count and the last sentence read the cards the first sentence reveals (eff.edhf32.revealTopTen.millPerBlueSymbol.revealedToBottom)
  ['reveal the top ten cards of your library .', /^for each blue mana symbol in the mana costs of the revealed cards , target (opponent|player) mills a card \.$/, 'then put the cards you revealed this way on the bottom of your library in any order .'],
  // Goblin Festival (CR 705.1-705.2, 608.2c-d, 108.4): the flip, its result sentence and "that player" are one instruction (eff.edhf32.flipCoin.lose.chosenOpponentGainsControlOfSelf)
  ['flip a coin .', 'if you lose the flip , choose one of your opponents .', 'that player gains control of ~ .'],
];
const is = (t: readonly Tok[], m: string | RegExp): boolean => (typeof m === 'string' ? norms(t) === m : m.test(norms(t)));

export function joinEdhF32<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
