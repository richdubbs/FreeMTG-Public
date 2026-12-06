/**
 * edh-j-165 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-165.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // CR 608.2d, 701.16a (Conundrum Sphinx): each player names a card, reveals the top card of their library and puts it into their hand if it has that name, else on the bottom
  // (eff.edhj165.eachPlayer.nameRevealTop.handElseBottom)
  [/^each player chooses a card name \.$/, /^then each player reveals the top card of their library \.$/, /^if the card a player revealed has the name they chose , that player puts it into their hand \.$/, /^if it doesn't , that player puts it on the bottom of their library \.$/],
];

export function joinEdhJ165<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
