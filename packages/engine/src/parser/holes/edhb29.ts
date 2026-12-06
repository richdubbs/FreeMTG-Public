/**
 * edh-b-29 (Commander group B, EDHREC ranks 10,001-30,000; code edhb29): the round's hole readings.
 */
import type { Alt, HoleCtx } from './core';
import { P, anaphorObj, phraseAt } from './core';

const W_NUMBER_OF_UNTAPPED_LANDS = P('the number of untapped lands');
const W_CONTROLLED_AT_BEGINNING_OF_THIS_TURN = P('controlled at the beginning of this turn');

/**
 * edh-b-29 (CR 500.1, 110.5, 608.2h; Power Surge: "... deals X damage to that player, where X is the number of untapped lands they controlled at the beginning of this turn."): "the
 * number of untapped lands <player> controlled at the beginning of this turn": `{q:'untappedLandsAtTurnStart', of}`, the record the game makes for every player as a turn begins. The
 * player is "they" (a player named before) or "you".
 */
export function edhb29QtyAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  const n = phraseAt(ctx, pos, W_NUMBER_OF_UNTAPPED_LANDS);
  if (n < 0) return out;
  // "they" is the ONE player an earlier clause named (Oracle's singular "they": a singular player anaphor, so a group of players is no antecedent); "you" is the controller
  const who = ctx.toks[n]?.norm === 'they' ? anaphorObj({ sort: 'player', number: 'singular', text: 'they' }) : ctx.toks[n]?.norm === 'you' ? { ref: 'you' } : null;
  if (who === null) return out;
  const e = phraseAt(ctx, n + 1, W_CONTROLLED_AT_BEGINNING_OF_THIS_TURN);
  if (e >= 0) out.push({ end: e, value: { q: 'untappedLandsAtTurnStart', of: who } as never });
  return out;
}
