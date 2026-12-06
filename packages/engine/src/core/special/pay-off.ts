/**
 * edh-j-101: the "pay to stop a delayed trigger" special action (CR 116.2; Glass Asp: "That player loses 2 life at the beginning of their next draw step unless they pay {2} before
 * that step.", rulings 2004-10-04 and 2006-09-25: the payment may be made any time before the draw step, including in response).
 *
 * Listed (core/legal.ts) for the player with priority, once for each delayed triggered ability that names that player in its `payOff` (the `delay` step's `payOff`) while the cost can be
 * paid now. The action names the object that made the delayed trigger and the position of the record (`option`, an index into `GameState.delayedTriggers`). Performing it pays the cost
 * (cancellable, CR 734.1) and removes the record, so it never triggers; once it has triggered (it is on the stack) the record is gone and nothing can be paid. Each record is paid for
 * separately. The mana is spent on a special action, neither a spell nor an ability (CR 116.2), so the plan names no spend context.
 *
 * The payment is performed by effects/handlers/pay-off-ops.ts, which installs itself here when it loads (as core/special/ignore-effect.ts).
 */
import type { CostDef } from '../../types/ability';
import type { ObjectId, PlayerId } from '../../types/ids';
import type { GameState } from '../../types/state';
import { IllegalAction, type Game } from '../game';
import type { SpecialActionHandler } from '../registries';

/** What performs the action (installed by effects/handlers/pay-off-ops.ts). */
export interface PayOffImpl {
  payable(s: GameState, player: PlayerId, cost: CostDef): boolean;
  perform(g: Game, player: PlayerId, cost: CostDef, label: string): void;
}
let impl: PayOffImpl | null = null;
export function installPayOff(f: PayOffImpl | null): void {
  impl = f;
}

/** The delayed triggers `player` may pay to stop now, with the position of each record; none when the game has none. Pure. */
export function payableDelayed(s: GameState, player: PlayerId): { index: number; sourceId: ObjectId; cost: CostDef }[] {
  if (impl === null) return []; // fail closed
  const out: { index: number; sourceId: ObjectId; cost: CostDef }[] = [];
  s.delayedTriggers.forEach((r, index) => {
    if (r.payOff === undefined || r.payOff.player !== player || !impl!.payable(s, player, r.payOff.cost)) return;
    out.push({ index, sourceId: r.source.id, cost: r.payOff.cost });
  });
  return out;
}

export const PAY_OFF_HANDLERS: readonly SpecialActionHandler[] = [
  {
    kind: 'payOff',
    list: (g, player) => payableDelayed(g.s, player).map((x) => ({ object: x.sourceId, option: x.index, label: `Pay to stop ${g.nameOf(x.sourceId)}'s delayed triggered ability`, cost: x.cost })),
    perform: (g, action) => {
      const hit = action.option === undefined ? undefined : payableDelayed(g.s, action.player).find((x) => x.index === action.option && x.sourceId === action.object);
      if (hit === undefined) throw new IllegalAction('No delayed triggered ability can be stopped by paying now (CR 116.2).', ['CR 116.1', 'CR 116.2']);
      const rec = g.s.delayedTriggers[hit.index]!;
      const label = `stopping ${g.nameOf(hit.sourceId)}'s delayed triggered ability`;
      impl!.perform(g, action.player, hit.cost, label);
      g.s.delayedTriggers = g.s.delayedTriggers.filter((r) => r.id !== rec.id);
      g.log(`${g.player(action.player).name} pays to stop ${g.nameOf(hit.sourceId)}'s delayed triggered ability.`, { rules: ['CR 116.2', 'CR 603.7'], level: 'action' });
    },
  },
];
