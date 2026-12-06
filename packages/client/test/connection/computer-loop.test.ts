/**
 * The computer notices a loop of its own moves (play/src/computer.ts LoopWatch): when one turn comes back to the same position at its decisions
 * COMPUTER_LOOP_REPEATS times, it passes priority instead of repeating the move for ever, and says so.
 */
import type { Action, Decision, GameView } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { COMPUTER_LOOP_REPEATS, LoopWatch, loopStoppedText, runComputer } from '@openmtg/play/computer';
import type { ActResult, GameConnection } from '../../src/connection/GameConnection';

async function settle(rounds = 400) {
  for (let i = 0; i < rounds; i++) await new Promise((r) => setTimeout(r, 0));
}

/** A seat whose every "activate" comes back to the same position with a new priority decision (Basalt Monolith's loop); a pass ends the turn. */
function loopingSeat() {
  let n = 0;
  let turn = 1;
  const listeners = new Set<() => void>();
  const acted: Action[] = [];
  const view = (): GameView =>
    ({
      viewer: 'p2',
      result: null,
      turn: { number: turn, activePlayer: 'p2', step: 'main1' },
      players: [{ id: 'p1', name: 'Ann' }, { id: 'p2', name: 'Computer' }],
      zones: { stack: [] },
      pending: turn === 1 ? ({ id: `d${n}`, kind: 'priority', player: 'p2' } as Decision) : null,
    }) as unknown as GameView;
  const seat = {
    kind: 'local',
    view,
    legalActions: () => [],
    act: async (a: Action): Promise<ActResult> => {
      acted.push(a);
      if (a.type === 'pass') turn = 2;
      else n++;
      for (const l of [...listeners]) l();
      return { ok: true } as ActResult;
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    canUndo: () => false,
    undo: () => false,
    handoff: () => null,
    acceptHandoff: () => {},
  } as unknown as GameConnection;
  return { seat, acted };
}

const loopMove: Action = { type: 'activate', player: 'p2', source: 'o1', ability: 'p:0:2' } as Action;

describe('the computer stops a loop of its own moves', () => {
  it('passes after the same position came back COMPUTER_LOOP_REPEATS times in one turn, and says so', async () => {
    const { seat, acted } = loopingSeat();
    const said: string[] = [];
    const stop = runComputer(seat, { delayMs: 0, seed: 's', choose: () => loopMove, position: () => 'same', onLoop: (m) => said.push(m) });
    await settle();
    stop();
    expect(acted.filter((a) => a.type === 'activate')).toHaveLength(COMPUTER_LOOP_REPEATS - 1);
    expect(acted.at(-1)).toEqual({ type: 'pass', player: 'p2' });
    expect(said).toEqual([loopStoppedText('Computer', COMPUTER_LOOP_REPEATS)]);
    expect(said[0]).toBe('Computer kept making the same moves: the game came back to the same position 20 times this turn, so it stopped and passed instead. The game goes on.');
  });

  it('never stops a turn whose positions keep changing, nor without a position to watch', async () => {
    for (const position of [undefined, (() => { let i = 0; return () => `p${i++}`; })()]) {
      const { seat, acted } = loopingSeat();
      let moves = 0;
      const stop = runComputer(seat, { delayMs: 0, seed: 's', choose: () => (++moves > 60 ? { type: 'pass', player: 'p2' } : loopMove), ...(position ? { position } : {}) });
      await settle(600);
      stop();
      expect(acted.filter((a) => a.type === 'activate')).toHaveLength(60);
    }
  });

  it('LoopWatch counts each decision once and starts again each turn', () => {
    const w = new LoopWatch(3);
    expect(w.note(1, 'a', 'x')).toBe(false);
    expect(w.note(1, 'a', 'x')).toBe(false); // the same decision again (a refused answer tried again) is not a new visit
    expect(w.note(1, 'b', 'x')).toBe(false);
    expect(w.note(1, 'c', 'x')).toBe(true);
    expect(w.note(2, 'd', 'x')).toBe(false);
  });
});
