/**
 * edh-j-310 sentence join (parser/lower/ability.ts#buildProgram): "Each player reveals the top card of their library. For each creature card revealed this way, create a token
 * that's a copy of that card, except it's 1/1, it's a Spirit in addition to its other types, and it has flying. If no creature cards were revealed this way, return ~ to its owner's
 * hand." (Haunting Imitation; CR 701.20a, 707.2, 608.2c): the second and third sentences name the cards the first one reveals ("that card", "this way"), which a rider cannot say; the
 * three sentences are joined and one template reads them (eff.edhj310.eachReveals.creatureTokenCopies.else.returnSelf). Joined only for exactly this shape, else the sentences stay
 * as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^each player reveals the top card of their library \.$/;
const SECOND = /^for each creature card revealed this way , create a token that's a copy of that card , except it's \d+\/\d+ , it's a spirit in addition to its other types , and it has flying \.$/;
const THIRD = /^if no creature cards were revealed this way , return ~ to its owner 's hand \.$/;

export function joinEdhJ310<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
