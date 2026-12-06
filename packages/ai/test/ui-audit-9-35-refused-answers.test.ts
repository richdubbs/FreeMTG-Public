/**
 * Refused answers (CR 608.2d): a computer answer the engine refuses is never sent again unchanged; the computer falls back to a legal answer and the
 * game moves on (play/src/computer.ts#runComputer, RefusedAnswers). The question: Slaughter the Strong's "creatures with total power 4 or less" (CR 608.2d).
 */
import { describe, expect, it, vi } from 'vitest';
import { applyAction, viewFor, type Action, type Decision, type GameState, type GameView } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { card } from '../../engine/test/cloud/cmd3/helpers';
import { chooseAction } from '../src/index';
import { RefusedAnswers, fallbacks, runComputer } from '../../play/src/computer';
import type { ActResult, GameConnection } from '../../play/src/GameConnection';

const SLAUGHTER = card('Slaughter the Strong', 'Sorcery', 'Each player chooses any number of creatures they control with total power 4 or less, then sacrifices all other creatures they control.', undefined, '{1}{W}{W}');
const GIANT = card('Test Giant', 'Creature — Giant', '', ['6', '6']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS = [SLAUGHTER, GIANT, BEAR];

/** p1 casts Slaughter the Strong and keeps its Bear; p2 (the computer) is asked which of 2 Giants and 3 Bears to keep. */
function slaughterChoice(): GameState {
  let s = scenario(['Plains'], { defs: DEFS, p1: { hand: ['Slaughter the Strong'], battlefield: ['Plains', 'Plains', 'Plains', 'Test Bear'] }, p2: { battlefield: ['Test Giant', 'Test Giant', 'Test Bear', 'Test Bear', 'Test Bear'] } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Slaughter the Strong', 'hand', 'p1') });
  while (s.pending?.kind === 'payCost') s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } });
  s = act(s, { type: 'pass', player: 'p1' });
  s = act(s, { type: 'pass', player: 'p2' });
  s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'chooseObjects', ids: [find(s, 'Test Bear', 'battlefield', 'p1')] } });
  expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p2' });
  return s;
}

/** A computer seat over a plain game state (no session): actions go through applyAction; `reask` re-asks a refused question under a new id. */
function seatOver(start: GameState, reask = false): { seat: GameConnection; sent: Action[]; state: () => GameState } {
  let s = start;
  const listeners = new Set<() => void>();
  const sent: Action[] = [];
  const view = (): GameView => {
    const v = viewFor(s, 'p2');
    return v;
  };
  const seat = {
    kind: 'local',
    view,
    act: async (a: Action): Promise<ActResult> => {
      sent.push(a);
      const r = applyAction(s, a);
      if (r.error) {
        if (reask && s.pending) s = { ...s, pending: { ...s.pending, id: `${s.pending.id}x` } as Decision };
        for (const l of listeners) l();
        return { ok: false, error: r.error };
      }
      s = r.state;
      for (const l of listeners) l();
      return { ok: true };
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  } as unknown as GameConnection;
  return { seat, sent, state: () => s };
}

const KEEP_ALL = (view: GameView, d: Decision): Action =>
  d.kind === 'chooseObjects' ? { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'chooseObjects', ids: [...d.options] } } : chooseAction(view, d, 'x');

describe('a refused computer answer is never sent again unchanged', () => {
  it('the fallback under a total limit keeps it: at least one creature, the smallest first', () => {
    const d = { id: 'd9', player: 'p2', prompt: 'Keep one.', kind: 'chooseObjects', options: ['a', 'b'], min: 1, max: 2, limit: { stat: 'power', op: '<=', value: 4, values: { a: 6, b: 2 } } } as Decision;
    expect(fallbacks(d)[0]).toEqual({ type: 'answer', player: 'p2', decisionId: 'd9', answer: { kind: 'chooseObjects', ids: ['b'] } });
  });

  it('an AI that keeps everything: the refusal is followed by a legal answer, and the game moves on', async () => {
    vi.useFakeTimers();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
    const { seat, sent, state } = seatOver(slaughterChoice());
    const stuck: (string | null)[] = [];
    const stop = runComputer(seat, { delayMs: 10, seed: 't', choose: KEEP_ALL, onStuck: (m) => stuck.push(m) });
    await vi.advanceTimersByTimeAsync(200);
    stop();
    vi.useRealTimers();
    expect(stuck).toEqual([]);
    expect(state().zones.stack).toEqual([]); // Slaughter the Strong resolved
    expect(sent.filter((a) => a.type === 'answer' && a.answer.kind === 'chooseObjects' && a.answer.ids.length === 5)).toHaveLength(1);
    errors.mockRestore();
    debug.mockRestore();
  });

  it('the same question asked again under a new id: the refused answer is not sent a second time; a fallback goes instead', async () => {
    vi.useFakeTimers();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
    const { seat, sent, state } = seatOver(slaughterChoice(), true);
    const stop = runComputer(seat, { delayMs: 10, seed: 't', choose: KEEP_ALL });
    await vi.advanceTimersByTimeAsync(500);
    stop();
    vi.useRealTimers();
    expect(sent.filter((a) => a.type === 'answer' && a.answer.kind === 'chooseObjects' && a.answer.ids.length === 5)).toHaveLength(1);
    expect(state().zones.stack).toEqual([]);
    expect(debug).toHaveBeenCalledWith(expect.stringMatching(/refused before/), 'chooseObjects', expect.anything());
    errors.mockRestore();
    debug.mockRestore();
  });

  it('refusals are remembered by question, for one turn; priority is never remembered', () => {
    const r = new RefusedAnswers().at(1);
    const d = { id: 'd1', player: 'p2', prompt: 'Keep?', kind: 'yesNo' } as Decision;
    const no: Action = { type: 'answer', player: 'p2', decisionId: 'd1', answer: { kind: 'yesNo', yes: false } };
    r.add(d, no);
    expect(r.has({ ...d, id: 'd7' } as Decision, { ...no, decisionId: 'd7' } as Action)).toBe(true);
    expect(r.has({ ...d, prompt: 'Other?' } as Decision, no)).toBe(false);
    expect(r.at(2).has(d, no)).toBe(false);
    const p = { id: 'd2', player: 'p2', prompt: 'Main phase.', kind: 'priority' } as Decision;
    r.add(p, { type: 'pass', player: 'p2' });
    expect(r.has(p, { type: 'pass', player: 'p2' })).toBe(false);
  });
});
