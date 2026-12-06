/**
 * Putting looked-at cards back in order (CR 701.22a, 701.25a, 401.4): after a scry that keeps more than one card on top, the order step shows the cards
 * themselves on the stage, numbered in the order they will go back, and the arrows under them change it. The order of triggered abilities (CR 603.3b) names no
 * card and keeps its plain list.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { orderedLibraryCards } from '../../src/prompts/ChoicePrompts';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { answer, castAuto, passUntil, scenario, StateConnection } from '../prompts/harness';

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

const SCRY = compileCard({ name: 'Test Scry Two', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', colors: [], keywords: ['Scry'], oracle_text: 'Scry 2.' } as unknown as OracleCard);

/** Alice scries 2 and keeps both cards on top: the order step. */
function orderStep(): StateConnection {
  const s0: GameState = scenario(['Grizzly Bears', 'Lightning Bolt', 'Island'], { defs: [SCRY], p1: { hand: ['Test Scry Two'], library: ['Lightning Bolt', 'Grizzly Bears', 'Island'] } } as never);
  let s = passUntil(castAuto(s0, 'Test Scry Two'), (x) => x.pending?.kind === 'chooseObjects', 'the scry');
  s = answer(s, { kind: 'chooseObjects', ids: [] });
  expect(s.pending?.kind).toBe('order');
  return new StateConnection(s);
}

describe('ordering the cards a scry keeps on top', () => {
  it('shows the cards on the stage, numbered top first, and the arrows reorder them', () => {
    const conn = orderStep();
    render(
      <PromptSelectionProvider store={new SelectionStore()}>
        <Board conn={conn} />
      </PromptSelectionProvider>,
    );
    const stage = document.querySelector<HTMLElement>('.prompt-stage')!;
    expect(stage).not.toBeNull();
    expect(stage.getAttribute('aria-label')).toBe('Put 2 cards in order');
    expect(stage.querySelector('.prompt-stage-sub')!.textContent).toMatch(/first one ends up on top/);
    const list = within(stage).getByRole('list', { name: 'Cards in order' });
    const names = () => within(list).getAllByRole('listitem').map((e) => e.getAttribute('aria-label'));
    expect(names()).toEqual(['1. Lightning Bolt', '2. Grizzly Bears']);
    expect(stage.querySelectorAll('.prompt-stage-picture')).toHaveLength(2);
    // the arrows say what they do in words, not only by their symbol
    expect(within(stage).getByRole('button', { name: 'Later: Lightning Bolt' }).textContent).toMatch(/Later/);
    expect(within(stage).getByRole('button', { name: 'Earlier: Grizzly Bears' }).textContent).toMatch(/Earlier/);
    fireEvent.click(within(stage).getByRole('button', { name: 'Later: Lightning Bolt' }));
    expect(names()).toEqual(['1. Grizzly Bears', '2. Lightning Bolt']);
  });

  it('the opponent is shown no card of the order (CR 701.20e)', () => {
    const conn = orderStep();
    const bob = viewFor(conn.state, 'p2');
    expect(bob.pending?.kind).not.toBe('order');
    const top = bob.zones.library['p1']!.slice(0, 2);
    expect(orderedLibraryCards(bob, top)).toBeNull();
  });
});
