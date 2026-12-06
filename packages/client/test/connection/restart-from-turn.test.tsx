/**
 * "Start again from the start of turn N" (connection/WorkerConnection.ts `restartPoint` / `restart`, game/RestartOffer.tsx): a game against the computer
 * whose game worker failed or stopped answering is rebuilt in a new worker from its own saved moves up to the start of its current turn.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { chooseAction } from '@openmtg/ai';
import type { Action, GameConfig } from '@openmtg/engine';
import { describe, expect, it, vi } from 'vitest';
import type { GameConnection } from '../../src/connection/GameConnection';
import { registerRestart, restartOfferFor } from '../../src/connection/restartGame';
import { WorkerConnection, stoppedGameText, turnStartOf } from '../../src/connection/WorkerConnection';
import { RestartOffer, restartLabelOf, restartNoteOf } from '../../src/game/RestartOffer';
import { sealConnection } from '../../src/game/sealed';
import type { RecordedStep } from '../../src/replays/recordSource';
import { hotSeatConfig } from '../game-fixtures';
import { smallConfig } from '../helpers';
import { InThreadWorker, deliver } from './in-thread-worker';

/** The human's simple script: a land and whatever it can cast in its main phases; the AI answers the rest. */
function human(conn: GameConnection): Action {
  const v = conn.view();
  const d = v.pending!;
  if (d.kind === 'priority') {
    const legal = conn.legalActions();
    const main = v.turn.activePlayer === 'p1' && (v.turn.step === 'main1' || v.turn.step === 'main2') && v.zones.stack.length === 0;
    const play = main ? (legal.find((l) => l.kind === 'playLand') ?? legal.find((l) => l.kind === 'cast')) : undefined;
    return play ? play.action : { type: 'pass', player: 'p1' };
  }
  return chooseAction(v, d, `human:${d.id}`);
}

const step = (index: number, turn: number | null): RecordedStep => ({ action: { type: 'pass', player: 'p1' }, index, checkpoint: turn === null ? null : { action: index, turn, digest: 'd' }, over: false });

describe('the start of the current turn', () => {
  it('is after the action that began the last turn; turn 1 starts with no moves', () => {
    expect(turnStartOf([])).toEqual({ turn: 1, keep: 0, lost: 0 });
    expect(turnStartOf([step(0, null), step(1, 1), step(2, null)])).toEqual({ turn: 1, keep: 0, lost: 3 });
    // index 3 began turn 2, index 19 is an every-20th checkpoint of the same turn, index 30 began turn 3
    const steps = [0, 1, 2].map((i) => step(i, null)).concat([step(3, 2)], [...Array(15).keys()].map((i) => step(4 + i, null)), [step(19, 2)], [...Array(10).keys()].map((i) => step(20 + i, null)), [step(30, 3), step(31, null), step(32, null)]);
    expect(turnStartOf(steps)).toEqual({ turn: 3, keep: 31, lost: 2 });
  });
});

describe('a broken game against the computer starts again from the start of its turn', () => {
  it('only once the worker failed; the new game is the same game at that turn start, recorded through its hook', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const workers: InThreadWorker[] = [];
    const make = () => {
      const w = new InThreadWorker();
      workers.push(w);
      return w;
    };
    const config: GameConfig = hotSeatConfig('restart-turn', 20);
    const conn = WorkerConnection.computer(config, 'p1', 'p2', { delayMs: 0, seed: 'r' }, { worker: make });
    await deliver();
    expect(await conn.ready).toBe(true);
    const off = conn.subscribe(() => {});
    for (let i = 0; i < 3000 && !(conn.view().turn.number >= 3 && turnStartOf(conn.recordSource().steps(0)).lost >= 2); i++) {
      const d = conn.view().pending;
      if (d && d.player === 'p1') expect((await conn.act(human(conn))).ok).toBe(true);
      else await deliver(2);
    }
    const turn = conn.view().turn.number;
    expect(turn).toBeGreaterThanOrEqual(3);
    expect(conn.restartPoint()).toBeNull(); // the game plays on normally
    expect(restartOfferFor(sealConnection(conn))!.point()).toBeNull();
    const all = (await conn.save()).actions;

    workers[0]!.crash('out of memory');
    expect(conn.status()).toBe(stoppedGameText('The game stopped: out of memory.', true));
    expect(conn.status()).toMatch(/start it again from the start of this turn with the button below, or leave the game with Leave/);
    const point = conn.restartPoint()!;
    expect(point.turn).toBe(turn);
    expect(point.keep + point.lost).toBe(all.length);
    expect(point.lost).toBeGreaterThan(0);
    expect(restartOfferFor(sealConnection(conn))!.point()).toEqual(point);

    const told: WorkerConnection[] = [];
    conn.whenRestarted((n) => told.push(n));
    const next = conn.restart();
    expect(told).toEqual([next]);
    off();
    await deliver();
    expect(await next.ready).toBe(true);
    expect(workers).toHaveLength(2);
    const restored = workers[1]!.toWorker[0]!;
    expect(restored.t).toBe('restore');
    if (restored.t !== 'restore' || restored.game.kind !== 'computer') throw new Error('not restored');
    expect(restored.saved.actions).toEqual(all.slice(0, point.keep));
    expect(restored.game.seed).toBe('r:again'); // the computer may choose differently this time
    expect(next.view().turn.number).toBe(turn);
    expect(next.view().result).toBeNull();
    expect(next.status()).toBeNull();
    expect(next.recordSource().actions()).toEqual(all.slice(0, point.keep)); // the new game's replay starts with the kept moves
    expect(conn.restartPoint()).toBeNull(); // the old game is closed
    next.close();
    errors.mockRestore();
  }, 120_000);

  it('a hot-seat game never offers it', async () => {
    const w = new InThreadWorker();
    const conn = WorkerConnection.hotSeat(smallConfig('restart-hot'), { worker: () => w });
    await deliver();
    expect(restartOfferFor(conn)).toBeNull();
    expect(restartOfferFor(sealConnection(conn))).toBeNull();
    conn.close();
  });
});

describe('the Start again button', () => {
  it('names the turn and says in words what is lost; a click starts the new game', async () => {
    expect(restartLabelOf(7)).toBe('Start again from the start of turn 7');
    expect(restartNoteOf(7, 4)).toBe('The last 4 moves will be lost: the game is rebuilt from its saved moves up to the start of turn 7, and the computer may play differently this time.');
    expect(restartNoteOf(2, 1)).toMatch(/^The last move will be lost/);
    expect(restartNoteOf(2, 0)).toMatch(/^No moves will be lost/);

    const conn = {} as GameConnection;
    const next = {} as GameConnection;
    const restart = vi.fn(() => ({ connection: next, ready: Promise.resolve(true) }));
    registerRestart([conn], { point: () => ({ turn: 7, keep: 120, lost: 4 }), restart });
    const onRestarted = vi.fn();
    render(<RestartOffer connection={conn} onRestarted={onRestarted} />);
    expect(screen.getByText(restartNoteOf(7, 4))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start again from the start of turn 7' }));
    expect(screen.getByText('Starting the game again…')).toBeTruthy();
    await deliver();
    expect(restart).toHaveBeenCalledTimes(1);
    expect(onRestarted).toHaveBeenCalledWith(next);
  });

  it('shows nothing for a game that cannot start again', () => {
    const { container } = render(<RestartOffer connection={{} as GameConnection} onRestarted={() => {}} />);
    expect(container.innerHTML).toBe('');
  });
});
