/**
 * edh-j-612 sentence join (parser/lower/ability.ts#buildProgram). One exact run of three sentences is one instruction, read by one template of zz-cloud/edh-j-612.json: the
 * chosen creatures of the first sentence are the creatures the second sentence forces to attack and the third sentence destroys (CR 608.2c, 608.2d, 603.7a). Any other
 * sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUN: readonly RegExp[] = [
  /^target (opponent|player) chooses any number of creatures they control \.$/,
  /^during that player 's next turn , the chosen creatures attack if able , and other creatures can't attack \.$/,
  /^at the beginning of that turn 's end step , destroy each of the chosen creatures that didn't attack this turn \.$/,
];

export function joinEdhJ612<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const run = pieces.slice(i, i + RUN.length);
    if (run.length === RUN.length && run.every((p, k) => RUN[k]!.test(norms(p.tokens)))) {
      out.push({ ...pieces[i]!, tokens: run.flatMap((p) => p.tokens) });
      i += RUN.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
