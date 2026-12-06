/**
 * edh-k-1105 sentence join (parser/lower/ability.ts#buildProgram; CR 707.12, 608.2c; Spellweaver Volute): "Copy the enchanted instant card. You may cast the copy without paying its mana cost."
 * In a trigger of a spell cast, "its" has two compatible antecedents (the spell and the enchanted card, design 6.4), but it is the copy's own mana cost the sentence means. Only this
 * exact pair of sentences: the second one is read as "... without paying the copy's mana cost" (template rid.edhk1105.mayCastCopy.free.enchantedCard); the first is left as it is.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^copy the enchanted \S+ card \.$/;
const SECOND = /^you may cast the copy without paying its mana cost \.$/;

export function joinEdhK1105<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const b = pieces[i + 1];
    if (b !== undefined && FIRST.test(norms(p.tokens)) && SECOND.test(norms(b.tokens))) {
      const second = b.tokens.flatMap((t, k) => (t.norm === 'its' && b.tokens[k - 1]?.norm === 'paying'
        ? [{ ...t, text: 'the', norm: 'the' }, { ...t, text: 'copy', norm: 'copy' }, { ...t, text: "'s", norm: "'s" }] : [t]));
      out.push(p, { ...b, tokens: second });
      i += 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
