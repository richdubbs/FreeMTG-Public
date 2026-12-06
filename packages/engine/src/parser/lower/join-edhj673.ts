/**
 * edh-j-673 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-673.json.
 *
 * `joinEdhJ673` (CR 608.2d, 110.2, 613.1b; Dack Fayden, Helping Hand): "For each of those permanents, choose a different opponent. Each opponent gains control of the permanent for which they
 * were chosen.": the second sentence reads the choices of the first ("for which they were chosen"), so the two sentences are joined and one template reads them
 * (eff.edhj673.forEach.chooseDifferentOpponent.giveControl).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUN: readonly RegExp[] = [
  /(^|: )for each of those (permanents|creatures) , choose a different opponent \.$/,
  /^each opponent gains control of the permanent for which they were chosen \.$/,
];

export function joinEdhJ673<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
