/**
 * CR 608.2c, 603.2, 603.10a: where each instruction of a resolution began, as indices of the game run's events (`Game.events`), per run (never in the state). Two events of one batch
 * with such a start between them are not simultaneous: the first happened before the second (triggers/collect.ts judges a permanent that left in the middle of a resolution with it).
 * The interpreter notes each start (effects/entering-together.ts#enterInstruction).
 */
import type { Game } from '../core/game';
import { settleEntered } from './entered';
import { runMap } from '../core/run-bookkeeping';

const INSTRUCTION_STARTS = runMap<number[]>() as unknown as WeakMap<object, number[]>;

export const instructionStarts = (g: object): readonly number[] => INSTRUCTION_STARTS.get(g) ?? [];

/** Is there an instruction start in (lo, hi] (a sorted list: binary search)? */
export function startBetween(starts: readonly number[], lo: number, hi: number): boolean {
  let a = 0, b = starts.length;
  while (a < b) { const m = (a + b) >> 1; if (starts[m]! <= lo) a = m + 1; else b = m; }
  return a < starts.length && starts[a]! <= hi;
}

/** The instruction in progress ended (the next one begins, or the resolution is over): the permanents it put onto the battlefield are recorded as they entered (triggers/entered.ts). */
export function noteInstructionEnd(g: object): void {
  if ((g as { s?: unknown }).s !== undefined) settleEntered(g as Game);
}

/** An instruction of a resolution begins now, at the end of the run's events so far. `rider`: it only changes the permanents the last one put onto the battlefield. */
export function noteInstructionStart(g: object, rider = false): void {
  // a rider of the entering ("Return it to the battlefield. It's an enchantment.") is part of how the permanent entered (CR 603.6a): what entered is recorded after it
  if (!rider) noteInstructionEnd(g);
  const events = (g as { events?: readonly unknown[] }).events;
  if (events === undefined) return;
  let starts = INSTRUCTION_STARTS.get(g);
  if (starts === undefined) INSTRUCTION_STARTS.set(g, (starts = []));
  if (starts[starts.length - 1] !== events.length) starts.push(events.length);
}
