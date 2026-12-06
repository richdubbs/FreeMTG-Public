/**
 * edh-h-28 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-h-28.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Multiple Choice (CR 107.3, 608.2c): the three numbered instructions and "do all of the above", which names them (eff.edhh28.ifXIs.oneTwoThree.fourOrMoreAll)
  [/^if x is 1 , scry 1 , then draw (a|one|1) card \.$/, /^if x is 2 , you may choose a player \.$/, /^they return a creature they control to its owner ?'s hand \.$/, /^if x is 3 , create a 4\/4 blue and red elemental creature token \.$/, /^if x is 4 or more , do all of the above \.$/],
];

export function joinEdhH28<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const shape = RUNS.find((r) => { const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))); });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
