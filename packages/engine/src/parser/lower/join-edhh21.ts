/**
 * edh-h-21: a sentence join, so that one template reads sentences that make one instruction (as the joins of lower/ability.ts). Any other sentences are left as they are.
 *
 * `joinEdhH21` (CR 115.1, 608.2b, 608.2d, 701.8a; Capricious Efreet, eff.edhh21.chooseTargetAndTargets.destroyOneOfThem.atRandom): "choose target ... and up to two target ... ." and
 * "Destroy one of them at random." are one instruction: "them" is every target of both groups (read alone, the first sentence only announces targets and the second has no one group to name).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhH21<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    if (next !== undefined && /^choose target .+ and up to \S+ target .+ \.$/.test(norms(p.tokens)) && /^destroy one of them at random \.$/.test(norms(next.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
