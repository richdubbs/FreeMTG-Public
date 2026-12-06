/**
 * CR 118.9, 601.2b: a click on a card in the hand that prints another way to cast it says why that way isn't offered now: Fireblast with one Mountain (no mana
 * cast either), Reckless Bushwhacker before any other spell this turn (its usual cast is offered, surge is not).
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, GameState, OracleCard } from '@openmtg/engine';
import { compileCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { advanceTo, clickEl, find, scenario, StateConnection } from './harness';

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
const card = (name: string, cost: string, type: string, text: string, colors: string[], pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard) as CardDef;
const FIREBLAST = card('Fireblast', '{4}{R}{R}', 'Instant', "You may sacrifice two Mountains rather than pay this spell's mana cost.\nFireblast deals 4 damage to any target.", ['R']);
const DAZE = card('Daze', '{1}{U}', 'Instant', "You may return an Island you control to its owner's hand rather than pay this spell's mana cost.\nCounter target spell unless its controller pays {1}.", ['U']);
const BUSHWHACKER = card('Reckless Bushwhacker', '{2}{R}', 'Creature — Goblin Shaman', 'Surge {1}{R} (You may cast this spell for its surge cost if you or a teammate has cast another spell this turn.)\nHaste\nWhen this creature enters, if its surge cost was paid, other creatures you control get +1/+0 and gain haste until end of turn.', ['R'], ['2', '1']);

describe('why another way to cast a card is not offered', () => {
  it('Fireblast with one Mountain: the mana cost and the sacrifice are both explained', async () => {
    let s = scenario(['Mountain'], { p1: { hand: ['Fireblast'], battlefield: ['Mountain'] }, defs: [FIREBLAST] });
    s = advanceTo(s, 1, 'main1');
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Fireblast', 'hand', 'p1')));
    expect(conn.sent).toEqual([]);
    expect(screen.getByText(/^You can't cast it right now: You can't pay \{4\}\{R\}\{R\}/)).toBeTruthy();
    expect(screen.getByText("Casting it with its alternative cost isn't possible right now: You don't have enough permanents or cards to pay: Sacrifice 2 Mountains.")).toBeTruthy();
  });

  it('Reckless Bushwhacker: the usual cast is offered and the menu says surge needs another spell first', async () => {
    let s = scenario(['Mountain'], { p1: { hand: ['Reckless Bushwhacker'], battlefield: ['Mountain', 'Mountain', 'Mountain'] }, defs: [BUSHWHACKER] });
    s = advanceTo(s, 1, 'main1');
    const { conn } = renderScreen(s);
    await clickEl(screen.getByRole('button', { name: /^Reckless Bushwhacker \(in hand\)/ })); // the chip opens the card's list (a click on the card casts it at once)
    expect(conn.sent).toEqual([]);
    expect(screen.getByRole('button', { name: 'Cast Reckless Bushwhacker' })).toBeTruthy();
    expect(screen.getByText("Casting it with surge isn't possible right now: Reckless Bushwhacker can't be cast with surge right now: only if you or a teammate has cast another spell this turn.")).toBeTruthy();
  });

  it('Daze with no spell to counter: the missing target is said once, not again for its alternative cost', async () => {
    let s = scenario(['Island'], { p1: { hand: ['Daze'], battlefield: ['Island', 'Island'] }, defs: [DAZE] });
    s = advanceTo(s, 1, 'main1');
    const { container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Daze', 'hand', 'p1')));
    expect(screen.getAllByText(/Daze needs a target but there is no legal one/)).toHaveLength(1);
  });
});
