/**
 * edhk27 sentence join (parser/lower/ability.ts#buildProgram): "Exile cards from the top of your library until you exile two nonland cards with mana value 4 or less. You may cast one of
 * those two cards without paying its mana cost. Put one of them into your hand. Then put the other cards exiled this way on the bottom of your library in a random order." (Invasion of
 * Alara; CR 406.1, 608.2c, 601.2, 118.9) is one instruction: the second and third sentences act on the cards the first one stopped at, the fourth on the cards it exiled besides them.
 * The four sentences are joined, so one template reads them (eff.edhk27.exileUntil.castOnePutOneBottomRest). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^exile cards from the top of your library until you exile .+ \.$/;
const SECOND = /^you may cast one of those \S+ cards without paying its mana cost \.$/;
const THIRD = 'put one of them into your hand .';
const FOURTH = 'then put the other cards exiled this way on the bottom of your library in a random order .';

export function joinEdhK27<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    const b = pieces[i + 2];
    const c = pieces[i + 3];
    if (a !== undefined && b !== undefined && c !== undefined && FIRST.test(norms(p.tokens)) && SECOND.test(norms(a.tokens)) && norms(b.tokens) === THIRD && norms(c.tokens) === FOURTH) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens, ...b.tokens, ...c.tokens] });
      i += 3;
      continue;
    }
    out.push(p);
  }
  return out;
}
