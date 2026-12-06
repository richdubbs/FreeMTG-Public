/**
 * edh-j-101: the performer of the "pay to stop a delayed trigger" special action (CR 116.2; core/special/pay-off.ts), installed there when this module loads (that module can import
 * neither the cost payer nor the effects; as effects/handlers/ignore-effect-ops.ts). The cost is paid with cancellable decisions (cancelling reverses the whole action, CR 734.1).
 */
import type { Game } from '../../core/game';
import { installPayOff } from '../../core/special/pay-off';
import { planDenial, planFromCostDef } from '../../rules/cost';
import { performEffectPayment } from '../perform';

installPayOff({
  payable: (s, player, cost) => planDenial(s, player, null, planFromCostDef(cost, 0)) === null,
  perform: (g: Game, player, cost, label) => {
    performEffectPayment(g, player, null, planFromCostDef(cost, 0), label);
  },
});
