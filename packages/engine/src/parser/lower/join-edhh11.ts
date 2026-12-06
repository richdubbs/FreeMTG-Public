/**
 * edh-h-11: a sentence join, so that one template reads sentences that make one instruction (as the joins of lower/ability.ts). Any other sentences are left as they are.
 *
 * `joinEdhH11` (CR 701.20e, 608.2c, 608.2d; Cruel Fate, eff.edhh11.look.topN.player.oneGraveyard.restTop): "Look at the top ... cards of ...'s library." and "Put one of those
 * cards into that player's graveyard and the rest on top of their library in any order." are one instruction: the second sentence divides exactly the cards the first looked at.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhH11<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    if (next !== undefined && /^look at the top .+ cards of .+ 's library \.$/.test(norms(p.tokens))
      && norms(next.tokens) === "put one of those cards into that player 's graveyard and the rest on top of their library in any order .") {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
