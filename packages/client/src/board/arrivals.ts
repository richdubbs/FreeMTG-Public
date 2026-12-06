/**
 * Which permanents are new on the table for the player at this screen: each one that arrived (cast, made, returned, flashed in, put onto the battlefield)
 * since that player's last choice, so a card that comes in quietly (animations off, a crowded row, a pile of the same land) is still seen. A permanent that
 * leaves and comes back is a new object (CR 400.7), so it is new again; one that only changes control or phases in is not.
 *
 * The mark ends at the player's next choice of any kind (a pass, a cast, a block ...), or at the latest once the turn after the one it arrived in is over.
 * Each player has their own marks (hot-seat: each player's choices end only their marks). Everything on the table when the board first opens is not new.
 * The game's own auto-passes (the player's stops) are not choices: the computer's cards stay marked until the player first acts.
 */
import { decidingPlayer, type GameView, type ObjectId, type PlayerId } from '@openmtg/engine';

const NONE: ReadonlySet<ObjectId> = new Set();

export class ArrivalTracker {
  /** The battlefield when the board first opened (nothing on it is new). */
  private start: ReadonlySet<ObjectId> | null = null;
  /** The turn each permanent was first seen in. */
  private seenIn = new Map<ObjectId, number>();
  /** For each player, the battlefield as it was at their last choice. */
  private atChoice = new Map<PlayerId, ReadonlySet<ObjectId>>();
  private prev: GameView | null = null;
  private prevIds: ReadonlySet<ObjectId> = NONE;

  /** Feed each new view; returns the permanents new for `me` (none for nobody). */
  update(view: GameView, me: PlayerId | null): ReadonlySet<ObjectId> {
    if (view !== this.prev) {
      const ids = new Set<ObjectId>();
      for (const o of Object.values(view.objects)) if (o.zone === 'battlefield') ids.add(o.id);
      if (this.start === null) this.start = ids;
      for (const id of ids) if (!this.seenIn.has(id)) this.seenIn.set(id, view.turn.number);
      // A new view after one that waited on a player: that player made a choice, and everything on the table when they made it is no longer new to them.
      const pending = this.prev?.pending;
      if (pending) this.atChoice.set(decidingPlayer(pending), this.prevIds);
      for (const id of this.seenIn.keys()) if (!ids.has(id)) this.seenIn.delete(id);
      this.prev = view;
      this.prevIds = ids;
    }
    if (me === null) return NONE;
    const before = this.atChoice.get(me) ?? this.start!;
    const out = new Set<ObjectId>();
    for (const id of this.prevIds) if (!before.has(id) && view.turn.number < this.seenIn.get(id)! + 2) out.add(id);
    return out.size === 0 ? NONE : out;
  }
}
