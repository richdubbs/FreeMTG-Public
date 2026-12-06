/**
 * edh-h-57 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-h-57.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Maddening Imp (CR 508.1d, 611.2c, 603.7): the group that must attack and the delayed destruction of "those creatures" (eff.edhh57.groupAttacksIfAble.nextEnd.destroyThoseThatDidntAttack)
  [/ attack this turn if able \.$/, /^at the beginning of the next end step , destroy each of those creatures that didn't attack this turn \.$/],
];

export function joinEdhH57<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    // a condition in front of the first sentence ("If you control an artifact, ...") would be read over the whole joined run, more than its own sentence (CR 608.2c): never joined then (review)
    const shape = RUNS.find((r) => { if (/^(if|unless|otherwise) /.test(norms(pieces[i]!.tokens))) return false; const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))) && !norms(run[0]!.tokens).slice(0, -2).includes(' . '); });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
