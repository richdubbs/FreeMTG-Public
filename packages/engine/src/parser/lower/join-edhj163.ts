/**
 * edh-j-163 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-163.json.
 *
 * `joinEdhJ163NameGuess` (CR 608.2d, 201.2, 701.20a; Liar's Pendulum): "Choose a card name. Target opponent guesses whether a card with that name is in your hand. You may reveal your hand. If
 * you do and your opponent guessed wrong, draw a card.": "that name", "you do" and "guessed wrong" refer to the name chosen, the revealing and the guess of the sentences before, so the four
 * sentences are joined and one template reads them (eff.edhj163.chooseName.opponentGuessesInHand.mayRevealIfWrong).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUN: readonly RegExp[] = [
  /(^|: )choose a card name \.$/,
  /^target opponent guesses whether a card with that name is in your hand \.$/,
  /^you may reveal your hand \.$/,
  /^if you do and your opponent guessed wrong , .+ \.$/,
];

export function joinEdhJ163NameGuess<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const run = pieces.slice(i, i + RUN.length);
    if (run.length === RUN.length && run.every((x, k) => RUN[k]!.test(norms(x.tokens)))) {
      out.push({ ...pieces[i]!, tokens: run.flatMap((x) => x.tokens) });
      i += RUN.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
