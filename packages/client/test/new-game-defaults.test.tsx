/** New game's defaults: the second player is the computer, a person at this screen is one click away, and the screen says where the computer's speed is set. */
import { act as reactAct, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { CardDef } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { NavProvider, useNav } from '../src/app/nav';
import { NewGameScreen } from '../src/game/NewGameScreen';
import type { GameDeck, GameServices } from '../src/game/services';
import { SettingsStore } from '../src/settings/settings';
import { FIXTURE_DEFS, memoryStorage } from './game-fixtures';

const DEFS: Record<string, CardDef> = Object.fromEntries(FIXTURE_DEFS.map((d) => [d.name, d]));
const red: GameDeck = { id: 'saved:red', name: 'My red deck', deck: { main: [{ name: 'Mountain', count: 20 }, { name: 'Test Shock', count: 20 }], sideboard: [] } };
const green: GameDeck = { id: 'saved:green', name: 'My green deck', deck: { main: [{ name: 'Forest', count: 20 }, { name: 'Test Bear', count: 20 }], sideboard: [] } };
const services: GameServices = {
  listDecks: async () => [red, green],
  validateDeck: async (_deck, format) => ({ format, checkedAs: format, valid: true, status: 'legal', problems: [] }),
  compileDefs: async (names) => ({ defs: Object.fromEntries(names.map((n) => [n, DEFS[n]!])), failed: [], compilerVersion: 'test' }),
  newSeed: () => 'seed-1',
};

function Shell({ settings }: { settings: SettingsStore }) {
  const { route } = useNav();
  if (route.screen === 'newGame') return <NewGameScreen services={services} settings={settings} />;
  return <p data-testid="route">{route.screen}</p>;
}

const player = (n: 1 | 2) => within(screen.getByRole('region', { name: `Player ${n}` }));
const radio = (name: string) => player(2).getByRole('radio', { name }) as HTMLInputElement;
const name2 = () => (player(2).getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value;
const SPEED_NOTE = "The computer's speed: Settings, Animation speed.";

async function open() {
  const settings = new SettingsStore(memoryStorage());
  settings.update({ playerNames: ['Ann', 'Ben', 'Player 3', 'Player 4'] });
  render(
    <NavProvider initial={{ screen: 'newGame' }}>
      <Shell settings={settings} />
    </NavProvider>,
  );
  await screen.findByRole('region', { name: 'Player 1' });
  await reactAct(async () => {
    fireEvent.change(player(1).getByRole('combobox', { name: 'Deck' }), { target: { value: red.id } });
    fireEvent.change(player(2).getByRole('combobox', { name: 'Deck' }), { target: { value: green.id } });
  });
  return settings;
}

describe('New game defaults', () => {
  it('the second player starts as the computer: named Computer, and the button says the game is against the computer', async () => {
    await open();
    expect(radio('The computer').checked).toBe(true);
    expect(radio('A person at this screen (hot-seat)').checked).toBe(false);
    expect(name2()).toBe('Computer');
    expect((player(1).getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe('Ann');
    const go = screen.getByRole('button', { name: 'Play vs computer' }) as HTMLButtonElement;
    await waitFor(() => expect(go.disabled).toBe(false));
    await reactAct(async () => {
      fireEvent.click(go);
    });
    expect(screen.getByTestId('route').textContent).toBe('game');
  });

  it('a person at this screen is one click away, with the name from Settings, and the button becomes Start game', async () => {
    await open();
    fireEvent.click(radio('A person at this screen (hot-seat)'));
    expect(name2()).toBe('Ben');
    expect(screen.getByRole('button', { name: 'Start game' })).toBeTruthy();
    fireEvent.click(radio('The computer'));
    expect(name2()).toBe('Computer');
  });

  it("says where the computer's speed is set while a computer plays, and not in a game between people", async () => {
    await open();
    expect(screen.getByText(SPEED_NOTE)).toBeTruthy();
    fireEvent.click(radio('A person at this screen (hot-seat)'));
    expect(screen.queryByText(SPEED_NOTE)).toBeNull();
  });

  it("a game against the computer does not keep 'Computer' as player 2's name for next time", async () => {
    const settings = await open();
    const go = screen.getByRole('button', { name: 'Play vs computer' }) as HTMLButtonElement;
    await waitFor(() => expect(go.disabled).toBe(false));
    await reactAct(async () => {
      fireEvent.click(go);
    });
    expect(settings.get().playerNames.slice(0, 2)).toEqual(['Ann', 'Ben']);
  });
});
