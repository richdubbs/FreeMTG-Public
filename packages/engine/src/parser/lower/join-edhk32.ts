/**
 * edhk32 sentence join (parser/lower/ability.ts#buildProgram): "Look at target opponent's hand and exile those cards face down. You may play those cards this turn, and mana of any type can be
 * spent to cast them. Until end of turn, whenever you play a land or cast a spell this way, its owner draws a card. At the beginning of the next end step, return the exiled cards to their
 * owner's hand." (Apple of Eden, Isu Relic; CR 406.3, 601.2, 305.1, 603.7, 400.3) is one instruction: every later sentence acts on the cards the first one exiled. The four sentences are
 * joined, so one template reads them (eff.edhk32.lookHandExileFaceDown.playThisTurn). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^look at .+ 's hand and exile those cards face down \.$/;
const SECOND = 'you may play those cards this turn , and mana of any type can be spent to cast them .';
const THIRD = 'until end of turn , whenever you play a land or cast a spell this way , its owner draws a card .';
const FOURTH = "at the beginning of the next end step , return the exiled cards to their owner 's hand .";

export function joinEdhK32<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    const b = pieces[i + 2];
    const c = pieces[i + 3];
    if (a !== undefined && b !== undefined && c !== undefined && FIRST.test(norms(p.tokens)) && norms(a.tokens) === SECOND && norms(b.tokens) === THIRD && norms(c.tokens) === FOURTH) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens, ...b.tokens, ...c.tokens] });
      i += 3;
      continue;
    }
    out.push(p);
  }
  return out;
}
