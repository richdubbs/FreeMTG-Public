/**
 * edh-f-2 sentence joins (parser/lower/ability.ts#buildProgram). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 *
 * `putThenSacrificeWhenLoseControl` (CR 603.7, 603.7c, 108.4; Seraph): "Put that card onto the battlefield under your control at the beginning of the next end step. Sacrifice the creature
 * when you lose control of ~.": the second sentence is a delayed trigger about the creature the first sentence's delayed trigger puts onto the battlefield, so it is made when that one
 * resolves (eff.edhf2.putThat.nextEnd.sacrificeWhenLoseControlOfSelf).
 *
 * `lookThenBottomAndTop` (CR 701.29a, 401.4; Ransack): "Look at the top five cards of target player's library. Put any number of them on the bottom of that library in any order and the
 * rest on top of the library in any order.": one instruction, the looking player arranges the cards they look at (eff.edhf2.look.topN.player.anyBottom.restTop).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const PUT_NEXT_END = 'put that card onto the battlefield under your control at the beginning of the next end step .';
const SACRIFICE_WHEN = 'sacrifice the creature when you lose control of ~ .';
const LOOK_TOP_OF_PLAYERS = /^look at the top \S+ cards of .+ 's library \.$/;
const BOTTOM_AND_TOP = 'put any number of them on the bottom of that library in any order and the rest on top of the library in any order .';

export function joinEdhF2<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    if (a !== undefined && ((norms(p.tokens) === PUT_NEXT_END && norms(a.tokens) === SACRIFICE_WHEN) || (LOOK_TOP_OF_PLAYERS.test(norms(p.tokens)) && norms(a.tokens) === BOTTOM_AND_TOP))) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
      i += 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
