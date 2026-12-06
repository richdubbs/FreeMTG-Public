/**
 * Ashnod's Altar ("Sacrifice a creature: Add {C}{C}."): a click on it on the table opens its list of actions; it is not activated at once. With one
 * creature the sacrifice is not even asked, and a mana ability's costs are paid as it is activated and can't be taken back (CR 605.3b, 602.2), so one
 * stray click sacrificed the only creature. A Treasure ("Sacrifice this artifact") is still used by one click.
 */
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CardDef, OracleCard } from '../../../engine/src/index';
import { compileCard } from '../../../engine/src/index';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { clickEl, find, scenario, StateConnection } from './harness';

const def = (name: string, type_line: string, oracle_text: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{3}', type_line, oracle_text, colors: [], keywords: [] } as OracleCard) as CardDef;
const ALTAR = def('Test Altar', 'Artifact', 'Sacrifice a creature: Add {C}{C}.');
const TREASURE = def('Test Treasure', 'Artifact — Treasure', '{T}, Sacrifice this artifact: Add one mana of any color.');

function table() {
  const s = scenario(['Grizzly Bears'], { defs: [ALTAR, TREASURE], p1: { battlefield: ['Test Altar', 'Test Treasure', 'Grizzly Bears'] } });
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

describe('a mana ability that sacrifices another permanent is not activated by one click', () => {
  it('CR 605.3b: the click on the Altar opens its actions; the creature stays until its action is chosen', async () => {
    const { s, conn, container } = table();
    const altar = find(s, 'Test Altar', 'battlefield');
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    await clickEl(container.querySelector<HTMLElement>(`.board-card[data-object-id="${altar}"]`)!);
    expect(conn.sent).toEqual([]);
    expect(conn.state.objects[bears]!.zone).toBe('battlefield');
    const menu = screen.getByRole('group', { name: 'Actions of Test Altar' });
    await clickEl(within(menu).getByRole('button', { name: /Sacrifice a creature/ }));
    expect(conn.sent).toHaveLength(1);
  });
  it('a Treasure on the table is still used by one click', async () => {
    const { s, conn, container } = table();
    const treasure = find(s, 'Test Treasure', 'battlefield');
    await clickEl(container.querySelector<HTMLElement>(`.board-card[data-object-id="${treasure}"]`)!);
    expect(conn.sent).toHaveLength(1);
  });
});
