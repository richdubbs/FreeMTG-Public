/**
 * edh-k-1013 (Commander worker P12, round 1013): op handlers in a table of their own (design 5.2: `op:<op>` is a capability because it has a handler here AND a renderer).
 * Ops: setX (CR 107.3, 601.2b; Glava, Five-Advents Mage: "you may have the value of X become 5").
 */
import type { OpHandlers } from '../api';
import type { PlayerId } from '../../types/ids';
import { assistersOf, evalQty } from '../eval';
import { resolveObjs } from '../refs';
import { did, NOTHING } from './zones-util';
import { drawHandler } from './cards-draw';

export const EDH_K1013_HANDLERS: OpHandlers = {
  /**
   * CR 107.3, 601.2b: the value of X of a spell or activated ability on the stack becomes `to`; no more mana is paid and none is returned (the mana already spent stays what it was). A stack object
   * with no announced X, or one that has left the stack, is left alone.
   */
  setX: (cx, step) => {
    const value = evalQty(cx, step.to);
    if (value === undefined) return NOTHING;
    const to = Math.max(0, Math.trunc(value));
    let n = 0;
    for (const h of resolveObjs(cx, step.what)) {
      const o = cx.g.s.objects[h.id];
      if (!o || o.zone !== 'stack' || h.zone !== 'stack' || o.stack?.x === undefined) continue;
      o.stack.x = to;
      n++;
      cx.g.log(`The value of X of ${cx.g.nameOf(o.id)} becomes ${to}.`, { rules: ['CR 107.3', 'CR 601.2b'], level: 'info' });
    }
    return n > 0 ? did(n) : NOTHING;
  },
  /**
   * CR 702.132a, 601.2h, 121.1 (Yume, Chronicler of Valor): "you and that player each draw a card": the controller, then each other player who paid some of the generic mana of the spell with
   * assist, draws `count` cards. When no one helped, only the controller draws.
   */
  assistDraw: (cx, step) => {
    const players: PlayerId[] = [cx.controller, ...assistersOf(cx, step.what).filter((p) => p !== cx.controller && !cx.g.player(p).hasLost)];
    let n = 0;
    for (const p of players) {
      const r = drawHandler({ ...cx, controller: p }, { op: 'draw', who: { ref: 'you' }, count: step.count });
      if (r.performed) n++;
    }
    return n > 0 ? did(n) : NOTHING;
  },
};
