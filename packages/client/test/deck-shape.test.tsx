/** A deck's shape at a glance (lands, creatures, other spells, mana curve, colors) on New game and for the ready-made decks on the Decks screen. */
import { act as reactAct, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { CardSummary } from '@openmtg/server/api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavProvider } from '../src/app/nav';
import { DecksProvider } from '../src/decks/context';
import { DecksScreen } from '../src/decks/DecksScreen';
import { DeckShape } from '../src/decks/DeckShape';
import { deckStats } from '../src/decks/stats';
import { MemoryDeckStore } from '../src/decks/store';
import { NewGameScreen } from '../src/game/NewGameScreen';
import type { GameDeck, GameServices } from '../src/game/services';
import { SettingsStore } from '../src/settings/settings';
import { CARDS, fakeServer } from './decks-fixtures';
import { memoryStorage } from './game-fixtures';

afterEach(() => vi.unstubAllGlobals());

const byName = new Map(CARDS.map((c) => [c.name, c]));
const gruul: GameDeck = {
  id: 'practice:gruul',
  name: 'Practice: Gruul',
  builtIn: true,
  deck: {
    main: [
      { name: 'Lightning Bolt', count: 4 },
      { name: 'Grizzly Bears', count: 4 },
      { name: 'Krenko, Mob Boss', count: 2 },
      { name: 'Mountain', count: 10 },
    ],
    sideboard: [],
  },
};
const cardsOf = async (): Promise<ReadonlyMap<string, CardSummary>> => byName;

const curve = (root: HTMLElement) => within(root).getAllByRole('listitem').map((li) => li.getAttribute('aria-label'));

describe('deck shape', () => {
  it('prints lands, creatures, other spells, the count at each cost and the colors’ share', () => {
    render(<DeckShape stats={deckStats(gruul.deck, byName)} />);
    const shape = screen.getByRole('group', { name: 'Deck shape' });
    expect(within(shape).getByText('Lands 10 · Creatures 6 · Other spells 4')).toBeTruthy();
    expect(curve(within(shape).getByRole('list'))).toEqual([
      'Cost 1 or less: 4 cards', 'Cost 2: 4 cards', 'Cost 3: 0 cards', 'Cost 4: 2 cards', 'Cost 5: 0 cards', 'Cost 6 or more: 0 cards',
    ]);
    // The numbers are on the page, not only in labels.
    expect(within(shape).getAllByText('4')).toHaveLength(3);
    expect(within(shape).getByText('Colors: Red 67% · Green 33%')).toBeTruthy();
  });

  it('shows under the chosen deck on New game', async () => {
    const services: GameServices = {
      listDecks: async () => [gruul],
      validateDeck: async (_d, format) => ({ format, checkedAs: format, valid: true, status: 'legal', problems: [] }),
      compileDefs: async () => ({ defs: {}, failed: [], compilerVersion: 'test' }),
      newSeed: () => 'seed',
      deckCards: cardsOf,
    };
    render(
      <NavProvider initial={{ screen: 'newGame' }}>
        <NewGameScreen services={services} settings={new SettingsStore(memoryStorage())} />
      </NavProvider>,
    );
    const player1 = within(await screen.findByRole('region', { name: 'Player 1' }));
    await reactAct(async () => {
      fireEvent.change(player1.getByRole('combobox', { name: 'Deck' }), { target: { value: gruul.id } });
    });
    expect(await player1.findByText('Lands 10 · Creatures 6 · Other spells 4')).toBeTruthy();
    expect(player1.getByText('Colors: Red 67% · Green 33%')).toBeTruthy();
  });

  it('the Decks screen opens the ready-made decks: shape, cards, copy into your decks, play', async () => {
    fakeServer();
    const store = new MemoryDeckStore();
    render(
      <DecksProvider store={store}>
        <NavProvider initial={{ screen: 'decks' }}>
          <DecksScreen readyDecks={async () => [gruul]} />
        </NavProvider>
      </DecksProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Ready-made decks' }));
    const panel = within(await screen.findByRole('region', { name: 'Ready-made decks' }));
    const pick = await panel.findByRole('combobox', { name: 'Deck' });
    expect(panel.getByText('Choose one of 1 decks…')).toBeTruthy();
    fireEvent.change(pick, { target: { value: gruul.id } });
    expect(await panel.findByText('Lands 10 · Creatures 6 · Other spells 4')).toBeTruthy();
    expect(panel.getByText('See the cards (20)')).toBeTruthy();
    await reactAct(async () => {
      fireEvent.click(panel.getByRole('button', { name: 'Copy to your decks' }));
    });
    expect(await panel.findByText('Saved in your decks as “Practice: Gruul”. Change it on the Decks screen.')).toBeTruthy();
    await waitFor(async () => expect((await store.list()).map((d) => d.name)).toEqual(['Practice: Gruul']));
    expect(within(await screen.findByRole('list', { name: 'Your decks' })).getByRole('listitem', { name: 'Practice: Gruul' })).toBeTruthy();
    fireEvent.click(panel.getByRole('button', { name: 'Play it' }));
    await waitFor(() => expect(window.location.hash).toMatch(/new|play/i));
  });
});
