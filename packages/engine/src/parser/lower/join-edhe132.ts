/**
 * edh-e-132 sentence joins (parser/lower/ability.ts#buildProgram). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 *
 * `chooseTypeRevealHandTokens` (CR 608.2d, 607.2d, 701.20a, 111.1; Fertile Imagination): "Choose a card type. Target opponent reveals their hand. Create two 1/1 green Saproling creature tokens for
 * each card of the chosen type revealed this way.": the three sentences are one instruction ("revealed this way" reads the reveal of the second; eff.edhe132.chooseCardType.reveal.createTokensPerChosen).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const CHOOSE_TYPE = 'choose a card type .';
const REVEAL_HAND = /^target (opponent|player) reveals their hand \.$/;
const TOKENS_PER_CHOSEN = /^create \S+ .* tokens for each card of the chosen type revealed this way \.$/;

export function joinEdhE132<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    const b = pieces[i + 2];
    if (a !== undefined && b !== undefined && norms(p.tokens) === CHOOSE_TYPE && REVEAL_HAND.test(norms(a.tokens)) && TOKENS_PER_CHOSEN.test(norms(b.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens, ...b.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
