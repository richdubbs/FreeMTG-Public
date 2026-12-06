/**
 * A pump ability on the bot's own blocked attacker that only wins the fight after several activations ("{B}: ~ gets +1/+1 until end of turn", Nantuko
 * Shade; CR 602.2, 611.2): one more activation is worth making when the mana left pays for enough of them that the attacker lives and kills every
 * blocker (CR 510.1), counting the pumps already on the stack. One activation at a time: each is weighed again once the last has resolved.
 */
import type { AbilityDef, ObjectId } from '@openmtg/engine';
import type { Ctx } from './context';
import { fight, fighter } from './fight';
import { summarize } from './intent';
import { manaUnits, payable } from './mana';
import { stackBoosts } from './stakes';
import type { Window } from './windows';

type Activated = Extract<AbilityDef, { kind: 'activated' }>;

/** A combat-trick score when repeated activations of `def` make `source`'s block a win, else 0. */
export function pumpLadderScore(ctx: Ctx, source: ObjectId, def: Activated, w: Window): number {
  const combat = ctx.view.combat;
  if (w !== 'myCombat' || !combat || (combat.damageSteps ?? 0) > 0 || def.limit !== undefined || def.cost.tap || def.cost.untap || (def.cost.other ?? []).length > 0) return 0;
  const a = combat.attackers.find((x) => x.id === source);
  if (!a || a.blockedBy.length === 0) return 0;
  const mana = def.cost.mana ?? [];
  if (mana.length === 0 || mana.some((m) => m.kind === 'variable')) return 0;
  const s = summarize(def.effect);
  const p = s.selfPump;
  if (!p || p.toughness <= 0 || s.uses.length > 0 || s.manual) return 0;
  const onStack = stackBoosts(ctx);
  const boost = (id: ObjectId, k = 0) => ({ power: (onStack.get(id)?.power ?? 0) + k * p.power, toughness: (onStack.get(id)?.toughness ?? 0) + k * p.toughness });
  const blockers = a.blockedBy.map((b) => fighter(ctx, b, boost(b)));
  const wins = (k: number): boolean => { const o = fight(fighter(ctx, source, boost(source, k)), blockers); return !o.attackerDies && o.killed.length === blockers.length; };
  if (wins(0)) return 0;
  const units = manaUnits(ctx);
  for (let k = 1; k <= 20 && payable(units, Array.from({ length: k }, () => mana).flat()); k++) if (wins(k)) return 110;
  return 0;
}
