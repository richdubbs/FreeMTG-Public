/**
 * edh-k-1010 (template code edhk1010): readings of the `Event` hole (parser/holes/event.ts).
 *  - "a spell or ability you control causes one or more cards to be exiled from an opponent's library" (CR 400.3, 406.3, 603.2c, 608.2, 109.5; The Madcap Jester): cards an opponent
 *    owns that went from a library to exile while a spell or ability YOU control resolved (the zoneChanged event's `causedBy`, core/zones.ts); one trigger for all the cards of one
 *    instruction, and "those cards" are the cards it moved.
 */
import type { EventPattern } from '../../types/ability';
import type { Alt, HoleCtx } from './core';
import { P, phraseAt } from './core';

const W_YOU_CAUSE_EXILE_OPP_LIBRARY = [
  P("a spell or ability you control causes one or more cards to be exiled from an opponent 's library"),
  P("a spell or ability you control causes one or more cards to be put into exile from an opponent 's library"),
];

export function youCauseExileFromOpponentLibrary(ctx: HoleCtx, pos: number): Alt[] {
  for (const w of W_YOU_CAUSE_EXILE_OPP_LIBRARY) {
    const e = phraseAt(ctx, pos, w);
    if (e >= 0) return [{ end: e, value: [{ ev: 'zoneChange', subject: { isCard: true, owner: 'opponent' }, from: 'library', to: 'exile', causedBy: 'you' } satisfies EventPattern], flags: ['batch'] }];
  }
  return [];
}
