/** The prompt bar while another player decides: it names what they are doing when the view's stand-in says so (engine waitingActivity), else only who. */
import { render, screen } from '@testing-library/react';
import { viewFor, type GameView } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import type { GameConnection } from '../../src/connection/GameConnection';
import { PromptBar } from '../../src/prompts/PromptBar';
import { pass, scenario } from './harness';

function remote(view: GameView): GameConnection {
  const none: never[] = [];
  return {
    kind: 'remote', view: () => view, legalActions: () => none, act: async () => ({ ok: true }), subscribe: () => () => {}, canUndo: () => false, undo: () => false,
    handoff: () => null, acceptHandoff: () => {},
  };
}

describe('PromptBar: what the other player is deciding', () => {
  it('says "Waiting for Bob to declare blockers." for a public turn-based decision', () => {
    const view = { ...viewFor(pass(scenario([])), 'p1') };
    view.pending = { kind: 'priority', id: 'dx', player: 'p2', prompt: 'Waiting for the other player to declare blockers.' } as GameView['pending'];
    render(<PromptBar connection={remote(view)} />);
    expect(screen.getByText('Waiting for Bob to declare blockers.')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says only "Waiting for Bob." for a decision of an undisclosed kind', () => {
    const view = { ...viewFor(pass(scenario([])), 'p1') };
    view.pending = { kind: 'priority', id: 'dx', player: 'p2', prompt: 'Waiting for the other player to decide.' } as GameView['pending'];
    render(<PromptBar connection={remote(view)} />);
    expect(screen.getByText('Waiting for Bob.')).toBeTruthy();
  });
});
