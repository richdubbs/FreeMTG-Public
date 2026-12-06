/**
 * The game worker stops answering (stuck in one long computation: the computer's search or the engine on one action), or fails: the screen says what
 * happened and the way out instead of a board that just stops moving.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkerConnection, slowGameText, stoppedGameText } from '../../src/connection/WorkerConnection';
import type { ToWorker } from '../../src/connection/gameWorkerProtocol';
import { engineErrorText } from '@openmtg/play/LocalConnection';
import { smallConfig } from '../helpers';
import { InThreadWorker } from './in-thread-worker';

afterEach(() => {
  vi.useRealTimers();
});

/** An in-thread worker that can freeze: while frozen it takes no message (as a thread busy in one long computation), then takes them all in order. */
class FreezableWorker extends InThreadWorker {
  frozen = false;
  private held: ToWorker[] = [];
  override postMessage(message: ToWorker): void {
    if (this.frozen) this.held.push(message);
    else super.postMessage(message);
  }
  thaw(): void {
    this.frozen = false;
    for (const m of this.held.splice(0)) super.postMessage(m);
  }
}

describe('a game worker that stops answering', () => {
  it('the screen says the computer is taking a long time, with the way out; it clears when the worker answers again', async () => {
    vi.useFakeTimers();
    const worker = new FreezableWorker({ microtasks: true });
    const config = smallConfig('w-stuck', { startingPlayer: 'p2' });
    const conn = WorkerConnection.computer(config, 'p1', 'p2', { delayMs: 500, seed: 's' }, { worker: () => worker });
    await vi.advanceTimersByTimeAsync(0);
    expect(await conn.ready).toBe(true);
    const listener = vi.fn();
    const off = conn.subscribe(listener);
    // Answering: the checks come back, nothing is said.
    await vi.advanceTimersByTimeAsync(30_000);
    expect(worker.toWorker.filter((m) => m.t === 'ping').length).toBeGreaterThan(2);
    const before = conn.status();
    expect(before ?? '').not.toMatch(/long time/);

    worker.frozen = true;
    await vi.advanceTimersByTimeAsync(14_000);
    expect(conn.status() ?? '').not.toMatch(/long time/); // not yet
    listener.mockClear();
    await vi.advanceTimersByTimeAsync(7_000);
    expect(listener).toHaveBeenCalled();
    const pendingPlayer = conn.view().pending?.player;
    const text = conn.status()!;
    expect(text).toBe(slowGameText(pendingPlayer === 'p2' ? conn.view().players.find((p) => p.id === 'p2')!.name : null, 15));
    expect(text).toMatch(/taking a long time .*keep waiting, or leave the game with Leave.*kept on the Replays screen/);

    worker.thaw();
    await vi.advanceTimersByTimeAsync(0);
    expect(conn.status()).toBe(before);
    off();
    // Nobody watches: no more checks.
    const pings = worker.toWorker.filter((m) => m.t === 'ping').length;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(worker.toWorker.filter((m) => m.t === 'ping').length).toBe(pings);
    conn.close();
  });

  it('names the computer when its decision is due', () => {
    expect(slowGameText('Computer', 15)).toMatch(/^Computer is taking a long time to decide: nothing has moved for 15 seconds\./);
    expect(slowGameText(null, 15)).toMatch(/^The game is taking a long time to answer/);
  });

  it('a worker that fails: the screen says the game cannot go on and how to leave', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const worker = new InThreadWorker();
    const conn = WorkerConnection.hotSeat(smallConfig('w-crash'), { worker: () => worker });
    await new Promise((r) => setTimeout(r, 20));
    expect(await conn.ready).toBe(true);
    worker.crash('out of memory');
    expect(conn.status()).toBe(stoppedGameText('The game stopped: out of memory.'));
    expect(conn.status()).toMatch(/cannot go on\. Leave the game with Leave at the top/);
    errors.mockRestore();
  });

  it("the engine failing on the player's own action: nothing changed, and what to do", () => {
    expect(engineErrorText(new Error('boom.'))).toBe(
      'Engine error: the rules engine failed on this action, so nothing changed (boom). Try another play, or report it with Menu > Report a bug.',
    );
  });
});
