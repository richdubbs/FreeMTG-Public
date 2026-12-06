/**
 * edh-j-619 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-619.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // CR 509.1h, 506.4 (Sorrow's Path): the choice of two blockers, the check and the swap are one instruction (eff.edhj619.swapBlocks.blockers)
  [/^choose two target blocking creatures controlled by the same opponent \.$/, /^if each of those creatures could block all creatures that the other is blocking , remove both of them from combat \.$/, /^each one then blocks all creatures the other was blocking \.$/],
  // CR 509.1h (General Jarkeld): the choice of two blocked attackers and the swap of their blockers are one instruction (eff.edhj619.swapBlocks.attackers)
  [/^choose two target blocked attacking creatures \.$/, /^if each of those creatures could be blocked by all creatures that the other is blocked by , each creature that's blocking exactly one of those attacking creatures stops blocking it and is blocking the other attacking creature \.$/],
];

export function joinEdhJ619<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
