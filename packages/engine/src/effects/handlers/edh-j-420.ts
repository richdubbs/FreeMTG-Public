/**
 * edh-j-420: op handlers in a table of their own (design 5.2: `op:<op>` is a capability because it has a handler here AND a renderer).
 * Ops: holdRevealed (CR 400.2, 402.3, 305.1, 601.3; Firestorm Phoenix).
 */
import type { OpHandlers } from '../api';
import { resolveObjs, resolvePlayers } from '../refs';
import { logAction, playerName } from './cards-util';
import { NOTHING } from './zones-util';

export const EDH_J420_HANDLERS: OpHandlers = {
  /**
   * "Until that player's next turn, that player plays with that card revealed in their hand and can't play it." (Firestorm Phoenix): each card of `what` that is in a hand now is revealed
   * to every player and can't be cast or played as a land until the next turn of `whose` begins (core/turn.ts clears it; statics/hooks.ts and core/view.ts read it). A card that is
   * not in a hand is left alone (the effect has nothing to hold). Nothing happens when `whose` names no player.
   */
  holdRevealed: (cx, st) => {
    const g = cx.g;
    const [whose] = resolvePlayers(cx, st.whose);
    if (whose === undefined) return NOTHING;
    let n = 0;
    for (const h of resolveObjs(cx, st.what)) {
      const o = g.s.objects[h.id];
      if (o === undefined || o.zone !== 'hand' || o.kind !== 'card') continue;
      o.revealHold = whose;
      n++;
      logAction(cx, `${g.nameOf(o.id)} is revealed in ${playerName(g, o.owner)}'s hand and can't be played until ${playerName(g, whose)}'s next turn.`, ['CR 402.3', 'CR 601.3']);
    }
    return n === 0 ? NOTHING : { performed: true, count: n };
  },
};
