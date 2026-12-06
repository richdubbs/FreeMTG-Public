/**
 * edh-j-329 sentence join (parser/lower/ability.ts#buildProgram). One exact run of sentences that is one instruction, read by the template of zz-cloud/edh-j-329.json
 * (Cruel Entertainment: the two chosen players and who controls whom); any other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUN: readonly RegExp[] = [
  /(^|, |: )choose target player and another target player \.$/,
  /^the first player controls the second player during the second player 's next turn , and the second player controls the first player during the first player 's next turn \.$/,
];

export function joinEdhJ329<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const run = pieces.slice(i, i + RUN.length);
    if (run.length === RUN.length && !/^(if|unless|otherwise) /.test(norms(pieces[i]!.tokens)) && run.every((p, k) => RUN[k]!.test(norms(p.tokens)))) {
      out.push({ ...pieces[i]!, tokens: run.flatMap((p) => p.tokens) });
      i += RUN.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
