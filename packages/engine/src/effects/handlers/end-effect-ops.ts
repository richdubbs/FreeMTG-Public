/**
 * edh-e-52: the performer of the "pay to end this effect" special action (CR 116.2c; core/special/end-effect.ts), installed there when this module loads (that module can import neither the
 * cost payer nor the effects: as effects/handlers/ignore-effect-ops.ts). The cost is paid with cancellable decisions (cancelling reverses the whole action, CR 734.1); the mana is spent on a
 * special action, neither a spell nor an ability (CR 116.2), so the plan names no spend context. The record then ends (core/durations.ts#endEffectRecord) and a source that is attached but no
 * longer something that can be attached becomes unattached (CR 701.3d, 704.5p: the Licid is a creature again).
 */
import { endEffectRecord } from '../../core/durations';
import type { Game } from '../../core/game';
import { installEndEffect } from '../../core/special/end-effect';
import { charsOfObject } from '../../rules/characteristics';
import { planDenial, planFromCostDef } from '../../rules/cost';
import { isAura, isEquipment, isFortification } from '../../rules/attachment';
import { performEffectPayment } from '../perform';
import { performUnattach } from '../perform-direct';

installEndEffect({
  payable: (s, player, cost) => planDenial(s, player, null, planFromCostDef(cost, 0)) === null,
  perform: (g: Game, player, rec) => {
    const name = rec.sourceName;
    performEffectPayment(g, player, null, planFromCostDef(rec.endCost!, 0), `ending ${name}'s effect`); // CR 116.2c
    endEffectRecord(g, rec.id);
    const o = rec.source === null ? undefined : g.s.objects[rec.source.id];
    if (o && o.attachedTo !== undefined) {
      const c = charsOfObject(g.s, o);
      if (!isAura(c) && !isEquipment(c) && !isFortification(c)) performUnattach(g, o.id);
    }
    g.log(`${g.player(player).name} pays to end ${name}'s effect.`, { rules: ['CR 116.2c'], level: 'action' });
  },
});
