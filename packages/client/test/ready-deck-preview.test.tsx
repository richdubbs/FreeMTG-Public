/** Built-in decks on New game: find one by name, commander, set or color; see its colors, commander and cards; copy it into your own decks. */
import { act as reactAct, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NavProvider } from '../src/app/nav';
import { MemoryDeckStore } from '../src/decks/store';
import { NewGameScreen } from '../src/game/NewGameScreen';
import { colorWords } from '../src/game/ReadyDeckCards';
import { preconDeck } from '../src/game/precons';
import { copyToLibrary, type GameDeck, type GameServices } from '../src/game/services';
import { SettingsStore } from '../src/settings/settings';
import { memoryStorage } from './game-fixtures';

const angels = preconDeck({
  id: 'precon:angels', name: 'Calling All Angels', set: 'FDC', released: '2026-10-02', colors: 'W',
  commander: [[1, 'Giada, Font of Hope']], main: [[1, 'Lyra Dawnbringer'], [98, 'Plains']],
});
const zombies = preconDeck({
  id: 'precon:zombies', name: 'Wretched Ranks', set: 'FDC', released: '2026-10-02', colors: 'UB',
  commander: [[1, 'Ghoulcaller Gisa']], main: [[99, 'Swamp']],
});
const mine: GameDeck = { id: 'saved:mine', name: 'My deck', deck: { main: [{ name: 'Forest', count: 60 }], sideboard: [] } };

function open(store: MemoryDeckStore) {
  const services: GameServices = {
    listDecks: async () => [mine, angels, zombies],
    validateDeck: async (_d, format) => ({ format, checkedAs: format, valid: true, status: 'legal', problems: [] }),
    compileDefs: async () => ({ defs: {}, failed: [], compilerVersion: 'test' }),
    newSeed: () => 'seed',
    copyDeck: (d) => copyToLibrary(d, store, '2026-11-17T00:00:00.000Z'),
  };
  render(
    <NavProvider initial={{ screen: 'newGame' }}>
      <NewGameScreen services={services} settings={new SettingsStore(memoryStorage())} />
    </NavProvider>,
  );
}

const player1 = () => within(screen.getByRole('region', { name: 'Player 1' }));
const deckNames = () => (player1().getByRole('combobox', { name: 'Deck' }) as HTMLSelectElement).querySelectorAll('option:not([value=""]):not([value^="random:"])');

describe('ready-made decks on New game', () => {
  it('the Find box keeps the decks matching a name, commander, set or color, and says when nothing matches', async () => {
    open(new MemoryDeckStore());
    await screen.findByRole('region', { name: 'Player 1' });
    const find = player1().getByRole('searchbox', { name: 'Find' });
    expect(deckNames().length).toBe(3);
    fireEvent.change(find, { target: { value: 'gisa' } });
    expect([...deckNames()].map((o) => o.textContent)).toEqual(['Wretched Ranks (FDC 2026) · Ghoulcaller Gisa']);
    fireEvent.change(find, { target: { value: 'white' } });
    expect([...deckNames()].map((o) => o.textContent)).toEqual(['Calling All Angels (FDC 2026) · Giada, Font of Hope']);
    fireEvent.change(find, { target: { value: 'nothing like this' } });
    expect(player1().getByText('No deck matches “nothing like this”.')).toBeTruthy();
  });

  it('a chosen precon shows its colors, commander and every card, and copies into your decks', async () => {
    const store = new MemoryDeckStore();
    open(store);
    await screen.findByRole('region', { name: 'Player 1' });
    await reactAct(async () => {
      fireEvent.change(player1().getByRole('combobox', { name: 'Deck' }), { target: { value: angels.id } });
    });
    expect(player1().getByText('Colors: White')).toBeTruthy();
    expect(player1().getByText('Commander: Giada, Font of Hope')).toBeTruthy();
    fireEvent.click(player1().getByText('See the cards (100)'));
    expect(within(player1().getByRole('list', { name: 'Main deck' })).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['1 Lyra Dawnbringer', '98 Plains']);
    await reactAct(async () => {
      fireEvent.click(player1().getByRole('button', { name: 'Copy to your decks' }));
    });
    expect(await player1().findByText('Saved in your decks as “Calling All Angels (FDC 2026)”. Change it on the Decks screen.')).toBeTruthy();
    const saved = await store.list();
    expect(saved.map((d) => [d.name, d.format, d.commander[0]?.name, d.main.length])).toEqual([['Calling All Angels (FDC 2026)', 'commander', 'Giada, Font of Hope', 2]]);
    expect(await copyToLibrary(angels, store)).toBe('Calling All Angels (FDC 2026) (2)');
  });

  it('a saved deck shows no card list or copy button; color letters read as words', async () => {
    open(new MemoryDeckStore());
    await screen.findByRole('region', { name: 'Player 1' });
    await reactAct(async () => {
      fireEvent.change(player1().getByRole('combobox', { name: 'Deck' }), { target: { value: mine.id } });
    });
    expect(player1().queryByText(/See the cards/)).toBeNull();
    expect(player1().queryByRole('button', { name: 'Copy to your decks' })).toBeNull();
    expect([colorWords('UB'), colorWords('WUBRG'), colorWords('C')]).toEqual(['Blue and black', 'White, blue, black, red and green', 'Colorless']);
  });
});
