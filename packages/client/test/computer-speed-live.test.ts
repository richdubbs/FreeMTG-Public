/**
 * The computer's pause follows the Animation speed setting during the game: the game screen tells the game (by its connection, sealed or not) the
 * setting as it is now, and the computers' next pause is that speed's (`computerDelayMs`: Off 250, Fast 450, Normal 750, Slow 1200 ms), on the page and
 * in the game worker.
 */
import { chooseAction } from '@openmtg/ai';
import type { Decision, GameConfig, GameView } from '@openmtg/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalConnection } from '../src/connection/LocalConnection';
import { WorkerConnection } from '../src/connection/WorkerConnection';
import { closeGame } from '../src/connection/closeGame';
import { ComputerGame, runComputer, type Chooser } from '../src/game/computer';
import { setComputerSpeed } from '../src/game/computerPacer';
import { sealConnection } from '../src/game/sealed';
import { hotSeatConfig } from './game-fixtures';
import { InThreadWorker } from './connection/in-thread-worker';

afterEach(() => {
  vi.useRealTimers();
});

function config(seed: string): GameConfig {
  const c = hotSeatConfig(seed, 8);
  return { ...c, options: { ...c.options, startingPlayer: 'p2' } };
}

function counting(seen: { views: number }): Chooser {
  return (view: GameView, d: Decision, seed: string) => {
    seen.views++;
    return chooseAction(view, d, seed);
  };
}

describe('the computer pause follows the speed setting live', () => {
  it('runComputer reads a delay function before each pause', async () => {
    vi.useFakeTimers();
    const conn = new LocalConnection(config('speed-fn'), { seats: ['p1'] });
    const seen = { views: 0 };
    let delay = 500;
    const stop = runComputer(conn.seat('p2'), { delayMs: () => delay, seed: 't', choose: counting(seen) });
    delay = 1200; // read when the pause starts: this one is already under way
    await vi.advanceTimersByTimeAsync(500);
    expect(seen.views).toBe(1);
    stop();
  });

  it('a game on the page: the setting changed by the screen sets the next pause', async () => {
    vi.useFakeTimers();
    const seen = { views: 0 };
    const game = new ComputerGame(config('speed-page'), 'p1', 'p2', { delayMs: 450, seed: 's', choose: counting(seen) });
    setComputerSpeed(sealConnection(game), 'slow');
    const off = game.subscribe(() => {});
    await vi.advanceTimersByTimeAsync(299);
    expect(seen.views).toBe(0); // its mulligan answer is a routine step: a quarter of Slow's 1200 ms, not of the 450 ms it started with
    await vi.advanceTimersByTimeAsync(1);
    expect(seen.views).toBe(1);
    off();
    expect(() => setComputerSpeed({}, 'fast')).not.toThrow(); // not a game against the computer: nothing to do
  });

  it('a game in the worker: the setting is posted to it and sets the next pause there', async () => {
    vi.useFakeTimers();
    const seen = { views: 0 };
    const worker = new InThreadWorker({ choose: counting(seen), microtasks: true });
    const conn = WorkerConnection.computer(config('speed-worker'), 'p1', 'p2', { delayMs: 450, seed: 's' }, { worker: () => worker });
    await vi.advanceTimersByTimeAsync(0);
    expect(await conn.ready).toBe(true);
    setComputerSpeed(sealConnection(conn), 'off');
    await vi.advanceTimersByTimeAsync(0);
    expect(worker.toWorker).toContainEqual({ t: 'speed', speed: 'off' });
    const off = conn.subscribe(() => {});
    await vi.advanceTimersByTimeAsync(79);
    expect(seen.views).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(seen.views).toBe(1); // 80 ms: the short pause of a routine step at Off (250 ms), not at 450 (113 ms)
    off();
    closeGame(conn);
  });
});
