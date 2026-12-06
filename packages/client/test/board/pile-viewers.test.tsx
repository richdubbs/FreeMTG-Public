/**
 * The library, graveyard and exile piles tell the player what they can do with them: a top card of the library that may be played (CR 401.5, 601.3, 305.1)
 * is flagged and clickable on the pile, an empty library warns before a draw from it loses the game (CR 121.4, 704.5b), the exile list says which end is
 * the newest card, and in the multiplayer "focused" layout an opponent's strip counts the cards of their graveyard or exile to play or choose now.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { compileCard, listLegalActions, viewFor, type CardDef, type OracleCard } from '@openmtg/engine';
import { describe, expect, it, vi } from 'vitest';
import { GameBoard } from '../../src/board';
import { scenario } from '../prompts/harness';
import { tableState, viewOf } from '../m12-board/fixtures';

const SEER: CardDef = compileCard({
  name: 'Future Seer',
  layout: 'normal',
  mana_cost: '{2}{U}{U}',
  type_line: 'Enchantment',
  oracle_text: 'Play with the top card of your library revealed.\nYou may play lands and cast spells from the top of your library.',
  colors: [],
  keywords: [],
} as OracleCard);

describe('library pile', () => {
  it('CR 401.5, 305.1: a land on top of the library that may be played is flagged on the pile, and a click on the pile is a click on it', () => {
    const s = scenario(['Island', 'Forest'], { defs: [SEER], p1: { battlefield: ['Future Seer'], library: ['Forest'] } });
    const top = s.zones.library['p1']![0]!;
    const legal = listLegalActions(s, 'p1');
    expect(legal.some((a) => a.kind === 'playLand' && a.object === top)).toBe(true);
    const onObjectClick = vi.fn();
    const { container } = render(<GameBoard view={viewFor(s, 'p1')} legalActions={legal} interaction={{ onObjectClick }} />);
    const pile = container.querySelector<HTMLElement>('.pile-library[data-player-id="p1"]')!;
    expect(pile.className).toContain('has-playable');
    expect(pile.getAttribute('role')).toBe('button');
    expect(pile.getAttribute('aria-label')).toMatch(/top card revealed to every player: Forest, playable$/);
    expect(within(pile).getByText('playable')).toBeTruthy();
    fireEvent.click(pile);
    expect(onObjectClick).toHaveBeenCalledWith(top);
    // the other player's library is not flagged
    const other = container.querySelector<HTMLElement>('.pile-library[data-player-id="p2"]')!;
    expect(other.className).not.toContain('has-playable');
    expect(other.getAttribute('role')).toBe('img');
  });

  it('a playable top card that is also clickable while the player has priority is flagged once, as playable (not also "to choose")', () => {
    const s = scenario(['Island', 'Forest'], { defs: [SEER], p1: { battlefield: ['Future Seer'], library: ['Forest'] } });
    const top = s.zones.library['p1']![0]!;
    const { container } = render(<GameBoard view={viewFor(s, 'p1')} legalActions={listLegalActions(s, 'p1')} interaction={{ onObjectClick: vi.fn(), selectable: [top] }} />);
    const pile = container.querySelector<HTMLElement>('.pile-library[data-player-id="p1"]')!;
    expect(pile.getAttribute('aria-label')).toMatch(/top card revealed to every player: Forest, playable$/);
    expect(pile.className).not.toContain('has-selectable');
    expect(within(pile).queryByText('to choose')).toBeNull();
  });

  it('CR 121.4, 704.5b: an empty library says so before a draw from it, for every player', () => {
    const s = scenario(['Island']);
    s.zones.library['p2'] = [];
    for (const who of ['p1', 'p2']) {
      const { container, unmount } = render(<GameBoard view={viewFor(s, who)} legalActions={[]} />);
      const pile = container.querySelector<HTMLElement>('.pile-library[data-player-id="p2"]')!;
      expect(pile.getAttribute('aria-label')).toBe('Library: 0 cards; empty: drawing a card from it loses the game');
      expect(within(pile).getByText('Empty')).toBeTruthy();
      expect(container.querySelector('.pile-library[data-player-id="p1"]')!.className).not.toContain('is-empty-library');
      unmount();
    }
  });
});

describe('exile viewer order', () => {
  it('the list says the card exiled last comes first; a face-down card stays a back for both players', () => {
    const s = scenario(['Island', 'Forest'], { p1: { exile: ['Forest', 'Island'] } });
    const forest = s.zones.exile.find((o) => s.objects[o]!.defId === 'Forest')!;
    s.objects[forest]!.faceDown = true;
    for (const who of ['p1', 'p2']) {
      const { unmount } = render(<GameBoard view={viewFor(s, who)} legalActions={[]} />);
      fireEvent.click(screen.getByRole('button', { name: /^Alice's exile: 2 cards$/ }));
      const dialog = screen.getByRole('dialog', { name: "Alice's exile" });
      expect(within(dialog).getByText('Most recently exiled first.')).toBeTruthy();
      const cards = [...dialog.querySelectorAll('[data-object-id]')];
      expect(cards.map((c) => c.getAttribute('data-face'))).toEqual(['up', 'down']);
      expect(dialog.textContent).not.toContain('Forest');
      unmount();
    }
  });
});

describe('opponent strip (focused layout)', () => {
  it('CR 115.1: a card to choose in an unfocused opponent\'s graveyard is counted on their strip', () => {
    const s = tableState(4);
    const v = structuredClone(viewOf(s, 'p1'));
    const { container: probe, unmount } = render(<GameBoard view={v} tableLayout="focused" />);
    const stripIds = [...probe.querySelectorAll('.opponent-strip')].map((e) => e.getAttribute('data-player-id')!);
    unmount();
    expect(stripIds.length).toBeGreaterThan(0);
    const who = stripIds[0]!;
    const card = Object.values(v.objects).find((o) => o.zone === 'battlefield' && o.owner === who)!;
    v.zones.battlefield = v.zones.battlefield.filter((o) => o !== card.id);
    v.zones.graveyard[who] = [card.id];
    v.objects[card.id] = { ...card, zone: 'graveyard' };
    const { container } = render(<GameBoard view={v} tableLayout="focused" interaction={{ selectable: [card.id], onObjectClick: () => {} }} />);
    const strip = container.querySelector<HTMLElement>(`.opponent-strip[data-player-id="${who}"]`)!;
    expect(within(strip).getByText('GY/Exile: 1 to choose')).toBeTruthy();
    for (const other of stripIds.slice(1)) expect(container.querySelector(`.opponent-strip[data-player-id="${other}"] .strip-pile-flag`)).toBeNull();
  });
});
