/**
 * CR 603.6a: an "enters" trigger checks the permanent as it entered the battlefield, with the counters it entered with and the continuous effects that applied to it then, not as
 * it is later in the same resolution ("Create a 1/1 Insect token. Put X +1/+1 counters on it": the token entered as a 1/1). The performer of an entering (effects/perform-events.ts)
 * notes the new permanent (`noteEntered`), and it is recorded as it is when the instruction that put it there ends (`settleEntered`, triggers/instructions.ts); triggers/match.ts judges the entering event against that record (`enteredAs`). Transient, per game
 * run (like `Game.events`): never in the state. An entering that was not recorded (a move outside the proposal pipeline) is judged on the permanent as it is.
 */
import { runMap } from '../core/run-bookkeeping';
import type { Game } from '../core/game';
import { charsOfObject, type Chars } from '../rules/characteristics';
import type { ObjectId } from '../types/ids';
import type { GameObject } from '../types/state';

export interface EnteredAs {
  object: GameObject;
  chars: Chars;
}

const ENTERED = runMap<Map<ObjectId, EnteredAs>>();
const PENDING = runMap<Set<ObjectId>>();

/**
 * The permanent `id` has entered the battlefield; it is recorded as it is once the instruction that put it there is over (`settleEntered`), so the permanents that entered with it
 * in the same instruction (a lord returned together with an Elf) apply to it too (CR 603.6d).
 */
export function noteEntered(g: Game, id: ObjectId): void {
  let p = PENDING.get(g);
  if (p === undefined) PENDING.set(g, (p = new Set()));
  p.add(id);
}

/** The instruction of a resolution that put permanents onto the battlefield is over: record each of them as it is now (still on the battlefield). */
export function settleEntered(g: Game): void {
  const p = PENDING.get(g);
  if (p === undefined || p.size === 0) return;
  let m = ENTERED.get(g);
  if (m === undefined) ENTERED.set(g, (m = new Map()));
  for (const id of p) {
    const o = g.s.objects[id];
    if (o !== undefined && o.zone === 'battlefield') m.set(id, { object: { ...o, counters: { ...o.counters } }, chars: charsOfObject(g.s, o) });
  }
  p.clear();
}

/** The permanent `id` as it entered the battlefield in this game run, if that was recorded. */
export const enteredAs = (g: Game, id: ObjectId): EnteredAs | undefined => ENTERED.get(g)?.get(id);
