/** New game starts from what this player last started a game with ("Last used"): format, number of players, who plays each seat, their decks. */
import { act as reactAct, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { CardDef } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { NavProvider, useNav, type Route } from '../src/app/nav';
import { NewGameScreen } from '../src/game/NewGameScreen';
import type { GameDeck, GameServices } from '../src/game/services';
import { SettingsStore, sanitizeSettings } from '../src/settings/settings';
import { FIXTURE_DEFS, memoryStorage } from './game-fixtures';

const DEFS: Record<string, CardDef> = Object.fromEntries(FIXTURE_DEFS.map((d) => [d.name, d]));
const red: GameDeck = { id: 'saved:red', name: 'My red deck', deck: { main: [{ name: 'Mountain', count: 20 }, { name: 'Test Shock', count: 20 }], sideboard: [] } };
const green: GameDeck = { id: 'saved:green', name: 'My green deck', deck: { main: [{ name: 'Forest', count: 20 }, { name: 'Test Bear', count: 20 }], sideboard: [] } };

function servicesWith(illegal: readonly string[] = []): GameServices {
  return {
    listDecks: async () => [red, green],
    validateDeck: async (deck, format) =>
      illegal.includes(deck.main[0]!.name)
        ? { format, checkedAs: format, valid: false, status: 'illegal', problems: [{ kind: 'banned', severity: 'error', message: 'Banned.', rules: [] }] as never }
        : { format, checkedAs: format, valid: true, status: 'legal', problems: [] },
    compileDefs: async (names) => ({ defs: Object.fromEntries(names.map((n) => [n, DEFS[n]!])), failed: [], compilerVersion: 'test' }),
    newSeed: () => 'seed-1',
  };
}

function Shell({ settings, services, deckId }: { settings: SettingsStore; services: GameServices; deckId?: string }) {
  const { route } = useNav();
  if (route.screen === 'newGame') return <NewGameScreen services={services} settings={settings} {...(deckId ? { deckId } : {})} />;
  return <p data-testid="route">{route.screen}</p>;
}

const player = (n: number) => within(screen.getByRole('region', { name: `Player ${n}` }));
const deckOf = (n: number) => (player(n).getByRole('combobox', { name: 'Deck' }) as HTMLSelectElement).value;
const formatBox = () => screen.getByRole('combobox', { name: /^Format/ }) as HTMLSelectElement;

async function open(settings: SettingsStore, services = servicesWith(), deckId?: string) {
  const initial: Route = { screen: 'newGame' };
  render(
    <NavProvider initial={initial}>
      <Shell settings={settings} services={services} {...(deckId ? { deckId } : {})} />
    </NavProvider>,
  );
  await screen.findByRole('region', { name: 'Player 1' });
  await reactAct(async () => {});
}

function fresh(): SettingsStore {
  const settings = new SettingsStore(memoryStorage());
  settings.update({ playerNames: ['Ann', 'Ben', 'Cat', 'Dan'] });
  return settings;
}

afterEach(() => cleanup());

describe('New game remembers your last choices', () => {
  it('the first visit is unchanged: no "Last used", no deck chosen, Casual, two players against the computer', async () => {
    await open(fresh());
    expect(screen.queryByText('Last used')).toBeNull();
    expect(deckOf(1)).toBe('');
    expect(deckOf(2)).toBe('');
    expect(formatBox().value).toBe('casual');
    expect(screen.getAllByRole('region', { name: /^Player / })).toHaveLength(2);
  });

  it('after a game, the next New game has the same format, opponent and decks, and says "Last used"', async () => {
    const settings = fresh();
    await open(settings);
    await reactAct(async () => {
      fireEvent.change(formatBox(), { target: { value: 'modern' } });
      fireEvent.change(player(1).getByRole('combobox', { name: 'Deck' }), { target: { value: red.id } });
      fireEvent.change(player(2).getByRole('combobox', { name: 'Deck' }), { target: { value: green.id } });
    });
    const go = screen.getByRole('button', { name: 'Play vs computer' }) as HTMLButtonElement;
    await waitFor(() => expect(go.disabled).toBe(false));
    await reactAct(async () => {
      fireEvent.click(go);
    });
    expect(screen.getByTestId('route').textContent).toBe('game');
    cleanup();

    await open(settings);
    await waitFor(() => expect(deckOf(1)).toBe(red.id));
    expect(deckOf(2)).toBe(green.id);
    expect(formatBox().value).toBe('modern');
    expect((player(2).getByRole('radio', { name: 'The computer' }) as HTMLInputElement).checked).toBe(true);
    expect((player(2).getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe('Computer');
    const status = screen.getByText(/Modern, 2 players, against the computer, your deck "My red deck"\./);
    expect(status.textContent).toContain('Change anything below.');
    // One tag on the summary, one by the format, one by each deck.
    expect(screen.getAllByText('Last used')).toHaveLength(4);
    // Changing the deck takes its tag away.
    await reactAct(async () => {
      fireEvent.change(player(1).getByRole('combobox', { name: 'Deck' }), { target: { value: green.id } });
    });
    expect(player(1).queryByText('Last used')).toBeNull();
  });

  it('a deck that was deleted is not picked, and the screen says why', async () => {
    const settings = fresh();
    settings.update({ lastGames: { ann: { format: 'casual', seats: [{ by: 'person', deckId: 'saved:gone', deckName: 'Old deck' }, { by: 'computer', deckId: green.id, deckName: green.name }] } } });
    await open(settings);
    await screen.findByText(/"Old deck" is no longer in your decks\. Choose another deck\./);
    expect(deckOf(1)).toBe('');
    expect(deckOf(2)).toBe(green.id);
  });

  it('a deck the format no longer allows is not picked, and the screen says why', async () => {
    const settings = fresh();
    settings.update({ lastGames: { ann: { format: 'modern', seats: [{ by: 'person', deckId: red.id, deckName: red.name }, { by: 'computer', deckId: green.id, deckName: green.name }] } } });
    await open(settings, servicesWith(['Mountain']));
    await screen.findByText(/"My red deck" is no longer legal in Modern\. Choose another deck\./);
    expect(deckOf(1)).toBe('');
    expect(deckOf(2)).toBe(green.id);
    expect(formatBox().value).toBe('modern');
  });

  it('remembers the number of players and who plays each seat', async () => {
    const settings = fresh();
    settings.update({
      lastGames: {
        ann: { format: 'casual', seats: [{ by: 'person', deckId: red.id, deckName: red.name }, { by: 'person', deckId: green.id, deckName: green.name }, { by: 'computer', deckId: '', deckName: '' }] },
      },
    });
    await open(settings);
    await screen.findByText(/3 players, against 1 person and 1 computer player, your deck "My red deck"\./);
    expect(screen.getAllByRole('region', { name: /^Player / })).toHaveLength(3);
    expect((player(2).getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe('Ben');
    expect((player(3).getByRole('radio', { name: 'The computer' }) as HTMLInputElement).checked).toBe(true);
  });

  it('is kept per player: another player 1 name starts fresh', async () => {
    const settings = fresh();
    settings.update({ playerNames: ['Zoe', 'Ben', 'Cat', 'Dan'], lastGames: { ann: { format: 'modern', seats: [{ by: 'person', deckId: red.id, deckName: red.name }, { by: 'computer', deckId: '', deckName: '' }] } } });
    await open(settings);
    expect(screen.queryByText('Last used')).toBeNull();
    expect(formatBox().value).toBe('casual');
  });

  it('opened with a deck ("Play again", "Play this deck") uses that deck, not the last game', async () => {
    const settings = fresh();
    settings.update({ lastGames: { ann: { format: 'modern', seats: [{ by: 'person', deckId: red.id, deckName: red.name }, { by: 'computer', deckId: red.id, deckName: red.name }] } } });
    await open(settings, servicesWith(), green.id);
    await waitFor(() => expect(deckOf(1)).toBe(green.id));
    expect(deckOf(2)).toBe('');
    expect(screen.queryByText('Last used')).toBeNull();
  });

  it('stored choices that are not understood are dropped', () => {
    const s = sanitizeSettings({ lastGames: { ann: { format: 3, seats: [] }, ben: { format: 'casual', seats: [{ by: 'robot' }, { by: 'person' }] }, cat: { format: 'casual', seats: [{ by: 'person' }, { by: 'computer', deckId: 'x' }] } } });
    expect(Object.keys(s.lastGames)).toEqual(['cat']);
    expect(s.lastGames.cat!.seats[1]).toEqual({ by: 'computer', deckId: 'x', deckName: '' });
    expect(sanitizeSettings({ lastGames: 'x' }).lastGames).toEqual({});
  });
});
