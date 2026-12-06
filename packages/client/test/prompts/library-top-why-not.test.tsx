/**
 * A click on the top card of the player's own library that an effect lets them cast (Future Sight) but that can't be cast now (not enough mana, the
 * other player's turn) says why and sends nothing (CR 401.5, 601.3, 601.2h). Without such an effect, the top card is not clickable at all.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { compileCard, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { clickEl, scenario, StateConnection } from './harness';

afterEach(cleanup);

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const DEFS = [
  card('Future Sight', 'Enchantment', 'Play with the top card of your library revealed.\nYou may play lands and cast spells from the top of your library.', '{2}{U}{U}{U}'),
  card('Divination', 'Sorcery', 'Draw two cards.', '{2}{U}'),
];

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

/** Alice in her first main phase with Future Sight, `islands` Islands, and Divination on top of her library. */
function ready(islands: number): GameState {
  const s = structuredClone(scenario(['Island'], { defs: DEFS, p1: { battlefield: ['Future Sight', ...Array(islands).fill('Island')] } }));
  const lib = s.zones.library.p1!;
  const top = lib[0]!;
  const div = Object.values(s.defs).find((d) => d!.name === 'Divination')!;
  s.objects[top] = { ...s.objects[top]!, defId: div.id };
  return s;
}

const pile = (container: HTMLElement) => container.querySelector<HTMLElement>('.pile-library[data-player-id="p1"]')!;

describe('why the top card of the library can\'t be cast', () => {
  it('CR 601.2h: Future Sight, Divination on top, one Island: the click on the library says why and sends nothing', async () => {
    const { conn, container } = renderScreen(ready(1));
    expect(pile(container).getAttribute('role')).toBe('button');
    await clickEl(pile(container));
    expect(conn.sent).toEqual([]);
    expect(screen.getByText("You can't cast it right now: You can't pay {2}{U} with the mana you can produce.")).toBeTruthy();
  });

  it('with enough mana it is offered as before', () => {
    const { container } = renderScreen(ready(3));
    expect(pile(container).getAttribute('aria-label')).toMatch(/: Divination, playable/);
  });
});
