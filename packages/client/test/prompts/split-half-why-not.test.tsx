/**
 * A click on the chip of a split card with fuse (Wear // Tear: "Wear {1}{R}: Destroy target artifact. / Tear {W}: Destroy target enchantment. / Fuse") when only one half
 * can be cast lists that half and says why the other half and both halves together can't be cast now (CR 709.3, 702.102a, 601.2h).
 */
import { render, screen } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { clickEl, scenario, StateConnection } from './harness';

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
/** The card's chip in the prompt (a click on the card on the table with one action casts it at once). */
const chip = () => screen.getByRole('button', { name: /^Wear \/\/ Tear \(in hand\)/ });
const hint = (re: RegExp) => screen.queryAllByText((_, el) => el?.classList.contains('prompt-hint') === true && re.test(el.textContent ?? ''));

describe('a split card with one half castable', () => {
  it('CR 709.3, 702.102a: Wear // Tear with only red mana offers Wear and says why Tear and the fused cast are not offered', async () => {
    const s = scenario(['Wear // Tear', 'Mountain', 'Plains'], { p1: { hand: ['Wear // Tear'], battlefield: ['Mountain', 'Mountain'] }, manual: ['Wear // Tear'] });
    const { conn } = renderScreen(s);
    await clickEl(chip());
    expect(conn.sent).toEqual([]);
    expect(screen.getByRole('button', { name: /^Cast Wear \(/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Cast Tear\b/ })).toBeNull();
    expect(hint(/^You can't cast Tear right now: You can't pay \{W\}/)).toHaveLength(1);
    expect(hint(/^You can't cast both halves together \(fuse\) right now: You can't pay \{1\}\{R\}\{W\}/)).toHaveLength(1);
  });

  it('CR 702.102a: with every cast offered, no reason is shown', async () => {
    const s = scenario(['Wear // Tear', 'Mountain', 'Plains'], { p1: { hand: ['Wear // Tear'], battlefield: ['Mountain', 'Mountain', 'Plains'] }, manual: ['Wear // Tear'] });
    renderScreen(s);
    await clickEl(chip());
    expect(screen.getByRole('button', { name: /fused/ })).toBeTruthy();
    expect(hint(/can't cast/)).toHaveLength(0);
  });
});
