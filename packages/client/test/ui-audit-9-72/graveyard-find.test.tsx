/**
 * A big graveyard (CR 404) in the viewer: from eight cards up the viewer has a find box (by name or by type line) and a filter for the cards the player can
 * play or choose now, and says how many of the cards are shown; a small pile has neither. Real Oracle wordings, costs as printed.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { compileCard, listLegalActions, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { scenario } from '../prompts/harness';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Think Twice', 'Instant', 'Draw a card.\nFlashback {2}{U} (You may cast this card from your graveyard for its flashback cost. Then exile it.)', '{1}{U}'),
  card('Griselbrand', 'Legendary Creature — Demon', 'Flying, lifelink\nPay 7 life: Draw seven cards.', '{4}{B}{B}{B}{B}', ['7', '7']),
  card("Stitcher's Supplier", 'Creature — Zombie', "When this creature enters or dies, mill three cards.", '{B}', ['1', '1']),
  card('Reanimate', 'Sorcery', 'Put target creature card from a graveyard onto the battlefield under your control. You lose life equal to its mana value.', '{B}'),
];
const YARD = ['Think Twice', 'Griselbrand', "Stitcher's Supplier", 'Reanimate', 'Swamp', 'Swamp', "Stitcher's Supplier", 'Island', 'Reanimate'];
const start = (yard: string[]): GameState =>
  scenario(['Island', 'Swamp'], { defs: DEFS, p1: { battlefield: [...Array(3).fill('Island')], graveyard: yard, hand: [] } });

function openYard(s: GameState, count: number, flags = '') {
  render(<GameBoard view={viewFor(s, 'p1')} legalActions={listLegalActions(s, 'p1')} interaction={{ onObjectClick: () => {} }} />);
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Alice's graveyard: ${count} cards${flags}$`) }));
  return screen.getByRole('dialog', { name: "Alice's graveyard" });
}
const shownCards = (d: HTMLElement) => [...d.querySelectorAll('.zone-viewer-cards [data-object-id]')].map((e) => (e.getAttribute('aria-label') ?? '').replace(/ \(.*$/, '').replace(/, illustrated.*$/, ''));

describe('finding a card in a big graveyard', () => {
  it('a name finds every copy; the count says how many are shown', () => {
    const d = openYard(start(YARD), 9, ', 1 playable');
    expect(within(d).getByText('All 9 cards shown.')).toBeTruthy();
    fireEvent.change(within(d).getByRole('searchbox', { name: "Find a card in Alice's graveyard" }), { target: { value: 'stitch' } });
    expect(shownCards(d)).toEqual(["Stitcher's Supplier", "Stitcher's Supplier"]);
    expect(within(d).getByText('Showing 2 of 9 cards.')).toBeTruthy();
  });

  it('a type finds by the type line (creature, land), and nothing found says so', () => {
    const d = openYard(start(YARD), 9, ', 1 playable');
    const box = within(d).getByRole('searchbox');
    fireEvent.change(box, { target: { value: 'Creature' } });
    expect(shownCards(d).sort()).toEqual(['Griselbrand', "Stitcher's Supplier", "Stitcher's Supplier"]);
    fireEvent.change(box, { target: { value: 'demon' } });
    expect(shownCards(d)).toEqual(['Griselbrand']);
    fireEvent.change(box, { target: { value: 'zzz' } });
    expect(within(d).getByText('No card here matches.')).toBeTruthy();
  });

  it('"Only cards you can play or choose now" leaves the castable flashback card', () => {
    const d = openYard(start(YARD), 9, ', 1 playable');
    const only = within(d).getByRole('button', { name: 'Only cards you can play or choose now (1)' });
    expect(only.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(only);
    expect(only.getAttribute('aria-pressed')).toBe('true');
    expect(shownCards(d)).toEqual(['Think Twice']);
  });

  it('a small graveyard has no find box', () => {
    const d = openYard(start(['Griselbrand', 'Swamp', 'Island']), 3);
    expect(within(d).queryByRole('searchbox')).toBeNull();
    expect(shownCards(d)).toHaveLength(3);
  });
});
