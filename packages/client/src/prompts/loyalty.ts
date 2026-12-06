/**
 * Loyalty abilities the priority prompt can't offer right now (CR 606.3: one each turn at sorcery timing; CR 606.4: a minus cost needs that many loyalty
 * counters): each is listed greyed in the permanent's menu with the engine's reason, instead of missing. Only for the viewer's own permanents on the
 * battlefield, whose abilities are public (CR 606.2).
 */
import { abilityLabel, activatedAbilities, activationDenial, loyaltyCostNow, type GameView, type LegalAction, type ObjectId, type PlayerId } from '@openmtg/engine';
import { stateOfView } from '../board/model';
import { objectName } from './names';

export interface BlockedLoyalty {
  /** The ability as the menu names it ("Chandra, Torch of Defiance: −3: ..."). */
  label: string;
  /** Why it isn't offered, with its rules. */
  reason: string;
}

const isLoyalty = (def: { isLoyalty?: boolean; cost: { loyalty?: number; loyaltyX?: boolean } }): boolean => def.isLoyalty === true || def.cost.loyalty !== undefined || def.cost.loyaltyX === true;

/** The loyalty abilities of `id` that `offered` (its legal actions) leaves out, each with the reason; empty when `id` isn't `player`'s own permanent. */
export function blockedLoyalty(view: GameView, player: PlayerId, id: ObjectId, offered: readonly LegalAction[]): BlockedLoyalty[] {
  const o = view.objects[id];
  if (view.viewer !== player || !o || o.zone !== 'battlefield' || o.controller !== player || o.faceDown || o.phasedOut) return [];
  const s = stateOfView(view);
  const keys = new Set(offered.map((a) => (a.action as { ability?: string }).ability).filter((k) => k !== undefined));
  const name = objectName(view, id);
  const oracle = view.defs[o.defId]?.faces.map((f) => f.oracleText) ?? [];
  return activatedAbilities(s, o)
    .filter((info) => isLoyalty(info.def) && !keys.has(info.key))
    .map((info) => {
      const d = activationDenial(s, player, o, info);
      const reason = d ? `${d.message.replace(/\.$/, '')}.` : "It can't be activated right now.";
      return { label: abilityLabel(name, info.def.text ?? '', undefined, oracle), reason: reason + loyaltyShort(o.counters['loyalty'] ?? 0, info.def.cost.loyalty, d?.rules) };
    });
}

/** How far the loyalty is from paying a minus cost it can't pay yet (CR 606.4): " Needs 7 loyalty, has 6 (1 more)."; empty otherwise. */
function loyaltyShort(now: number, cost: number | undefined, rules: readonly string[] | undefined): string {
  if (cost === undefined || cost >= 0 || now >= -cost || !rules?.includes('CR 606.4')) return '';
  return ` Needs ${-cost} loyalty, has ${now} (${-cost - now} more).`;
}

/** The viewer's own permanents with loyalty abilities none of which is offered now: a click on one opens its menu with the greyed abilities. */
export function blockedWalkers(view: GameView, player: PlayerId, offered: ReadonlySet<ObjectId>): ObjectId[] {
  if (view.viewer !== player) return [];
  return view.zones.battlefield.filter((id) => !offered.has(id) && blockedLoyalty(view, player, id, []).length > 0);
}

/**
 * A line for a permanent that may activate more than one loyalty ability this turn (Oath of Teferi, The Chain Veil, CR 606.3): how many it has activated,
 * shown while another one is still offered. Null when none was activated this turn or none is offered.
 */
export function loyaltyUsedLine(view: GameView, id: ObjectId, offered: readonly LegalAction[]): string | null {
  const used = view.turnActivations?.[`${id}|loyalty`] ?? 0;
  const o = view.objects[id];
  if (used === 0 || !o) return null;
  const s = stateOfView(view);
  const loyaltyKeys = new Set(activatedAbilities(s, o).filter((info) => isLoyalty(info.def)).map((info) => info.key));
  if (!offered.some((a) => loyaltyKeys.has((a.action as { ability?: string }).ability ?? ''))) return null;
  return `${objectName(view, id)} has already activated ${used === 1 ? 'a loyalty ability' : `${used} loyalty abilities`} this turn; an effect lets it activate another.`;
}

/**
 * What an offered loyalty ability with a minus cost leaves its permanent at (CR 606.4): "leaves it at 2 loyalty", or, when the cost takes the last counters,
 * that the permanent is put into its owner's graveyard as the cost is paid (CR 704.5i). Null for any other action, and for a plus or zero cost (a counter
 * replacement effect can change what a plus cost puts, CR 614.1a).
 */
export function loyaltyAfterNote(view: GameView, action: LegalAction): string | null {
  const a = action.action as { type?: string; source?: ObjectId; ability?: string; player?: PlayerId };
  if (a.type !== 'activate' || a.source === undefined || a.ability === undefined || a.player === undefined) return null;
  const o = view.objects[a.source];
  if (!o || o.zone !== 'battlefield') return null;
  const s = stateOfView(view);
  const info = activatedAbilities(s, o).find((i) => i.key === a.ability);
  if (!info || !isLoyalty(info.def)) return null;
  const cost = loyaltyCostNow(s, a.player, o, info);
  if (cost === undefined || cost >= 0) return null;
  const after = Math.max(0, (o.counters.loyalty ?? 0) + cost);
  return after === 0
    ? `leaves it at 0 loyalty: ${objectName(view, a.source)} is put into its owner's graveyard`
    : `leaves it at ${after} loyalty`;
}
