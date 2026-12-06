/**
 * edh-e-125 (Commander group E; lists edh-e-99/-101/-106 leftovers): holes of the round.
 *
 * `SharesTypeWithYourDiscard` (CR 701.9a, 205.2a, 608.2c, 608.2h; Creeping Dread: "Each player discards a card. Each opponent who discarded a card that shares a card type with the card
 * you discarded loses 3 life."): the words "a card that shares a card type with the card you discarded". The value is the condition for the opponent of a `forEach`'s binding `each`: at
 * least one of the cards the discard right before reported was owned by that opponent and shares a card type with a card of it that you owned (a card is discarded by its owner,
 * CR 701.9a). Both descriptions carry C7's `$moved` marker (parser/holes/moved-words.ts): lower/quantities.ts binds them to the ONE earlier discard, or the sentence is manual.
 */
import type { Condition } from '../../types/ability';
import type { Alt, HoleCtx } from './core';
import { P, phraseAt } from './core';
import { MOVED_MARK } from './moved-words';

const W_SHARES = P('a card that shares a card type with the card you discarded');

export function sharesTypeWithYourDiscard(ctx: HoleCtx, pos: number): Alt[] {
  const e = phraseAt(ctx, pos, W_SHARES);
  if (e < 0) return [];
  const mine = { ref: 'each', filter: { isCard: true, [MOVED_MARK]: 'discarded', owner: 'you' } };
  const counted = { ref: 'each', filter: { isCard: true, [MOVED_MARK]: 'discarded', owner: { ref: 'bound', name: 'each' }, sharesWith: { with: mine, quality: 'cardType' } } };
  return [{ end: e, value: { cond: 'compare', left: { q: 'count', of: counted }, op: '>=', right: 1 } as unknown as Condition }];
}
