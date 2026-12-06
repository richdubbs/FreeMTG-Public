/**
 * Whether `player` can sacrifice the permanent `id` as their own (a by-hand step's `sacrifice` adjustment the computer makes, CR 701.21a): on the battlefield,
 * phased in (CR 702.26b), controlled by them, and not stopped by a "can't be sacrificed" or "can't sacrifice" effect (CR 101.2). The reason it can't, or null.
 */
import type { ObjectId, PlayerId } from '../types/ids';
import type { GameState } from '../types/state';
import { costUseDenial } from '../rules/cant';

export function manualSacrificeDenial(s: GameState, player: PlayerId, id: ObjectId): string | null {
  const o = s.objects[id];
  if (!o || o.zone !== 'battlefield') return 'Only a permanent on the battlefield can be sacrificed.';
  if (o.phasedOut) return 'A phased-out permanent is treated as though it does not exist: it can\'t be sacrificed.';
  if (o.controller !== player) return 'A player can sacrifice only a permanent they control.';
  return costUseDenial(s, player, id, 'sacrifice')?.message ?? null;
}
