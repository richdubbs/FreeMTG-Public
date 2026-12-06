/**
 * The computer's pause before each action depends on what it does: a move the player may want to see coming or answer (casting a spell, activating an
 * ability, a special action, declaring attackers or blockers) keeps the full pause of the Animation speed (`computerDelayMs`); a routine step (passing
 * priority, playing a land, an answer inside a move: costs, targets, modes, "you may") gets the short one (`routineDelayMs`). The board still shows every
 * change in full, and the engine alone decides when the player may respond (CR 117.3): the pause length never skips such a moment.
 *
 * Measured with the built-in Jund deck (lands from its graveyard with Icetill Explorer, Fabled Passage, many triggers): its turns took 27-42 s in live
 * play against 7-14 s for the player's, nearly all of it a full pause before each small step. The recorded turn below holds that budget.
 */
import type { Action, Decision, GameView } from '@openmtg/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameConnection } from '../src/connection/GameConnection';
import { computerDelayMs, isRoutineAction, routineDelayMs, runComputer } from '../src/game/computer';

afterEach(() => {
  vi.useRealTimers();
});

const dec = (kind: string): Decision => ({ id: 'd1', kind, player: 'p2', prompt: '' }) as unknown as Decision;
const answer: Action = { type: 'answer', player: 'p2', decisionId: 'd1', answer: { kind: 'yesNo', yes: true } } as Action;

describe('which steps are routine', () => {
  it('passing, playing a land and answers inside a move are routine; spells, abilities, special actions, attacks and blocks are not', () => {
    expect(isRoutineAction(dec('priority'), { type: 'pass', player: 'p2' })).toBe(true);
    expect(isRoutineAction(dec('priority'), { type: 'playLand', player: 'p2', card: 'o1' })).toBe(true);
    for (const k of ['payCost', 'chooseTargets', 'chooseOption', 'chooseObjects', 'yesNo', 'order', 'mulligan']) expect(isRoutineAction(dec(k), answer)).toBe(true);
    expect(isRoutineAction(dec('priority'), null)).toBe(true);
    expect(isRoutineAction(dec('priority'), { type: 'cast', player: 'p2', card: 'o1' })).toBe(false);
    expect(isRoutineAction(dec('priority'), { type: 'activate', player: 'p2', source: 'o1', ability: 'a0' })).toBe(false);
    expect(isRoutineAction(dec('priority'), { type: 'special', player: 'p2', kind: 'turnFaceUp', object: 'o1' })).toBe(false);
    expect(isRoutineAction(dec('declareAttackers'), answer)).toBe(false);
    expect(isRoutineAction(dec('declareBlockers'), answer)).toBe(false);
  });

  it('the short pause is a quarter of the full one, at least 80 ms and never longer than the full one', () => {
    expect(routineDelayMs(computerDelayMs('normal'))).toBe(188);
    expect(routineDelayMs(computerDelayMs('slow'))).toBe(300);
    expect(routineDelayMs(computerDelayMs('fast'))).toBe(113);
    expect(routineDelayMs(computerDelayMs('off'))).toBe(80);
    expect(routineDelayMs(0)).toBe(0);
  });
});

describe('the computer waits the full pause for a move and the short one for a routine step (fake clock)', () => {
  function seat(kind: string) {
    let v = { viewer: 'p2', players: [], zones: { stack: [], battlefield: [], command: [], exile: [], hand: {}, library: {}, graveyard: {} }, objects: {}, defs: {}, lki: {}, pending: dec(kind), result: null } as unknown as GameView;
    const act = vi.fn(async () => {
      v = { ...v, pending: null } as GameView;
      return { ok: true as const };
    });
    const conn = {
      kind: 'local' as const, view: () => v, legalActions: () => [], act, subscribe: () => () => {}, canUndo: () => false, undo: () => false,
      handoff: () => null, acceptHandoff: () => {},
    } satisfies GameConnection;
    return { conn, act };
  }

  it.each([
    ['casting a spell', 'priority', { type: 'cast', player: 'p2', card: 'o1' } as Action, 750],
    ['declaring attackers', 'declareAttackers', { ...answer, answer: { kind: 'declareAttackers', attacks: [] } } as Action, 750],
    ['passing priority', 'priority', { type: 'pass', player: 'p2' } as Action, 188],
    ['playing a land', 'priority', { type: 'playLand', player: 'p2', card: 'o1' } as Action, 188],
    ['paying a cost', 'payCost', { ...answer, answer: { kind: 'payCost', auto: true } } as Action, 188],
  ])('%s at normal speed (decision %s)', async (_what, kind, action, wait) => {
    vi.useFakeTimers();
    const { conn, act } = seat(kind);
    const stop = runComputer(conn, { delayMs: computerDelayMs('normal'), seed: 's', choose: () => action });
    await vi.advanceTimersByTimeAsync(wait - 1);
    expect(act).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(act).toHaveBeenCalledWith(action);
    stop();
  });
});

describe('a long Jund turn (built-in deck "Jund Descent & Reef Ruin", recorded headless at turn 14)', () => {
  // Each of the computer's actions in that turn: shock land, its 2 life asked, the attack, passes on its own triggers and steps, a spell paid for.
  const turn: [string, Action['type'], string?][] = [
    ['priority', 'playLand'], ['yesNo', 'answer'], ['priority', 'pass'], ['declareAttackers', 'answer'], ['priority', 'pass'], ['yesNo', 'answer'],
    ['chooseObjects', 'answer'], ['priority', 'pass'], ['priority', 'pass'], ['priority', 'pass'], ['priority', 'pass'], ['priority', 'cast'],
    ['payCost', 'answer'], ['priority', 'pass'], ['priority', 'pass'],
  ];
  const pauseOf = ([kind, type]: (typeof turn)[number], full: number) =>
    isRoutineAction(dec(kind), { type, player: 'p2' } as unknown as Action) ? routineDelayMs(full) : full;

  it('its pauses add up to under half of what they were (11.25 s at normal speed), and its attack and its spell keep the full pause', () => {
    const full = computerDelayMs('normal');
    const before = turn.length * full;
    const after = turn.reduce((s, a) => s + pauseOf(a, full), 0);
    expect(before).toBe(11250);
    expect(after).toBeLessThanOrEqual(5000);
    expect(turn.filter((a) => pauseOf(a, full) === full).map(([k, t]) => `${k}:${t}`)).toEqual(['declareAttackers:answer', 'priority:cast']);
  });
});
