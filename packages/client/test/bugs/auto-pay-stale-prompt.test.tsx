/**
 * A cost with only one way to pay is paid at once (Lightning Bolt with one Mountain). While the paced screen still shows the older state (the spell
 * resolving, the creature it hits dying), the payment question it answered is not shown again with its buttons: it was already paid.
 */
import { act as reactAct, render, screen } from '@testing-library/react';
import { viewFor, type Action, type GameState, type GameView } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import type { GameConnection } from '../../src/connection/GameConnection';
import { PromptBar } from '../../src/prompts/PromptBar';
import { act, find, scenario } from '../prompts/harness';

/** A paced-like connection: accepts the answer, and stays `stale` (the change is being animated) while it still shows `view`. */
function pacedConnection(view: GameView) {
  let stale = false;
  const listeners = new Set<() => void>();
  const sent: Action[] = [];
  const none: never[] = [];
  const conn: GameConnection & { stale: () => boolean } = {
    kind: 'local', view: () => view, legalActions: () => none, act: async (a) => { sent.push(a); stale = true; for (const l of listeners) l(); return { ok: true }; },
    subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); }, canUndo: () => false, undo: () => false, handoff: () => null, acceptHandoff: () => {},
    stale: () => stale,
  };
  return { conn, sent };
}

function bolt(): GameState {
  const s = scenario(['Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
  let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand') });
  if (t.pending?.kind === 'chooseTargets') t = act(t, { type: 'answer', player: 'p1', decisionId: t.pending.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } } as Action);
  return t;
}

describe('an auto-paid cost while the screen catches up', () => {
  it('the payment question is not shown again with its buttons', async () => {
    const s = bolt();
    expect(s.pending).toMatchObject({ kind: 'payCost', onlyWay: true });
    const { conn, sent } = pacedConnection(viewFor(s, 'p1'));
    await reactAct(async () => { render(<PromptBar connection={conn} armDelayMs={0} />); });
    await reactAct(async () => { await Promise.resolve(); });
    expect(sent).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Auto pay' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pay by hand' })).toBeNull();
  });
});
