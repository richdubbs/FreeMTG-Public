/**
 * A land that makes mana by removing a counter from itself (Gemstone Mine: "{T}, Remove a mining counter from this land: Add one mana of any color.", CR 605.1a,
 * 605.3a, 118.3; cited from memory, unverified) counts for the hand card's hint while the counter is there: a {1}{U}{U} card with Plains, Island and the mine is
 * castable (a click casts it), and says why not once the mine has no counter.
 */
import { render } from '@testing-library/react';
import { compileCard, legalActions, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { useBoardInteraction } from '../../src/game/interaction';
import { castHint } from '../../src/prompts/PriorityPrompt';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { advanceTo, clickEl, find, scenario, StateConnection } from './harness';

const card = (name: string, type: string, text: string, cost = '', extra: Record<string, unknown> = {}): CardDef => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...extra } as unknown as OracleCard) as CardDef;
const MINE = card('Gemstone Mine', 'Land', 'This land enters with three mining counters on it.\n{T}, Remove a mining counter from this land: Add one mana of any color. If there are no mining counters on this land, sacrifice it.');
const CAVERNS = card('Gemstone Caverns', 'Legendary Land', "If this card is in your opening hand and you're not the starting player, you may begin the game with Gemstone Caverns on the battlefield with a luck counter on it. If you do, exile a card from your hand.\n{T}: Add {C}. If this land has a luck counter on it, instead add one mana of any color.");
const DRAKE = card('Test Drake', 'Creature — Drake', 'Flying', '{1}{U}{U}', { power: '3', toughness: '3', keywords: ['Flying'] });

const game = (land: string, counters: Record<string, number>): GameState =>
  advanceTo(scenario(['Plains', 'Island'], { p1: { battlefield: ['Plains', 'Island', { name: land, counters }], hand: ['Test Drake'] }, defs: [MINE, CAVERNS, DRAKE] }), 1, 'main1');
const hint = (s: GameState): string | null => {
  const id = find(s, 'Test Drake', 'hand', 'p1');
  return castHint(viewFor(s, 'p1'), 'p1', id, legalActions(s, 'p1').filter((a) => a.object === id));
};

function renderScreen(s: GameState) {
  const conn = new StateConnection(s);
  const store = new SelectionStore();
  function Screen() {
    const view = useGameView(conn);
    const legal = useLegalActions(conn);
    const interaction = useBoardInteraction(conn, store);
    return <GameBoard view={view} legalActions={legal} interaction={interaction} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
  }
  const utils = render(<PromptSelectionProvider store={store}><Screen /></PromptSelectionProvider>);
  return { conn, ...utils };
}

describe('counter mana lands in the hand hints', () => {
  it('Gemstone Mine with a counter: no "can\'t cast" hint, and a click casts the card', async () => {
    const s = game('Gemstone Mine', { mining: 2 });
    expect(hint(s)).toBeNull();
    const { conn, container } = renderScreen(s);
    await clickEl(container.querySelector<HTMLElement>(`.board-card[data-object-id="${find(s, 'Test Drake', 'hand', 'p1')}"]`)!);
    expect(conn.sent.some((a) => a.type === 'cast')).toBe(true);
  });
  it('Gemstone Mine with no counter: the hint says the mana can\'t be paid', () => {
    expect(hint(game('Gemstone Mine', {}))).toMatch(/^You can't cast it right now: You can't pay \{1\}\{U\}\{U\}/);
  });
  it('Gemstone Caverns with a luck counter counts as any color; without one, only {C}', () => {
    expect(hint(game('Gemstone Caverns', { luck: 1 }))).toBeNull();
    expect(hint(game('Gemstone Caverns', {}))).toMatch(/can't pay \{1\}\{U\}\{U\}/);
  });
});
