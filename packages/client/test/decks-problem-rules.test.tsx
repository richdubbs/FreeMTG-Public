/**
 * Deck problems are said in plain words: no rule numbers and not the card database's legality-list source, which is not words a player reads.
 */
import { render, screen, within } from '@testing-library/react';
import type { ValidateResponse } from '@openmtg/server/api';
import { describe, expect, it } from 'vitest';
import { shownRules } from '../src/decks/formats';
import { ValidationPanel } from '../src/decks/ValidationPanel';

const result: ValidateResponse = {
  format: 'modern',
  checkedAs: 'modern',
  valid: false,
  status: 'illegal',
  problems: [
    { kind: 'copies', severity: 'error', card: 'Ponder', message: '5 copies of Ponder; at most 4.', rules: ['CR 100.2a'] },
    { kind: 'banned', severity: 'error', card: 'Ponder', message: 'Ponder is banned in Modern.', rules: ['Scryfall legalities (modern: banned)'] },
    { kind: 'notLegal', severity: 'error', card: 'Ancestral Recall', message: 'Ancestral Recall is not legal in Modern.', rules: ['Scryfall legalities (modern: not_legal)'] },
  ],
} as ValidateResponse;

describe('deck problem rule cites', () => {
  it('shows no rule numbers and leaves out the legality-list source', () => {
    expect(shownRules(['CR 100.2a'])).toEqual([]);
    expect(shownRules(['Scryfall legalities (modern: not_legal)'])).toEqual([]);
    expect(shownRules(['Vintage restricted list (Scryfall legalities: vintage restricted)', 'CR 100.6'])).toEqual([]);
    expect(shownRules(["Seven Dwarves's Oracle text"])).toEqual([]);
  });

  it('the format check lists each problem in plain words', () => {
    render(<ValidationPanel state={{ status: 'done', result }} formatName="Modern" expanded />);
    const list = screen.getByRole('list', { name: 'Deck problems' });
    const lines = within(list).getAllByRole('listitem').map((li) => li.textContent?.trim());
    expect(lines).toEqual(['5 copies of Ponder; at most 4.', 'Ponder is banned in Modern.', 'Ancestral Recall is not legal in Modern.']);
    expect(list.textContent).not.toMatch(/Scryfall|not_legal|CR \d/);
  });
});
