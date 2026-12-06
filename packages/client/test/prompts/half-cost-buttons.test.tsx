/**
 * A card with two ways to be cast from one card: the menu's cast buttons say what each way costs (CR 709.3 split halves, 715.3 an adventurer card's creature
 * and Adventure, 709.5 a Room's doors, 719.3b a prototype with its smaller power and toughness), so the player can compare them before choosing.
 */
import { render, screen } from '@testing-library/react';
import { legalActions, viewFor, type GameState } from '@openmtg/engine';
import { halfCostText } from '../../src/prompts/halfCost';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { advanceTo, castAuto, clickEl, find, passBoth, scenario, StateConnection } from './harness';

function renderScreen(s: GameState) {
  const conn = new StateConnection(s);
  const store = new SelectionStore();
  function Screen() {
    const view = useGameView(conn);
    const legal = useLegalActions(conn);
    const interaction = useBoardInteraction(conn, store);
    return <GameBoard view={view} legalActions={legal} interaction={interaction} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
  }
  return render(
    <PromptSelectionProvider store={store}>
      <Screen />
    </PromptSelectionProvider>,
  );
}

const slot = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`.board-card[data-object-id="${id}"]`)!;
const castButtons = () => screen.getAllByRole('button').map((b) => b.textContent ?? '').filter((t) => /^Cast /.test(t));

async function menuOf(s: GameState, name: string): Promise<string[]> {
  const { container } = renderScreen(advanceTo(s, s.turn.number, 'main1'));
  await clickEl(slot(container, find(s, name, 'hand', 'p1')));
  return castButtons();
}

describe('cast buttons show the cost of each half', () => {
  it('CR 709.3: Fire // Ice offers "Cast Fire ({1}{R})" and "Cast Ice ({1}{U})" (the costs drawn as mana symbols)', async () => {
    const s = scenario(['Fire // Ice', 'Mountain', 'Island', 'Grizzly Bears'], { p1: { hand: ['Fire // Ice'], battlefield: ['Mountain', 'Mountain', 'Island', 'Island'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const b = await menuOf(s, 'Fire // Ice');
    expect(b).toContain('Cast Fire (1R)');
    expect(b).toContain('Cast Ice (1U)');
  });

  it('CR 715.3: Bonecrusher Giant // Stomp offers each half with its cost, and the creature from exile after the Adventure', async () => {
    let s = scenario(['Bonecrusher Giant // Stomp', 'Mountain', 'Grizzly Bears'], { p1: { hand: ['Bonecrusher Giant // Stomp'], battlefield: Array(5).fill('Mountain') }, p2: { battlefield: ['Grizzly Bears'] } });
    const b = await menuOf(s, 'Bonecrusher Giant // Stomp');
    expect(b).toContain('Cast Bonecrusher Giant (2R)');
    expect(b).toContain('Cast Stomp (1R)');
    s = passBoth(castAuto(s, 'Bonecrusher Giant // Stomp', { face: 1, answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] }));
    const fromExile = legalActions(s, 'p1').find((x) => x.label === 'Cast Bonecrusher Giant from exile')!;
    expect(halfCostText(viewFor(s, 'p1'), fromExile)).toBe('{2}{R}');
  });

  it("CR 709.5: a Room's doors each show their cost", async () => {
    const s = scenario(['Cramped Vents // Access Maze', 'Swamp'], { p1: { hand: ['Cramped Vents // Access Maze'], battlefield: Array(7).fill('Swamp') } });
    const b = await menuOf(s, 'Cramped Vents // Access Maze');
    expect(b).toContain('Cast Cramped Vents (3B)');
    expect(b).toContain('Cast Access Maze (5BB)');
  });

  it('CR 719.3b: a prototype card shows both costs and sizes', async () => {
    const s = scenario(['Phyrexian Fleshgorger', 'Swamp'], { p1: { hand: ['Phyrexian Fleshgorger'], battlefield: Array(8).fill('Swamp') } });
    const b = await menuOf(s, 'Phyrexian Fleshgorger');
    expect(b).toContain('Cast Phyrexian Fleshgorger (7, 7/5)');
    expect(b).toContain('Cast Phyrexian Fleshgorger (prototype) (1BB, 3/3)');
  });

  it('a plain card gets nothing extra', () => {
    const s = scenario(['Grizzly Bears', 'Forest'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] } });
    const v = viewFor(s, 'p1');
    const a = legalActions(s, 'p1').find((x) => x.label === 'Cast Grizzly Bears')!;
    expect(halfCostText(v, a)).toBeNull();
  });
});
