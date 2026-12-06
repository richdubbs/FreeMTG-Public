/**
 * edh-f-33: a sentence join, so that one template reads sentences that make one instruction (as the joins of lower/ability.ts). Any other sentences are left as they are.
 *
 * `joinEdhF33` (CR 603.7a, 701.21a, 608.2c; Basalt Golem, eff.edhf33.controllerSacrificesIt.atEndOfCombat.ifDoes.createsToken): "... 's controller sacrifices it at end of combat."
 * and "If the player does, they create ..." are one delayed instruction: the token is made at end of combat, when and only when the sacrifice happened (read alone the second
 * sentence would ask about a sacrifice that has not happened yet as the ability resolves).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhF33<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    if (next !== undefined && /^.+ 's controller sacrifices it at end of combat \.$/.test(norms(p.tokens)) && /^if the player does , they create .+ \.$/.test(norms(next.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
