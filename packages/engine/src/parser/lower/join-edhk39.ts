/**
 * edh-k-39 sentence rewrite (parser/lower/ability.ts#buildProgram; CR 608.2c, 601.2, 118.9): "You may cast the exiled card without paying its mana cost if it's a spell with mana value less than N.
 * If you don't cast it this way, you may cast it this turn." In a trigger that also made another object (a Treasure token) or has the spell cast as its event, the two "it" of the
 * second sentence have several compatible antecedents (design 6.4), but the sentence right before names the exiled card alone and both mean that card: they are read as "that card".
 * Only this exact pair of sentences; the words of the second sentence are rewritten, the first is left as it is.
 */
import type { Tok } from '../holes/tok';

const norms = (tokens: readonly Tok[]): string => tokens.map((t) => t.norm).join(' ');

const FIRST = /^then you may cast the exiled card without paying its mana cost if it's a spell with mana value less than .* \.$/;
const SECOND = "if you don't cast it this way , you may cast it this turn .";

export function joinEdhK39<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const prev = pieces[i - 1];
    if (prev !== undefined && FIRST.test(norms(prev.tokens)) && norms(p.tokens) === SECOND) {
      const tokens: Tok[] = [];
      for (const t of p.tokens) {
        if (t.norm !== 'it') { tokens.push(t); continue; }
        tokens.push({ ...t, text: 'that', norm: 'that' }, { ...t, text: 'card', norm: 'card' });
      }
      out.push({ ...p, tokens });
      continue;
    }
    out.push(p);
  }
  return out;
}
