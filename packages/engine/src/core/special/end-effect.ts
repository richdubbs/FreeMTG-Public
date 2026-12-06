/**
 * edh-e-52: the "pay to end this effect" special action (CR 116.2c; Tempting Licid: "This creature loses this ability and becomes an Aura enchantment with enchant creature. Attach it to
 * target creature. You may pay {G} to end this effect."; ruling 2013-04-15: "Paying the cost to end the effect is a special action and can't be responded to.").
 *
 * "Some effects allow a player to take an action at a later time, usually to end a continuous effect ... Doing so is a special action. A player can take such an action any time they have
 * priority" (CR 116.2c). Listed (core/legal.ts) for the player with priority, once for each continuous effect they control whose record has an `endCost` (`ContinuousEffectRec.endCost`, copied from the
 * `effect` step) while its source is still on the battlefield and the cost can be paid now. The action names the source and which of its endable records: `{type:'special', kind:'endEffect', object,
 * option}` (`option` counts the records of that source in the order they began). Performing it pays the cost (cancellable decisions, CR 734.1), deletes the record (the effect ends at once and nothing
 * can respond) and unattaches the source when it is attached but no longer an Aura, Equipment or Fortification (CR 704.5p would do the same at the next check).
 *
 * The payment is performed by effects/handlers/end-effect-ops.ts, which installs itself here when it loads (an import cycle otherwise, as core/special/ignore-effect.ts).
 */
import type { CostDef } from '../../types/ability';
import type { ObjectId, PlayerId } from '../../types/ids';
import type { ContinuousEffectRec, GameState } from '../../types/state';
import { IllegalAction, type Game } from '../game';
import type { SpecialActionHandler } from '../registries';

/** What performs the action (installed by effects/handlers/end-effect-ops.ts). */
export interface EndEffectImpl {
  payable(s: GameState, player: PlayerId, cost: CostDef): boolean;
  perform(g: Game, player: PlayerId, rec: ContinuousEffectRec): void;
}
let impl: EndEffectImpl | null = null;
export function installEndEffect(f: EndEffectImpl | null): void {
  impl = f;
}

/** The effects `player` may pay to end now: one entry per record, with the source's object id and the record's index among that source's endable records. Pure. */
export function endableEffects(s: GameState, player: PlayerId): { rec: ContinuousEffectRec; source: ObjectId; option: number; cost: CostDef; name: string }[] {
  if (impl === null) return []; // fail closed
  const out: { rec: ContinuousEffectRec; source: ObjectId; option: number; cost: CostDef; name: string }[] = [];
  const seen = new Map<ObjectId, number>();
  for (const rec of s.continuousEffects) {
    if (rec.endCost === undefined || rec.controller !== player || rec.source === null) continue;
    const src = s.objects[rec.source.id];
    if (!src || src.zone !== 'battlefield') continue;
    const option = seen.get(src.id) ?? 0;
    seen.set(src.id, option + 1);
    if (!impl.payable(s, player, rec.endCost)) continue;
    out.push({ rec, source: src.id, option, cost: rec.endCost, name: rec.sourceName });
  }
  return out;
}

export const END_EFFECT_HANDLERS: readonly SpecialActionHandler[] = [
  {
    kind: 'endEffect',
    list: (g, player) => endableEffects(g.s, player).map((x) => ({ object: x.source, option: x.option, label: `Pay to end ${x.name}'s effect`, cost: x.cost })),
    perform: (g, action) => {
      const hit = action.object === undefined ? undefined : endableEffects(g.s, action.player).find((x) => x.source === action.object && x.option === (action.option ?? 0));
      if (hit === undefined) throw new IllegalAction('No effect of that object can be ended by paying now (CR 116.2c).', ['CR 116.1', 'CR 116.2c']);
      impl!.perform(g, action.player, hit.rec);
    },
  },
];
