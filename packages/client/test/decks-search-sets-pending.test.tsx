/** A search whose text names a set still loading on the server (setsPending) shows the name matches with "Searching sets…" and asks again. */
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

describe('deckbuilder search: set lists still loading', () => {
  it('shows the first answer with "Searching sets…", then the full answer from the next ask', async () => {
    let asks = 0;
    const fetchMock = fakeServer({
      search: (): SearchResponse => {
        asks += 1;
        return asks === 1
          ? { cards: [byName.get('Lightning Bolt')!], page: 1, pageSize: 20, total: 1, setsPending: true }
          : { cards: [byName.get('Lightning Bolt')!, byName.get('Grizzly Bears')!], page: 1, pageSize: 20, total: 2 };
      },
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
    fireEvent.change(within(s).getByLabelText('Name or rules text'), { target: { value: 'Dominaria' } });
    fireEvent.click(within(s).getByRole('button', { name: 'Search' }));
    expect(await within(s).findByText('1 card')).toBeTruthy();
    expect(within(s).getAllByRole('status').map((e) => e.textContent)).toContain('Searching sets…');
    expect(await within(s).findByText('2 cards', {}, { timeout: 3000 })).toBeTruthy();
    expect(within(s).queryByText('Searching sets…')).toBeNull();
    const calls = fetchMock.mock.calls.map(([u]) => String(u)).filter((u) => u.startsWith('/api/cards/search'));
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]!, 'http://x').searchParams.get('q')).toBe('Dominaria');
  });
});
