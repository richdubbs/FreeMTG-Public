/** The deck summary in the build view: lands, creatures, other spells, cards by mana value and colors in words, updated as cards are added or removed. */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavProvider } from '../src/app/nav';
import { DecksProvider } from '../src/decks/context';
import { DeckbuilderScreen } from '../src/decks/DeckbuilderScreen';
import { MemoryDeckStore } from '../src/decks/store';
import { deckFixture, fakeServer } from './decks-fixtures';

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderBuilder() {
  fakeServer({});
  const deck = deckFixture();
  render(
    <DecksProvider store={new MemoryDeckStore([deck])} showScryfallImages={false}>
      <NavProvider>
        <DeckbuilderScreen deckId={deck.id} now={() => '2026-10-12T12:00:00.000Z'} validateDelayMs={0} autoSearch={false} />
      </NavProvider>
    </DecksProvider>,
  );
}

const summary = () => screen.getByRole('region', { name: 'Deck summary' });
const lineWith = (head: string) => within(summary()).getByText(head).parentElement!.textContent;

describe('deckbuilder: deck summary while building', () => {
  it('shows lands, card kinds, mana values and colors in words, and follows removals', async () => {
    renderBuilder();
    await screen.findByDisplayValue('Gruul Test');
    await waitFor(() => expect(lineWith('Lands')).toBe('Lands 12Creatures 4Other spells 4Average mana value 1.5'));
    expect(lineWith('Cards by mana value')).toBe('Cards by mana value0-1: 42: 43: 04: 05: 06+: 0');
    expect(lineWith('Colors (cost symbols / lands that make it)')).toBe('Colors (cost symbols / lands that make it)Red 4 / 12Green 4 / 2');
    expect(within(summary()).queryByRole('note')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Remove one Stomping Ground' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove one Stomping Ground' }));
    await waitFor(() => expect(lineWith('Lands')).toContain('Lands 10'));
    expect(within(summary()).getByRole('note').textContent).toBe('No land makes Green yet.');

    fireEvent.click(within(summary()).getByRole('button', { name: 'More in Details' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Deck Details');
    const stats = screen.getByRole('region', { name: 'Deck statistics' });
    expect(within(stats).getByRole('columnheader', { name: 'Lands that make it' })).toBeTruthy();
    expect(within(within(stats).getByRole('row', { name: /Green/ })).getAllByRole('cell')[2]!.textContent).toBe('0 (none: add some)');
  });
});
