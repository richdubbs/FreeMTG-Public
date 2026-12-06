/**
 * edh-e-102 sentence joins (parser/lower/ability.ts#buildProgram). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 *
 * `damageLeastToughnessTie` (CR 120.3, 208.1, 608.2d; Purging Scythe): "~ deals 2 damage to the creature with the least toughness. If two or more creatures are tied for least toughness, you choose one
 * of them.": the choice among the tied creatures and the damage to the one chosen are one instruction (eff.edhe102.damage.leastToughness.youChooseTie).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const DAMAGE_LEAST = /^~ deals \S+ damage to the creature with the least toughness \.$/;
const TIE_LEAST = 'if two or more creatures are tied for least toughness , you choose one of them .';

export function joinEdhE102<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    if (a !== undefined && DAMAGE_LEAST.test(norms(p.tokens)) && norms(a.tokens) === TIE_LEAST) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
