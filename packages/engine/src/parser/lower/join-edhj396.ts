/**
 * edh-j-396 sentence join (parser/lower/ability.ts#sequence): "Put that card onto the battlefield under your control. Sacrifice it when you lose control of ~." (CR 603.7, 400.7, 108.4) is
 * one instruction: the second sentence is a delayed trigger about the cards the first puts onto the battlefield, so it is made when that one resolves
 * (eff.edhj396.putThatCard.sacrificeItWhenLoseControlOfSelf). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = 'put that card onto the battlefield under your control .';
const SECOND = 'sacrifice it when you lose control of ~ .';

export function joinEdhJ396<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    if (a !== undefined && norms(p.tokens) === FIRST && norms(a.tokens) === SECOND) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
      i += 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
