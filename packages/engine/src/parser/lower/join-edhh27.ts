/**
 * edh-h-27 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-h-27.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Mindblaze (CR 608.2d, 701.20a, 120.3, 701.24a): the two choices, the reveal of the library, the test of it with the damage, and the shuffle (eff.edhh27.chooseNameAndNumber.revealLibrary.exactCount.damage.shuffle)
  [/^choose a nonland card name and a number greater than 0 \.$/, /^target player reveals their library \.$/, /^if that library contains exactly the chosen number of cards with the chosen name , ~ deals [a-z0-9]+ damage to that player \.$/, /^then that player shuffles \.$/],
  // Cocoon (CR 122.1, 608.2c, 701.21a): the removal and what happens when no counter is left (eff.edhh27.removeCounter.ifCant.sacrifice.counterAndFlyingOnEnchanted)
  [/(^|, )remove a [a-z0-9+/-]+ counter from ~ \.$/, /^if you can't , sacrifice it , put a \+1\/\+1 counter on enchanted creature , and that creature gains flying \.$/],
];

export function joinEdhH27<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
