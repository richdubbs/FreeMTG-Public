/** A deck search that finds nothing for a misspelt name offers the close names; choosing one searches for it. */
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { SearchResponse } from '@openmtg/server/api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavProvider } from '../src/app/nav';
import { DecksProvider } from '../src/decks/context';
import { DeckbuilderScreen } from '../src/decks/DeckbuilderScreen';
import { MemoryDeckStore } from '../src/decks/store';
import { byName, deckFixture, fakeServer } from './decks-fixtures';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('deckbuilder search: did you mean', () => {
  it('shows the suggested names under "No cards found." and searches the one chosen', async () => {
    const fetchMock = fakeServer({
      search: (p): SearchResponse =>
        p.get('q') === 'Lightning Bolt'
          ? { cards: [byName.get('Lightning Bolt')!], page: 1, pageSize: 20, total: 1 }
          : { cards: [], page: 1, pageSize: 20, total: 0, suggestions: ['Lightning Bolt', 'Lightning Wolf'] },
    });
    const deck = deckFixture();
    render(
      <DecksProvider store={new MemoryDeckStore([deck])} showScryfallImages={false}>
        <NavProvider>
          <DeckbuilderScreen deckId={deck.id} now={() => '2026-10-12T12:00:00.000Z'} validateDelayMs={0} autoSearch={false} />
        </NavProvider>
      </DecksProvider>,
    );
    await screen.findByDisplayValue('Gruul Test');
    const s = screen.getByRole('region', { name: 'Card search' });
    fireEvent.change(within(s).getByLabelText('Name or rules text'), { target: { value: 'Lightnig Bolt' } });
    fireEvent.click(within(s).getByRole('button', { name: 'Search' }));
    expect(await within(s).findByText(/^No cards found/)).toBeTruthy();
    expect(within(s).getByText(/Did you mean/)).toBeTruthy();
    fireEvent.click(within(s).getByRole('button', { name: 'Lightning Bolt' }));
    expect((within(s).getByLabelText('Name or rules text') as HTMLInputElement).value).toBe('Lightning Bolt');
    const results = await within(s).findByRole('list', { name: 'Search results' });
    expect(within(results).getAllByRole('listitem').map((li) => li.getAttribute('aria-label'))).toEqual(['Lightning Bolt']);
    expect(within(s).queryByText(/Did you mean/)).toBeNull();
    const calls = fetchMock.mock.calls.map(([u]) => String(u)).filter((u) => u.startsWith('/api/cards/search'));
    expect(new URL(calls.at(-1)!, 'http://x').searchParams.get('q')).toBe('Lightning Bolt');
  });
});
