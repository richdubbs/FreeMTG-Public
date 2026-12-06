/**
 * Every mana and rules-text symbol of the card pool gets a spoken name and the right colors wherever it is drawn: the card glyph (cards/mana.ts), the
 * board's small cost circles (ManaSymbols.tsx: far seats of the shared table, commander tax, mode costs), the mana pool and the game log.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { parseManaCost } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { ManaCostView } from '../../src/board/ManaSymbols';
import { glyphOf } from '../../src/cards';
import { ALICE, editable, playGame } from './fixtures';

// Every distinct {...} token in the mana costs and rules text of the cards in the game (Scryfall index, playtest and no-format joke cards left out).
const CARD_POOL_SYMBOLS = [
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '20',
  'W', 'U', 'B', 'R', 'G', 'C', 'X', 'Z', 'S', 'T', 'Q', 'E', 'P', 'H', 'CHAOS', 'TK',
  'W/U', 'W/B', 'U/B', 'U/R', 'B/R', 'B/G', 'R/G', 'R/W', 'G/W', 'G/U',
  '2/W', '2/U', '2/B', '2/R', '2/G', 'C/W', 'C/U', 'C/B', 'C/R', 'C/G',
  'W/P', 'U/P', 'B/P', 'R/P', 'G/P', 'G/W/P', 'R/G/P', 'R/W/P', 'G/U/P',
];

describe('symbol names', () => {
  it('names every symbol of the card pool in words, never as raw text', () => {
    for (const s of CARD_POOL_SYMBOLS) {
      const g = glyphOf(s);
      expect(g.name, s).not.toMatch(/^symbol |[{}]/);
      expect(g.label.length, s).toBeLessThanOrEqual(3);
    }
    expect(glyphOf('W/P').name).toBe('one white Phyrexian mana');
    expect(glyphOf('G/W/P').name).toBe('one green or white Phyrexian mana');
    expect(glyphOf('TK').name).toBe('one ticket');
  });
});

describe('board cost circles', () => {
  it('reads a cost aloud in words and keeps the cost text as data', () => {
    const { container } = render(<ManaCostView cost={parseManaCost('{1}{G/W}{W/P}')} />);
    const cost = container.querySelector('.board-mana-cost')!;
    expect(cost.getAttribute('aria-label')).toBe('1 generic mana, one green or white mana, one white Phyrexian mana');
    expect(cost.getAttribute('data-cost')).toBe('{1}{G/W}{W/P}');
    const titles = [...container.querySelectorAll('.board-mana-glyph')].map((e) => e.getAttribute('title'));
    expect(titles).toEqual(['1 generic mana', 'one green or white mana', 'one white Phyrexian mana']);
  });

  it('splits a hybrid between its own two colors, not white and green for every pair', () => {
    const { container } = render(<ManaCostView cost={parseManaCost('{U/B}{R/G/P}{G}')} />);
    const [ub, rg, g] = [...container.querySelectorAll<HTMLElement>('.board-mana-glyph')];
    expect(ub!.style.background).toContain('var(--mana-u)');
    expect(ub!.style.background).toContain('var(--mana-b)');
    expect(rg!.style.background).toContain('var(--mana-r)');
    expect(rg!.style.background).toContain('var(--mana-g)');
    expect(g!.style.background).toBe('');
  });
});

describe('mana pool and log', () => {
  const game = playGame(8);
  const last = game.captured[game.captured.length - 1]!;

  it('names pool mana in words', () => {
    const v = editable(last.view);
    v.players.find((p) => p.id === ALICE)!.manaPool = [{ type: 'U' }, { type: 'U' }, { type: 'C' }];
    render(<GameBoard view={v} />);
    const pool = screen.getByRole('list', { name: "Alice's mana pool" });
    expect(pool.querySelector('[aria-label="2 blue mana"]')).not.toBeNull();
    expect(pool.querySelector('[aria-label="1 colorless mana"]')).not.toBeNull();
  });

  it('draws the symbols of a log line as glyphs, not as raw {G/W} text', () => {
    const v = editable(last.view);
    v.log = [...v.log, { seq: 99999, turn: 8, text: 'Alice pays {1}{G/W}{W/P} with {G}{W} and 2 life.' }];
    const { container } = render(<GameBoard view={v} />);
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    const line = container.querySelector('.game-log [data-seq="99999"] .log-text')!;
    expect(line.textContent).not.toMatch(/[{}]/);
    const names = [...line.querySelectorAll('.mana-glyph')].map((e) => e.getAttribute('aria-label'));
    expect(names).toEqual(['1 generic mana', 'one green or white mana', 'one white Phyrexian mana', 'one green mana', 'one white mana']);
  });
});
