/**
 * A click on a card in the player's own hand lists what it can do and says why the rest can't be done now: the cast when only cycling (or foretell, suspend)
 * is offered (CR 601.3, 601.2h), each ability that works from the hand (cycling, ninjutsu: CR 602.5, 702.49a), and a plain note for foretell (CR 116.2h,
 * 702.143a) and suspend (CR 116.2f, 702.62a) instead of the face-down one. Real Oracle wordings.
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
  const utils = render(
    <PromptSelectionProvider store={store}>
      <Screen />
    </PromptSelectionProvider>,
  );
  return { conn, ...utils };
}

const slot = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`.board-card[data-object-id="${id}"]`)!;
function card(name: string, type: string, cost: string, text: string, keywords: string[], pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard) as CardDef;
}
const TUSKER = card('Krosan Tusker', 'Creature — Boar Beast', '{5}{G}{G}', 'Cycling {2}{G} ({2}{G}, Discard this card: Draw a card.)\nWhen you cycle this card, you may search your library for a basic land card, reveal it, put it into your hand, then shuffle.', ['Cycling'], ['6', '5']);
const NINJA = card('Ninja of the Deep Hours', 'Creature — Human Ninja', '{3}{U}', 'Ninjutsu {1}{U} ({1}{U}, Return an unblocked attacker you control to hand: Put this card onto the battlefield from your hand tapped and attacking.)\nWhenever this creature deals combat damage to a player, you may draw a card.', ['Ninjutsu'], ['2', '2']);
const SAW = card('Saw It Coming', 'Instant', '{1}{U}{U}', 'Counter target spell.\nForetell {1}{U} (During your turn, you may pay {2} and exile this card from your hand face down. Cast it on a later turn for its foretell cost.)', ['Foretell']);
const VISION = card('Ancestral Vision', 'Sorcery', '', 'Suspend 4—{U} (Rather than cast this card from your hand, pay {U} and exile it with four time counters on it. At the beginning of your upkeep, remove a time counter. When the last is removed, you may cast it without paying its mana cost.)\nTarget player draws three cards.', ['Suspend']);
const defs = [TUSKER, NINJA, SAW, VISION];
const hint = (re: RegExp) => screen.getAllByText((_, el) => el?.classList.contains('prompt-hint') === true && re.test(el.textContent ?? ''));

describe('options of a card in the hand', () => {
  it('CR 601.2h: Krosan Tusker with three lands offers cycling and says why it can\'t be cast', async () => {
    const s = scenario(['Forest'], { p1: { hand: ['Krosan Tusker'], battlefield: ['Forest', 'Forest', 'Forest'] }, defs });
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Krosan Tusker', 'hand', 'p1')));
    expect(conn.sent).toEqual([]);
    expect(screen.getByRole('button', { name: /Cycling \{2\}\{G\}/ })).toBeTruthy();
    expect(hint(/^You can't cast it right now: You can't pay \{5\}\{G\}\{G\} with the mana you can produce/)).toHaveLength(1);
  });

  it('CR 602.5: with no lands, the click says why neither the cast nor the cycling can be done', async () => {
    const s = scenario(['Forest'], { p1: { hand: ['Krosan Tusker'] }, defs });
    const { conn, container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Krosan Tusker', 'hand', 'p1')));
    expect(conn.sent).toEqual([]);
    expect(hint(/^You can't cast it right now: You can't pay \{5\}\{G\}\{G\}/)).toHaveLength(1);
    expect(hint(/^"Cycling \{2\}\{G\}" can't be used right now: You can't pay \{2\}\{G\}/)).toHaveLength(1);
  });

  it('CR 702.49a: ninjutsu outside combat says when it can be used', async () => {
    const s = scenario(['Island'], { p1: { hand: ['Ninja of the Deep Hours'] }, defs });
    const { container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Ninja of the Deep Hours', 'hand', 'p1')));
    expect(hint(/^"Ninjutsu \{1\}\{U\}" can't be used right now: This can only be done during your own turn, in the declare blockers step, combat damage step or end of combat step \(once blockers are declared\)/)).toHaveLength(1);
  });

  it('CR 116.2h, 702.143a: foretell gets its own note, not the face-down one', async () => {
    const s = scenario(['Island'], { p1: { hand: ['Saw It Coming'], battlefield: ['Island', 'Island'] }, defs });
    const { container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Saw It Coming', 'hand', 'p1')));
    expect(screen.getByRole('group', { name: 'Special action' }).textContent).toMatch(/^Foretelling is a special action: you pay \{2\} and exile the card face down/);
    expect(screen.queryByText(/face-down permanent face up/)).toBeNull();
    expect(hint(/^You can't cast it right now: Saw It Coming needs a target/)).toHaveLength(1);
  });

  it('CR 116.2f, 702.62a: suspend gets its own note and says why the card has no ordinary cast', async () => {
    const s = scenario(['Island'], { p1: { hand: ['Ancestral Vision'], battlefield: ['Island'] }, defs });
    const { container } = renderScreen(s);
    await clickEl(slot(container, find(s, 'Ancestral Vision', 'hand', 'p1')));
    expect(screen.getByRole('group', { name: 'Special action' }).textContent).toMatch(/^Suspending is a special action: you pay the suspend cost and exile the card with time counters/);
    expect(screen.queryByText(/face-down permanent face up/)).toBeNull();
    expect(hint(/^You can't cast it right now: Ancestral Vision has no mana cost/)).toHaveLength(1);
  });
});
