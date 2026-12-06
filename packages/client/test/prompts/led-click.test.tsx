/**
 * Lion's Eye Diamond ("{T}, Sacrifice Lion's Eye Diamond, Discard your hand: Add three mana of any one color."): a click on it on the table opens its list of
 * actions; it is not activated at once. A mana ability's costs are paid as it is activated and can't be taken back (CR 605.3b, 602.2), so one stray click
 * threw the whole hand away. A plain land is still tapped by one click.
 */
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { clickEl, find, scenario, StateConnection } from './harness';

function table() {
  const s = scenario(["Lion's Eye Diamond", 'Mountain', 'Grizzly Bears'], { p1: { battlefield: ["Lion's Eye Diamond", 'Mountain'], hand: ['Grizzly Bears', 'Mountain'] } });
  const conn = new StateConnection(s);
  const store = new SelectionStore();
  function Screen() {
    const view = useGameView(conn);
    const legal = useLegalActions(conn);
    const interaction = useBoardInteraction(conn, store);
    return <GameBoard view={view} legalActions={legal} interaction={interaction} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
  }
  const { container } = render(<PromptSelectionProvider store={store}><Screen /></PromptSelectionProvider>);
  return { s, conn, container };
}

describe("Lion's Eye Diamond is not activated by one click", () => {
  it('CR 605.3b: the click opens its actions; the hand and the Diamond stay until its action is chosen', async () => {
    const { s, conn, container } = table();
    const led = find(s, "Lion's Eye Diamond", 'battlefield');
    await clickEl(container.querySelector<HTMLElement>(`.board-card[data-object-id="${led}"]`)!);
    expect(conn.sent).toEqual([]);
    expect(conn.state.zones.hand.p1).toHaveLength(2);
    const menu = screen.getByRole('group', { name: "Actions of Lion's Eye Diamond" });
    const button = within(menu).getByRole('button', { name: /Discard your hand/ });
    await clickEl(button);
    expect(conn.sent).toHaveLength(1);
    expect(conn.state.zones.hand.p1).toHaveLength(0);
  });
  it('a Mountain on the table is still tapped for mana by one click', async () => {
    const { s, conn, container } = table();
    const mountain = find(s, 'Mountain', 'battlefield');
    await clickEl(container.querySelector<HTMLElement>(`.board-card[data-object-id="${mountain}"]`)!);
    expect(conn.sent).toHaveLength(1);
    expect(conn.state.objects[mountain]!.tapped).toBe(true);
  });
});
