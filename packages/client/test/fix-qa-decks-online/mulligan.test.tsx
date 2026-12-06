/** Hot-seat: the opening-hand question goes away once answered, while the screen still shows the older state (a paced animation). */
import { act as reactAct, fireEvent, render, screen } from '@testing-library/react';
import type { Action, GameView } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import type { GameConnection } from '../../src/connection/GameConnection';
import { LocalConnection } from '../../src/connection/LocalConnection';
import { PromptBar } from '../../src/prompts/PromptBar';
import { smallConfig } from '../helpers';

/** The view of the first player's opening-hand question (CR 103.5). */
async function mulliganView(): Promise<GameView> {
  const conn = new LocalConnection(smallConfig('qa20-4'));
  for (let i = 0; i < 10; i++) {
    if (conn.handoff()) conn.acceptHandoff();
    const d = conn.view().pending!;
    if (d.kind === 'mulligan') return conn.view();
    if (d.kind !== 'playFirst') throw new Error(d.kind);
    await conn.act({ type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'playFirst', player: d.player } });
  }
  throw new Error('no mulligan question');
}

/** A paced-like connection: accepts the answer, and stays `stale` (the change is being animated) until `settle`. */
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

describe('the opening hand once kept (CR 103.5)', () => {
  it('its question and buttons go away while the screen still shows the older state', async () => {
    const v = await mulliganView();
    const { conn, sent } = pacedConnection(v);
    render(<PromptBar connection={conn} armDelayMs={0} />);
    await reactAct(async () => { fireEvent.click(screen.getByRole('button', { name: /^Keep/ })); });
    expect(sent).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /^Keep/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Mulligan/ })).toBeNull();
    expect(screen.getByText('Waiting for the game to go on…')).toBeTruthy();
  });
});
