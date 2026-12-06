/**
 * The positions a game went through at priority with something on the stack, as the actions were applied one after another (core/apply.ts#applyAction): the
 * evidence for a proposed draw by loop (core/draw-offer.ts, CR 733.4). Each position is a hash of `loopSummary` (core/digest.ts: everything but life totals,
 * with who has priority and how many passed in a row), so two moments of a loop read the same. The history lives outside the state, by the state the
 * action returned (a state that is copied or saved starts without one: no repeat is known until the loop goes round again); it ends when a player gets
 * priority with the stack empty or the game is over, and a change of stops, a proposal and its answers carry it unchanged.
 */
import { cyrb128 } from '../rng';
import type { Action } from '../types/actions';
import type { GameState } from '../types/state';
import { loopSummary } from './digest';

const HISTORY = new WeakMap<GameState, readonly string[]>();
const KEPT = 128;

const hashOf = (s: GameState): string => cyrb128(loopSummary(s)).map((n) => (n >>> 0).toString(16)).join('');

/** `next` was made from `prev` by `action`: its history is `prev`'s, with its own position when it waits at priority with something on the stack. */
export function notePosition(prev: GameState, action: Action, next: GameState): void {
  const before = HISTORY.get(prev) ?? [];
  if (next === prev) return;
  if (next.result !== null) return;
  const carried = action.type === 'setStops' || action.type === 'proposeDraw' || (action.type === 'answer' && prev.pending?.kind === 'drawOffer');
  if (carried || (next.pending !== null && next.pending.kind !== 'priority')) {
    if (before.length > 0) HISTORY.set(next, before);
    return;
  }
  if (next.pending === null || next.zones.stack.length === 0) return;
  HISTORY.set(next, [...before.slice(-(KEPT - 1)), hashOf(next)]);
}

/** Whether the position of `s` (at priority, something on the stack) was already seen at an earlier priority of its history. */
export function positionRepeated(s: GameState): boolean {
  const h = HISTORY.get(s);
  if (h === undefined || h.length < 2 || s.pending?.kind !== 'priority' || s.zones.stack.length === 0) return false;
  const now = h[h.length - 1]!;
  if (now !== hashOf(s)) return false;
  return h.indexOf(now) < h.length - 1;
}
