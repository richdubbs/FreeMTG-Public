/**
 * A split or adventurer card in the hand with one half castable and the other not (CR 709.3, 715.3): clicking it opens its menu instead of casting the one half
 * at once, and the menu says why the other half isn't offered. Two Auras or Roles of one name offered together say what each is attached to (CR 303.4, 303.7).
 */
import { render, screen } from '@testing-library/react';
import { viewFor, type GameState, type ObjectId } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { distinctLabels } from '../../src/prompts/names';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { advanceTo, clickEl, find, findAll, scenario, StateConnection } from './harness';

function renderScreen(s: GameState) {
  const conn = new StateConnection(s);
  const store = new SelectionStore();
  function Screen() {
    const view = useGameView(conn);
    const legal = useLegalActions(conn);
    const interaction = useBoardInteraction(conn, store);
    return <GameBoard view={view} legalActions={legal} interaction={interaction} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
  }
  return { conn, ...render(<PromptSelectionProvider store={store}><Screen /></PromptSelectionProvider>) };
}
const slot = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`.board-card[data-object-id="${id}"]`)!;

describe('the half of a two-half card that is not offered says why', () => {
  it('CR 715.3: with two Mountains, Bonecrusher Giant // Stomp opens a menu with "Cast Stomp" and why Bonecrusher Giant is not offered', async () => {
    const s0 = scenario(['Bonecrusher Giant // Stomp', 'Mountain'], { p1: { hand: ['Bonecrusher Giant // Stomp'], battlefield: ['Mountain', 'Mountain'] } });
    const s = advanceTo(s0, s0.turn.number, 'main1');
    const { container, conn } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Bonecrusher Giant // Stomp', 'hand', 'p1')));
    expect(conn.state.zones.stack).toHaveLength(0); // not cast at one click
    const casts = screen.getAllByRole('button').map((b) => b.textContent ?? '').filter((t) => /^Cast /.test(t));
    expect(casts.some((t) => t.startsWith('Cast Stomp'))).toBe(true);
    expect(casts.some((t) => t.startsWith('Cast Bonecrusher Giant'))).toBe(false);
    expect(screen.getByText(/^You can't cast Bonecrusher Giant right now: /)).toBeTruthy();
  });

  it('CR 709.3: both halves castable: no such line', async () => {
    const s0 = scenario(['Bonecrusher Giant // Stomp', 'Mountain'], { p1: { hand: ['Bonecrusher Giant // Stomp'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    const s = advanceTo(s0, s0.turn.number, 'main1');
    const { container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Bonecrusher Giant // Stomp', 'hand', 'p1')));
    expect(screen.queryByText(/^You can't cast (Bonecrusher Giant|Stomp) right now/)).toBeNull();
  });
});

describe('two Equipment of one name say what each is attached to', () => {
  it('CR 301.5: "Bonesplitter (on Grizzly Bears)" and "Bonesplitter (on Llanowar Elves)", not "Bonesplitter #1" and "#2"', () => {
    const s = scenario(['Bonesplitter', 'Grizzly Bears', 'Llanowar Elves'], { p1: { battlefield: ['Bonesplitter', 'Bonesplitter', 'Grizzly Bears', 'Llanowar Elves'] } });
    const [a, b] = findAll(s, 'Bonesplitter', 'battlefield', 'p1') as [ObjectId, ObjectId];
    s.objects[a]!.attachedTo = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s.objects[b]!.attachedTo = find(s, 'Llanowar Elves', 'battlefield', 'p1');
    const labels = distinctLabels(viewFor(s, 'p1'), [a, b]);
    expect(labels[a]).toBe('Bonesplitter (on Grizzly Bears)');
    expect(labels[b]).toBe('Bonesplitter (on Llanowar Elves)');
  });
});
