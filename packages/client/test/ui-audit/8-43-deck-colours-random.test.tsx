/**
 * Deck colors and "Random deck": the chosen deck on New game shows the deck's colors as lettered mana circles named in words; the deck picker offers
 * "Random deck" (and "Random <format> deck"), which keeps the deck hidden until the game starts.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { CardDef } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { NavProvider, useNav } from '../../src/app/nav';
import { drawDeck, NewGameScreen, randomDeckPool, type GameSetup } from '../../src/game/NewGameScreen';
import type { GameDeck, GameServices } from '../../src/game/services';
import { SettingsStore } from '../../src/settings/settings';
import { FIXTURE_DEFS, memoryStorage } from '../game-fixtures';

const defs: Record<string, CardDef> = Object.fromEntries(FIXTURE_DEFS.map((d) => [d.name, d]));
const red: GameDeck = { id: 'saved:red', name: 'My red deck', deck: { main: [{ name: 'Mountain', count: 20 }, { name: 'Test Shock', count: 20 }], sideboard: [] } };
const green: GameDeck = { id: 'saved:green', name: 'My green deck', format: 'standard', deck: { main: [{ name: 'Forest', count: 20 }, { name: 'Test Bear', count: 20 }], sideboard: [] } };

function services(seed = '00000001'): GameServices {
  return {
    listDecks: async () => [red, green],
    validateDeck: async (_deck, format) => ({ format, checkedAs: format, valid: true, status: 'legal', problems: [] }),
    compileDefs: async (names) => ({ defs: Object.fromEntries(names.map((n) => [n, defs[n]!])), failed: [], compilerVersion: 'test' }),
    newSeed: () => seed,
    deckColors: async (deck) => (deck.main.some((e) => e.name === 'Test Shock') ? ['R'] : ['G']),
  };
}

function renderNewGame(svc: GameServices) {
  const seen: { setup?: GameSetup } = {};
  function Shell() {
    const { route } = useNav();
    if (route.screen === 'newGame') return <NewGameScreen services={svc} settings={new SettingsStore(memoryStorage())} />;
    if (route.screen === 'game') seen.setup = route.setup;
    return <p data-testid="route">{route.screen}</p>;
  }
  render(
    <NavProvider initial={{ screen: 'newGame' }}>
      <Shell />
    </NavProvider>,
  );
  return seen;
}

const seat = async (n: number) => within(await screen.findByRole('region', { name: `Player ${n}` }));

describe('deck colors and random decks', () => {
  it('the chosen deck shows its colors as mana circles with their names in words', async () => {
    renderNewGame(services());
    const p1 = await seat(1);
    fireEvent.change(p1.getByRole('combobox', { name: 'Deck' }), { target: { value: red.id } });
    const marks = await p1.findByRole('img', { name: 'Colors: Red' });
    expect(marks.textContent).toBe('R');
  });

  it('"Random deck" keeps the deck hidden on New game and names it, picked at random, on the name plate once the game starts', async () => {
    const seen = renderNewGame(services('00000001'));
    const p1 = await seat(1);
    fireEvent.change(p1.getByRole('combobox', { name: 'Deck' }), { target: { value: red.id } });
    const p2 = await seat(2);
    const picker = p2.getByRole('combobox', { name: 'Deck' }) as HTMLSelectElement;
    expect([...picker.options].map((o) => o.text)).toContain('Random deck');
    fireEvent.change(picker, { target: { value: 'random:any' } });
    expect(picker.value).toBe('random:any');
    expect(p2.getByText('Random deck', { selector: '.new-game-preview-name' })).toBeTruthy();
    expect(p2.queryByText('My green deck', { selector: '.new-game-preview-name' })).toBeNull();
    expect(p2.queryByText('My red deck', { selector: '.new-game-preview-name' })).toBeNull();
    await p2.findByText(/The deck picked at random is legal in this format/);
    const start = screen.getByRole('button', { name: 'Play vs computer' }) as HTMLButtonElement;
    await waitFor(() => expect(start.disabled).toBe(false));
    fireEvent.click(start);
    await screen.findByTestId('route');
    // Seed 1 of a two-deck pool draws the second deck.
    expect(seen.setup?.deckNames).toEqual(['My red deck', 'My green deck']);
    expect(seen.setup?.seats[1]?.random).toBe('any');
    expect(seen.setup?.deckColors).toEqual([['R'], ['G']]);
  });

  it('"Random <format> deck" draws only decks built for the chosen format', () => {
    expect(randomDeckPool([red, green], 'standard', 'format').map((d) => d.id)).toEqual([green.id]);
    expect(randomDeckPool([red, green], 'standard', 'any').map((d) => d.id)).toEqual([red.id, green.id]);
    expect(drawDeck([], '00000000')).toBeNull();
    expect(drawDeck([red, green], '00000002')?.id).toBe(red.id);
  });
});
