/**
 * edh-h-69 sentence join (parser/lower/ability.ts#buildProgram; Lava Burst; CR 615.12, 614.9, 608.2c): "~ deals X damage to any target. If ~ would deal damage to a creature, that damage can't
 * be prevented or dealt instead to another permanent or player." The second sentence says how the damage of the first is dealt when its recipient is a creature, so the two are joined and one
 * template reads both (eff.edhh69.selfDealsDamage.fixedOnCreature). Any other sentences are left as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhH69<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    if (next !== undefined && /^~ deals? .+ damage to .+ \.$/.test(norms(p.tokens)) && norms(next.tokens) === "if ~ would deal damage to a creature , that damage can't be prevented or dealt instead to another permanent or player .") {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
