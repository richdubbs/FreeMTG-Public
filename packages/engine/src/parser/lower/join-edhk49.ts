/**
 * edhk49 sentence join (parser/lower/ability.ts#buildProgram): "You may choose any number of other creatures that spell could target and pay {2} for each of those creatures. If you do, for each of
 * those creatures, copy that spell. The copy targets that creature." (Feather, Radiant Arbiter; CR 707.10c, 118.1, 608.2d) is one instruction: the second and third sentences act on the creatures
 * the first only chose, and "if you do" is the payment of the first. The three are joined, so one template reads them (eff.edhk49.copy.payEach.chosen). Joined only for exactly this shape.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^you may choose any number of other creatures that spell could target and pay (\{[^{}xX]+\} ?)+for each of those creatures \.$/;
const SECOND = 'if you do , for each of those creatures , copy that spell .';
const THIRD = 'the copy targets that creature .';

export function joinEdhK49<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    const b = pieces[i + 2];
    if (a !== undefined && b !== undefined && FIRST.test(norms(p.tokens)) && norms(a.tokens) === SECOND && norms(b.tokens) === THIRD) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens, ...b.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
