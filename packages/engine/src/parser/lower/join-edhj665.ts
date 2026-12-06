/**
 * edh-j-665: sentence join (CR 701.52a, 603.7, 611.2b, 707.12; Myra the Magnificent): the two sentences that make one delayed instruction, the second about the copy the first makes:
 *  "For as long as that Attraction is on the battlefield, whenever you visit it, copy the exiled card." + "You may cast the copy without paying its mana cost."
 *  (eff.edhj665.visitCopyExiledMayCast)
 * Any other sentences are left as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^for as long as that attraction is on the battlefield , whenever you visit it , copy the exiled card \.$/;
const SECOND = /^you may cast the copy without paying its mana cost \.$/;

export function joinEdhJ665<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const b = pieces[i + 1];
    if (b !== undefined && FIRST.test(norms(p.tokens)) && SECOND.test(norms(b.tokens))) {
      // "visit it" is read as "visit that Attraction" (the same object; a bare "it" has the exiled card as a second candidate, design 6.4)
      const tokens = p.tokens.flatMap((t, k) => (t.norm === 'it' && p.tokens[k - 1]?.norm === 'visit' ? [{ ...t, text: 'that', norm: 'that' }, { ...t, text: 'attraction', norm: 'attraction' }] : [t]));
      // "paying its mana cost": the same pronoun problem; it is the copy's cost, read here as a hole that names an Attraction, since the template ignores which object it is (the cast is the card's own)
      const second = b.tokens.flatMap((t, k) => (t.norm === 'its' && b.tokens[k - 1]?.norm === 'paying' ? [{ ...t, text: 'that', norm: 'that' }, { ...t, text: 'attraction', norm: 'attraction' }, { ...t, text: "'s", norm: "'s" }] : [t]));
      out.push({ ...p, tokens: [...tokens, ...second] });
      i += 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
