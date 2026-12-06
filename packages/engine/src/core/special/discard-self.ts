/**
 * edh-j-400: discarding this card from your hand as an action of your own, the `discardSelf` special action (CR 116.2, 701.9a; Circling Vultures: "You may discard this card any time
 * you could cast an instant.", ruling: it is a static ability, not an activated one, so Pithing Needle and Abeyance can't stop it).
 *
 * Listed (core/legal.ts) for the player with priority, once for each card in their hand whose own static ability (`permit` `discardSelf`, functioning in the hand) lets them: "any time you
 * could cast an instant" is any time they have priority (CR 117.1a). It uses no stack and can't be responded to (CR 116.1). Performing it discards the card the way a cost that discards
 * "this card" does (cycling), so discard triggers, madness and replacement effects see an ordinary discard; the card is the one discarded, not a copy.
 *
 * The discard itself is performed by effects/handlers/discard-self-ops.ts, which installs itself here when it loads (this module can't import the cost payer: as core/special/ignore-effect.ts).
 */
import type { ObjectId, PlayerId } from '../../types/ids';
import type { GameState } from '../../types/state';
import { mayDiscardSelf } from '../../statics/hooks';
import { charsOfObject } from '../../rules/characteristics';
import { IllegalAction, type Game } from '../game';
import type { SpecialActionHandler } from '../registries';

/** What performs the action (installed by effects/handlers/discard-self-ops.ts). */
export interface DiscardSelfImpl {
  /** Could the card be discarded now (no "can't discard" effect forbids it)? */
  payable(s: GameState, player: PlayerId, card: ObjectId): boolean;
  perform(g: Game, player: PlayerId, card: ObjectId): void;
}
let impl: DiscardSelfImpl | null = null;
export function installDiscardSelf(i: DiscardSelfImpl | null): void {
  impl = i;
}

/** The cards in `player`'s hand they may discard as an action now. Pure. */
function listed(s: GameState, player: PlayerId): { object: ObjectId; label: string }[] {
  if (impl === null) return []; // fail closed
  const out: { object: ObjectId; label: string }[] = [];
  for (const id of s.zones.hand[player] ?? []) {
    const o = s.objects[id];
    if (!o || o.kind !== 'card' || !mayDiscardSelf(s, player, id) || !impl.payable(s, player, id)) continue;
    out.push({ object: id, label: `Discard ${charsOfObject(s, o).name}` });
  }
  return out;
}

export const DISCARD_SELF_HANDLERS: readonly SpecialActionHandler[] = [
  {
    kind: 'discardSelf',
    list: (g, player) => listed(g.s, player).map((x) => ({ object: x.object, label: x.label, cost: null })),
    perform: (g, action) => {
      const pick = action.object === undefined ? undefined : listed(g.s, action.player).find((x) => x.object === action.object);
      if (!pick) throw new IllegalAction("That card can't be discarded this way now.", ['CR 116.1', 'CR 701.9a']);
      impl!.perform(g, action.player, pick.object);
    },
  },
];
