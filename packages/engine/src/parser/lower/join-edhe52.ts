/**
 * edh-e-52 sentence join (parser/lower/ability.ts#buildProgram): the Licid cycle's effect, "This creature loses this ability and becomes an Aura enchantment with enchant creature. Attach it to target
 * creature. You may pay {G} to end this effect." is one instruction in three sentences (CR 205.1a, 303.4, 613.1d, 116.2c; Tempting Licid, eff.edhe52.licid.becomesAura.attach.payToEnd): "it" in the second is
 * the creature that just became an Aura, and the third sentence names the cost of ending the first. They are joined only when all three come in this order and the third is "You may pay <mana> to end
 * this effect." ; any other sentences are left as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm.toLowerCase()).join(' ');
const FIRST = /^(?:~|this creature) loses this ability and becomes an aura enchantment with enchant creature \.$/;
const SECOND = /^attach it to .* \.$/;
const THIRD = /^you may pay .* to end this effect \.$/;

export function joinEdhE52Licid<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    const b = pieces[i + 2];
    if (a !== undefined && b !== undefined && FIRST.test(norms(p.tokens)) && SECOND.test(norms(a.tokens)) && THIRD.test(norms(b.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens, ...b.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
