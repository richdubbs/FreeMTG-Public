/**
 * A click on a modal double-faced card with a land face (Agadeem's Awakening // Agadeem, the Undercrypt) in the hand when its spell face can't be cast now does not play
 * the land at once: the menu opens with "Play Agadeem, the Undercrypt" and says why Agadeem's Awakening can't be cast (CR 712.12, 712.11b, 601.2h). The cast button of a
 * face shows that face's printed cost.
 */
import { render, screen } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { clickEl, find, scenario, StateConnection } from './harness';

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
const AGADEEM = "Agadeem's Awakening // Agadeem, the Undercrypt";
const hint = (re: RegExp) => screen.queryAllByText((_, el) => el?.classList.contains('prompt-hint') === true && re.test(el.textContent ?? ''));

describe('a modal double-faced card with a land face, clicked in the hand', () => {
  it('CR 712.12, 712.11b: with no black mana the click opens the menu (no land played) and says why the sorcery face is not offered', async () => {
    const s = scenario([AGADEEM, 'Mountain'], { p1: { hand: [AGADEEM], battlefield: ['Mountain', 'Mountain'] } });
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, find(s, AGADEEM, 'hand', 'p1')));
    expect(conn.sent).toEqual([]);
    expect(screen.getByRole('button', { name: /^Play Agadeem, the Undercrypt/ })).toBeTruthy();
    expect(hint(/^You can't cast Agadeem's Awakening right now: You can't pay \{B\}\{B\}\{B\}/)).toHaveLength(1);
  });

  it('CR 712.11b: with both faces offered the cast button shows the face\'s cost and no reason is given', async () => {
    const s = scenario([AGADEEM, 'Swamp'], { p1: { hand: [AGADEEM], battlefield: ['Swamp', 'Swamp', 'Swamp'] } });
    const { container } = renderScreen(s);
    await clickEl(slot(container, find(s, AGADEEM, 'hand', 'p1')));
    expect(screen.getAllByRole('button').map((b) => b.textContent ?? '')).toContain("Cast Agadeem's Awakening (XBBB)");
    expect(screen.getByRole('button', { name: /^Play Agadeem, the Undercrypt$/ })).toBeTruthy();
    expect(hint(/can't cast/)).toHaveLength(0);
  });
});
