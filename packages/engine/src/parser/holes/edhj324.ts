/**
 * edh-j-324 (Commander effort, part 324; template code edhj324): readings of the `Event` hole (parser/holes/event.ts).
 *  - "a spell or ability an opponent controls causes you to discard cards" (CR 701.9a, 603.2c, 109.5; Pure Intentions): the cards YOU discard because of a spell or ability an opponent controls,
 *    all those of one discard instruction together (the `by: 'opponent'` discard action event, triggers/normalize.ts#CAUSE_VERBS, as `trg.edhe54.opponentEffectDiscardsCard` reads a single card);
 *    the plural "cards" is the batch reading, whose cards are "those cards" for the instructions that follow.
 */
import type { EventPattern } from '../../types/ability';
import type { Alt, HoleCtx } from './core';
import { P, phraseAt } from './core';

const W_OPPONENT_EFFECT_DISCARDS_CARDS = P('a spell or ability an opponent controls causes you to discard cards');

export function opponentEffectDiscardsCards(ctx: HoleCtx, pos: number): Alt[] {
  const e = phraseAt(ctx, pos, W_OPPONENT_EFFECT_DISCARDS_CARDS);
  return e >= 0 ? [{ end: e, value: [{ ev: 'action', verb: 'discard', actor: 'you', by: 'opponent' } satisfies EventPattern], flags: ['batch'] }] : [];
}
