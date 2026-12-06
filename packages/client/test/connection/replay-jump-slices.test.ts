/**
 * Replays design 8, "States": a jump past what the background indexing has reached does not index the whole game on the spot (on the local server that
 * stops every other request for as long as it runs); it is made by the background slices once they reach it, and a move the viewer makes meanwhile
 * replaces it.
 */
import { describe, expect, it } from 'vitest';
import { createReplayConnection } from '../../src/connection/ReplayConnection';
import { aiGame, instantChecker as instant, ManualTimers, replayFileOf, TEST_BUILD } from './replay-files';

const g = aiGame('replay-jump-slices', 0, 1, 3000);

async function open() {
  const timers = new ManualTimers();
  const conn = createReplayConnection(replayFileOf(g), { engineBuild: TEST_BUILD, timers, checker: instant, sliceMs: 5 });
  await Promise.resolve();
  await Promise.resolve();
  return { timers, conn, c: conn.controller };
}

/** Fire background slices until `done` (or nothing is left); the longest slice in ms. */
function runUntil(timers: ManualTimers, done: () => boolean): number {
  let longest = 0;
  while (!done()) {
    const t0 = performance.now();
    if (!timers.fireNext()) break;
    longest = Math.max(longest, performance.now() - t0);
  }
  return longest;
}

describe('a far replay jump is made by the background slices', { timeout: 300_000 }, () => {
  it('a jump to the end returns at once and is made once the indexing reaches it', async () => {
    const { timers, c } = await open();
    const last = c.state().last;
    expect(last).toBeGreaterThan(150);
    const t0 = performance.now();
    expect(c.seek(last)).toBe(true);
    const took = performance.now() - t0;
    // Not made on the spot: the position on screen stays, the background goes on.
    expect(c.state().position).toBe(0);
    expect(timers.pending).toBeGreaterThan(0);
    expect(took).toBeLessThan(1000);
    runUntil(timers, () => c.state().position === last);
    expect(c.state().position).toBe(last);
    expect(c.state().jumps).toBe(1);
    // Once indexed, jumps are made at once.
    expect(c.seek(Math.floor(last / 2))).toBe(true);
    expect(c.state().position).toBe(Math.floor(last / 2));
  });

  it('a jump to a turn not indexed yet is made later; a step meanwhile replaces it', async () => {
    const { timers, c, conn } = await open();
    const turns = conn.view().turn.number;
    expect(turns).toBe(0);
    expect(c.seekTurn(12)).toBe(true);
    expect(c.state().position).toBe(0);
    runUntil(timers, () => c.state().position !== 0);
    expect(c.state().turn).toBe(12);
    const at = c.state().position;

    // Two "next turn" presses before the indexing reaches them go two turns on.
    const third = await open();
    expect(third.c.seekTurn(12)).toBe(true);
    expect(third.c.nextTurn()).toBe(true);
    expect(third.c.nextTurn()).toBe(true);
    runUntil(third.timers, () => third.c.state().position !== 0);
    expect(third.c.state().turn).toBe(14);

    const second = await open();
    expect(second.c.seek(second.c.state().last)).toBe(true);
    expect(second.c.step(1)).toBe(true); // the viewer moved on: the jump is dropped
    expect(second.c.state().position).toBe(1);
    second.timers.runAll();
    expect(second.c.state().position).toBe(1);
    expect(at).toBeGreaterThan(0);
  });

  it('next turn from the start is made at once when the turn is indexed, and the end of an unknown turn is refused', async () => {
    const { timers, c } = await open();
    timers.runAll();
    await c.ready();
    expect(c.nextTurn()).toBe(true);
    expect(c.state().turn).toBe(1);
    expect(c.seekTurn(100_000)).toBe(false);
  });
});
