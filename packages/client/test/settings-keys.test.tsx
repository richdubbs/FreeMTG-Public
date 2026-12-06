/** The Settings screen lists the game's keys, since the buttons' own key hints are hover text the app never shows. */
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NavProvider } from '../src/app/nav';
import { everyKey } from '../src/game/keyList';
import { SettingsScreen } from '../src/settings/SettingsScreen';
import { SettingsStore, resetSettingsStoreForTests } from '../src/settings/settings';
import { memoryStorage } from './game-fixtures';

afterEach(() => resetSettingsStoreForTests());

describe('Settings: Keyboard', () => {
  it('shows every key of the list, with Space, Esc, H and Z', () => {
    render(
      <NavProvider initial={{ screen: 'settings' }}>
        <SettingsScreen store={new SettingsStore(memoryStorage())} />
      </NavProvider>,
    );
    const section = screen.getByRole('region', { name: 'Keyboard' });
    const groups = everyKey();
    for (const g of groups) {
      expect(within(section).getByRole('heading', { name: g.title })).toBeTruthy();
      for (const k of g.entries) expect(within(section).getAllByText(k.does).length).toBeGreaterThan(0);
    }
    const keys = groups.flatMap((g) => g.entries.map((e) => e.keys));
    expect(keys).toEqual(expect.arrayContaining(['Space', 'Esc', 'H', 'Z', '?']));
    // the same list as the game screen's: every group of every kind of game is here
    expect(groups.map((g) => g.title)).toEqual(['Playing', 'Cards and buttons', 'Shared table (three or four players)', 'Replay', 'The list of keys, on the game screen']);
  });
});
