/**
 * edh-j-390 sentence joins (parser/lower/ability.ts#buildProgram). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
/** Runs of consecutive sentences that are one instruction (each given by its exact normalized words, or a pattern). */
const RUNS: readonly (readonly (string | RegExp)[])[] = [
  // Ecological Appreciation (CR 701.23a, 701.20a, 608.2d, 701.24a): "those cards" and "the chosen cards" are the cards the search found and revealed (eff.edhj390.searchLibraryGraveyard.differentNames.opponentChooses.shuffleRestBattlefield)
  [/^search your library and graveyard for up to \S+ [a-z]+ cards with different names that each have mana value x or less and reveal them \.$/, /^an opponent chooses \S+ of those cards \.$/, 'shuffle the chosen cards into your library and put the rest onto the battlefield .'],
  // Selective Adaptation (CR 608.2d, 702.9a; eff.edhj390.chooseCardPerKeyword.oneBattlefieldOthersHandRestGraveyard): "the chosen cards" are the cards chosen for the twelve keywords
  ['choose from among them a card with flying , a card with first strike , and so on for double strike , deathtouch , haste , hexproof , indestructible , lifelink , menace , reach , trample , and vigilance .', 'put one of the chosen cards onto the battlefield , the other chosen cards into your hand , and the rest into your graveyard .'],
];
const is = (t: readonly Tok[], m: string | RegExp): boolean => (typeof m === 'string' ? norms(t) === m : m.test(norms(t)));

export function joinEdhJ390<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
