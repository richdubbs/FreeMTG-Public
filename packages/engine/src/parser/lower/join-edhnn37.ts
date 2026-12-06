/**
 * edh-n-37 sentence join (parser/lower/ability.ts#buildProgram): "Each player reveals the top card of their library. The player who reveals the card with the greatest mana value may change the
 * target or targets. If two or more cards are tied for greatest, the target or targets remain unchanged. Changing targets this way doesn't trigger abilities of permanents named ~." (Psychic
 * Battle) is one instruction (CR 701.20a, 115.7a, 608.2c): the later sentences speak of the reveal of the first. The four are joined so one template reads them
 * (eff.edhnn37.eachRevealsTop.greatest.mayChangeTargets). Joined only for exactly this shape.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^(.* , )?each player reveals the top card of their library \.$/;
const SECOND = /^the player who reveals the card with the greatest mana value may change the target or targets \.$/;
const THIRD = /^if two or more cards are tied for greatest , the target or targets remain unchanged \.$/;
const FOURTH = /^changing targets this way doesn't trigger abilities of permanents named [^.]+ \.$/;

export function joinEdhNn37<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const [a, b, c] = [pieces[i + 1], pieces[i + 2], pieces[i + 3]];
    if (a !== undefined && b !== undefined && c !== undefined && FIRST.test(norms(p.tokens)) && SECOND.test(norms(a.tokens)) && THIRD.test(norms(b.tokens)) && FOURTH.test(norms(c.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens, ...b.tokens, ...c.tokens] });
      i += 3;
      continue;
    }
    out.push(p);
  }
  return out;
}
