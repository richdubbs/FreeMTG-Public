/** The prompt bar while one player controls another (CR 724.5): the controller gets the controlled player's priority prompt without that player's stops; the controlled player's screen waits for the controller. */
import { act as reactAct, fireEvent, render, screen } from '@testing-library/react';
import { legalActions, viewFor, type Action, type GameState, type LegalAction, type PlayerId } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import type { GameConnection } from '../../src/connection/GameConnection';
import { PromptBar } from '../../src/prompts/PromptBar';
import { scenario, tweak } from './harness';

/** Bob (p2) controls Alice (p1), who has priority. */
function controlled(): GameState {
  return tweak(scenario([]), (t) => {
    t.playerControl = [{ id: 'pc1', controller: 'p2', player: 'p1', during: 'turn', timestamp: 1, active: true, sourceName: 'Mindslaver' }];
    t.pending = { ...t.pending!, decidedBy: 'p2' } as never;
  });
}

function seat(s: GameState, me: PlayerId, sent: Action[]): GameConnection {
  const view = viewFor(s, me);
  const legal: readonly LegalAction[] = legalActions(s, me);
  return {
    kind: 'remote', view: () => view, legalActions: () => legal, act: async (a) => (sent.push(a), { ok: true }), subscribe: () => () => {}, canUndo: () => false,
    undo: () => false, handoff: () => null, acceptHandoff: () => {},
  };
}

describe('PromptBar under control of another player (CR 724.5)', () => {
  it('the controller passes for the controlled player; no hold-priority toggle for their stops (CR 724.5b)', async () => {
    const sent: Action[] = [];
    render(<PromptBar connection={seat(controlled(), 'p2', sent)} armDelayMs={0} />);
    expect(screen.queryByRole('button', { name: /hold/i })).toBeNull();
    await reactAct(async () => fireEvent.click(screen.getByRole('button', { name: 'Pass priority' })));
    expect(sent).toEqual([expect.objectContaining({ type: 'pass', player: 'p1' })]);
  });

  it('the controlled player waits for the controller and has nothing to click', () => {
    render(<PromptBar connection={seat(controlled(), 'p1', [])} />);
    expect(screen.getByText('Waiting for Bob, who decides for Alice.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pass priority' })).toBeNull();
  });
});
