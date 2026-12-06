/**
 * edh-f-11 sentence join (parser/lower/ability.ts#buildProgram; CR 406.3, 603.7a, 513.1; Suppress): "Target player exiles all cards from their hand face down. At the beginning of the
 * end step of that player's next turn, that player returns those cards to their hand." is one instruction: the delayed return is about the cards and the player of the first sentence,
 * so the two sentences are joined and one template reads them (eff.edhf11.player.exilesHandFaceDown.returnsNextEndStep). Joined only for exactly this shape.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = / exiles? all cards from their hand face down \.$/;
const SECOND = /^at the beginning of the end step of that player 's next turn , that player returns those cards to their hand \.$/;

export function joinEdhF11<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    const first = norms(p.tokens);
    if (next !== undefined && FIRST.test(first) && !first.slice(0, -2).includes(' . ') && SECOND.test(norms(next.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    // Kamahl's Summons (CR 701.20a, 101.4, 111.1): "Each player may reveal any number of creature cards from their hand. Then each player creates <a token> for each card they revealed
    // this way." is one instruction (eff.edhf11.eachPlayer.mayRevealAnyNumber.thenTokenForEach): the tokens count each player's own revealed cards
    if (next !== undefined && first === 'each player may reveal any number of creature cards from their hand .' && /^then each player creates .* for each card they revealed this way \.$/.test(norms(next.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    // Stardew Valley (CR 115.1, 608.2d, 613.1b): "Choose target permanent you control. Draw a card, then another player of your choice may gain control of that permanent." is one
    // instruction about the one target (eff.edhf11.chooseTargetPermanent.draw.anotherPlayerMayGainControl)
    if (next !== undefined && first.endsWith('choose target permanent you control .') && !first.slice(0, -2).includes(' . ') && /^draw .* cards? , then another player of your choice may gain control of that permanent \.$/.test(norms(next.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
