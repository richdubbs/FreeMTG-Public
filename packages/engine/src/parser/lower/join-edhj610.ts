/**
 * edh-j-610 sentence join (parser/lower/ability.ts#buildProgram). Joins the one exact run of two sentences that is one instruction, read by the template of
 * zz-cloud/edh-j-610.json; any other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // CR 608.2d, 701.21a: the order of three permanent types the controller picks and the sacrifice, one, two and three, in that order (eff.edhj610.chooseOrder.eachPlayerSacrifices.oneTwoThree)
  [/^choose an order for artifacts , creatures , and lands \.$/, /^each player sacrifices one permanent of their choice of the first type , sacrifices two of their choice of the second type , then sacrifices three of their choice of the third type \.$/],
];

export function joinEdhJ610<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const shape = RUNS.find((r) => {
      const run = pieces.slice(i, i + r.length);
      return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens)));
    });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
