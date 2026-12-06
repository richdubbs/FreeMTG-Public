/**
 * edh-j-400: the performer of the `discardSelf` special action (CR 116.2, 701.9a; core/special/discard-self.ts), installed there when this module loads (that module can import neither the
 * cost payer nor the effects: as effects/handlers/ignore-effect-ops.ts). The card is discarded as a cost that discards "this card" is (cycling): the same payer, so a "can't discard" effect,
 * discard triggers and madness work as they do for any discard.
 */
import type { Game } from '../../core/game';
import { installDiscardSelf } from '../../core/special/discard-self';
import { planDenial, planFromCostDef } from '../../rules/cost';
import { performEffectPayment } from '../perform';
import type { CostDef } from '../../types/ability';

const DISCARD_THIS_CARD: CostDef = { other: [{ kind: 'discard', count: 1, self: true }] };

installDiscardSelf({
  payable: (s, player, card) => planDenial(s, player, card, planFromCostDef(DISCARD_THIS_CARD, 0)) === null,
  perform: (g: Game, player, card) => {
    performEffectPayment(g, player, card, planFromCostDef(DISCARD_THIS_CARD, 0), `discarding ${g.nameOf(card)}`); // CR 116.2, 701.9a
  },
});
