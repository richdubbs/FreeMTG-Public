/**
 * edh-j-323 sentence join (parser/lower/ability.ts#buildProgram): "Reveal the top ten cards of your library. Starting with the next opponent in turn order, each opponent chooses a
 * different nonland card from among them. Put the chosen cards into your hand and the rest on the bottom of your library in a random order." (Manifold Insights; CR 608.2c, 701.20a): the
 * second and third sentences name the cards the first one revealed, which a rider cannot say; the three sentences are joined and one template reads them
 * (eff.edhj323.revealTop.startingNextOpp.eachChoosesDifferentNonland.toHand.restBottomRandom). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^reveal the top \S+ cards of your library \.$/;
const SECOND = /^starting with the next opponent in turn order , each opponent chooses a different nonland card from among them \.$/;
const THIRD = /^put the chosen cards into your hand and the rest on the bottom of your library in a random order \.$/;

export function joinEdhJ323<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
