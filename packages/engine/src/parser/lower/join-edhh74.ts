/**
 * edh-h-74 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-h-74.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Corrosion (CR 701.8a, 701.19c, 608.2c): the destruction by a comparison with the counters on each object and the sentence that denies it regeneration (eff.edhh74.destroyEachArtifact.mvAtMostCounters.cantRegenerate)
  [/^then destroy each artifact with mana value less than or equal to the number of \S+ counters on it \.$/, /^artifacts destroyed this way can't be regenerated \.$/],
];

export function joinEdhH74<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
