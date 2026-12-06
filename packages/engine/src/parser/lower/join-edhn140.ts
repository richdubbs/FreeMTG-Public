/**
 * edh-next-140 sentence join (parser/lower/ability.ts#buildProgram): "Return it to the battlefield. It's an Aura enchantment with enchant Forest you control and "..." ~ loses all other
 * abilities." is one instruction (CR 303.4f, 614.1c, 613.1d; Harold and Bob, First Numens, eff.edhn140.return.bf.asAura.losesOthers): the second sentence says how the object ENTERS (an Aura,
 * attached as it enters, with nothing to enchant it stays where it is), so the two sentences are joined and one template reads them. Joined only for a first sentence "return it to the
 * battlefield." (or "return ~ to the battlefield.") followed by a sentence that starts "it's an aura enchantment with enchant" and ends "loses all other abilities."; any other sentences are left as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm.toLowerCase()).join(' ');
const FIRST = /^return (?:it|~) to the battlefield \.$/;
const SECOND = /^it's an aura enchantment with enchant .* loses all other abilities \.$/;
// edh-j-115 (Old-Growth Troll): the same sentence without "loses all other abilities": it keeps its other abilities and ends with the quoted ability (eff.edhj115.return.bf.asAura.keepsOthers)
const SECOND_KEEPS = /^it's an aura enchantment with enchant [^"]* and /;

export function joinEdhN140ReturnAsAura<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    if (a !== undefined && FIRST.test(norms(p.tokens)) && (SECOND.test(norms(a.tokens)) || (SECOND_KEEPS.test(norms(a.tokens)) && a.tokens.filter((t) => t.kind === 'QUOTE').length === 1 && a.tokens[a.tokens.length - 1]!.kind === 'QUOTE'))) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
