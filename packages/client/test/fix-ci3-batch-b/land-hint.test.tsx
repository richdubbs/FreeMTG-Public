/**
 * CR 305.1, 305.2: a click on a land card in the player's own hand that can't be played now opens no menu but says why (the land play is used, not the player's
 * own turn, the stack is not empty), and the card is not drawn as playable.
 */
import { render, screen } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { act, castAuto, clickEl, find, findAll, pass, scenario, StateConnection } from '../prompts/harness';

function renderScreen(s: GameState) {
  const conn = new StateConnection(s);
  const store = new SelectionStore();
  function Screen() {
    const view = useGameView(conn);
    const legal = useLegalActions(conn);
    const interaction = useBoardInteraction(conn, store);
    return <GameBoard view={view} legalActions={legal} interaction={interaction} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
  }
  const utils = render(
    <PromptSelectionProvider store={store}>
      <Screen />
    </PromptSelectionProvider>,
  );
  return { conn, ...utils };
}

const slot = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`.board-card[data-object-id="${id}"]`)!;

describe('clicking a land card that cannot be played says why (CR 305.1, 305.2)', () => {
  it('after the land play of the turn: the second Forest is not playable, a click sends nothing and gives the reason', async () => {
    let s = scenario(['Forest'], { p1: { hand: ['Forest', 'Forest'] } });
    s = act(s, { type: 'playLand', player: 'p1', card: findAll(s, 'Forest', 'hand', 'p1')[0]! });
    const { conn, container } = renderScreen(s);
    const forest = find(s, 'Forest', 'hand', 'p1');
    const el = slot(container, forest);
    expect(el.getAttribute('data-highlight')).not.toBe('playable');
    await clickEl(el);
    expect(conn.sent).toEqual([]);
    expect(screen.getByText("You can't play it as a land right now: you have already played a land this turn.")).toBeTruthy();
  });

  it("off the player's own turn, with a spell on the stack: Bob's click on his Forest says lands are played only in his own turn", async () => {
    let s = scenario(['Forest', 'Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { hand: ['Forest'] } });
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] });
    s = pass(s);
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2' });
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Forest', 'hand', 'p2')));
    expect(conn.sent).toEqual([]);
    expect(screen.getByText("You can't play it as a land right now: lands are played only during your own turn.")).toBeTruthy();
  });
});
