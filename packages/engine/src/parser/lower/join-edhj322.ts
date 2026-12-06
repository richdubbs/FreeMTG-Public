/**
 * edh-j-322 sentence joins (parser/lower/ability.ts#sequence). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
/** Runs of consecutive sentences that are one instruction (each given by its exact normalized words, or a pattern). */
const RUNS: readonly (readonly (string | RegExp)[])[] = [
  // (CR 701.23a, 201.2a, 608.2c; Clarion Ultimatum): "those permanents" are the ones the first sentence chooses and "those cards" the cards found for them
  // (eff.edhj322.chooseN.forEachMySearch.sameName.putTapped.shuffle)
  [/(^|, )choose [a-z0-9]+ permanents you control \.$/, 'for each of those permanents , you may search your library for a card with the same name as that permanent .', 'put those cards onto the battlefield tapped , then shuffle .'],
  // (CR 701.23a, 201.2a, 608.2c; Dichotomancy): "those cards" are the cards found for every permanent (eff.edhj322.forEachTargetOppPermanent.searchTheirs.sameName.putUnderYourControl)
  [/(^|, )for each tapped nonland permanent target opponent controls , search that player 's library for a card with the same name as that permanent \.$/, 'put those cards onto the battlefield under your control , then that player shuffles .'],
];
const is = (t: readonly Tok[], m: string | RegExp): boolean => (typeof m === 'string' ? norms(t) === m : m.test(norms(t)) && !norms(t).slice(0, -2).includes(' . '));

export function joinEdhJ322<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
