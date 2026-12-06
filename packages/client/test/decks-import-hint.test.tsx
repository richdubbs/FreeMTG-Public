/**
 * Deck import: a list that gives no cards, or one pasted as a spreadsheet (comma-separated rows), says what a readable list looks like.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ResolveResponse } from '@openmtg/server/api';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App, preloadScreens } from '../src/app/App';
import { DecksProvider } from '../src/decks/context';
import { LIST_SHAPE_HINT, looksLikeSpreadsheetRow } from '../src/decks/ImportPanel';
import { MemoryDeckStore } from '../src/decks/store';
import { fakeServer } from './decks-fixtures';

beforeAll(() => preloadScreens(), 120_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

const unknown = (name: string, line: number, suggestions: string[] = []): ResolveResponse['unknown'][number] => ({ section: 'main', name, count: 1, line, suggestions });

async function importText(text: string, res: ResolveResponse) {
  fakeServer({ resolve: () => res });
  render(
    <DecksProvider store={new MemoryDeckStore()}>
      <App initial={{ screen: 'decks' }} />
    </DecksProvider>,
  );
  await screen.findByRole('heading', { level: 1, name: 'Decks' });
  fireEvent.click(screen.getByRole('button', { name: 'Import' }));
  fireEvent.change(screen.getByLabelText('Decklist or deck link'), { target: { value: text } });
  fireEvent.click(within(screen.getByRole('region', { name: 'Import a deck' })).getByRole('button', { name: 'Import deck' }));
  return screen.findByRole('region', { name: 'Import review' });
}

describe('import: how a list should look', () => {
  it('a list with no card found says how to write one', async () => {
    const review = await importText('Hello there\nmy deck is cool', { cards: [], unknown: [unknown('Hello there', 1), unknown('my deck is cool', 2)], errors: [], links: [], ignored: 0 });
    expect(within(review).getByText('No cards were found in the list.')).toBeTruthy();
    expect(within(review).getByText(LIST_SHAPE_HINT)).toBeTruthy();
  });

  it('spreadsheet rows get the hint even when some cards were found', async () => {
    const review = await importText('20 Mountain\n4,Lightning Bolt,M10', {
      cards: [{ section: 'main', count: 20, name: 'Mountain', oracleId: 'oid-mountain', automation: 'full' }],
      unknown: [unknown('4,Lightning Bolt,M10', 2, ['Lightning Bolt'])],
      errors: [],
      links: [],
      ignored: 0,
    });
    expect(within(review).getByRole('button', { name: 'Import the 20 cards found' })).toBeTruthy();
    expect(within(review).getByText(LIST_SHAPE_HINT)).toBeTruthy();
  });

  it('a misspelled name alone does not get the hint', async () => {
    const review = await importText('20 Mountain\n1 Krenko, Mob Bos', {
      cards: [{ section: 'main', count: 20, name: 'Mountain', oracleId: 'oid-mountain', automation: 'full' }],
      unknown: [unknown('Krenko, Mob Bos', 2, ['Krenko, Mob Boss'])],
      errors: [],
      links: [],
      ignored: 0,
    });
    expect(within(review).queryByText(LIST_SHAPE_HINT)).toBeNull();
  });

  it('tells spreadsheet rows from card names with commas', () => {
    expect(looksLikeSpreadsheetRow('4,Lightning Bolt,M10')).toBe(true);
    expect(looksLikeSpreadsheetRow('Count,Name,Edition')).toBe(true);
    expect(looksLikeSpreadsheetRow('Lightning Bolt,"M10"')).toBe(true);
    expect(looksLikeSpreadsheetRow('Krenko, Mob Boss')).toBe(false);
    expect(looksLikeSpreadsheetRow('Borrowing 100,000 Arrows')).toBe(false);
  });
});
