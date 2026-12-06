/**
 * edh-f-3: a sentence join, so that one template reads sentences that make one instruction (as the joins of lower/ability.ts). Any other sentences are left as they are.
 *
 * `joinEdhF3` (CR 104.2b, 104.4c, 119.1, 608.2c; Celestial Convergence, eff.edhf3.if.highestLifeWins.tiedDraw): "If C, the player with the highest life total wins the game." and
 * "If two or more players are tied for highest life total, the game is a draw." are one instruction: the second sentence says what the first does when no one player has the highest
 * life total (read alone it would end the game whenever two players are tied, whatever C says).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhF3<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    if (next !== undefined && /^if .+ , the player with the highest life total wins the game \.$/.test(norms(p.tokens))
      && norms(next.tokens) === 'if two or more players are tied for highest life total , the game is a draw .') {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
