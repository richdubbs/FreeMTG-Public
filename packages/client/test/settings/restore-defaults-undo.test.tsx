/** Settings' Restore defaults asks first, then shows (and has read out) a note with an Undo button for a little while. */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavProvider } from '../../src/app/nav';
import { DEFAULT_SETTINGS, loadSettings, resetSettingsStoreForTests, SettingsStore } from '../../src/settings/settings';
import { RESTORE_DEFAULTS_QUESTION, RESTORE_UNDO_MS, RESTORED_NOTE, SettingsScreen, UNDONE_NOTE } from '../../src/settings/SettingsScreen';
import { memoryStorage } from '../game-fixtures';

afterEach(() => {
  resetSettingsStoreForTests();
  vi.useRealTimers();
});

function show() {
  const storage = memoryStorage();
  const store = new SettingsStore(storage);
  store.update({ showScryfallImages: false, animationSpeed: 'slow', playerNames: ['Ann', 'Player 2', 'Player 3', 'Player 4'] });
  render(
    <NavProvider initial={{ screen: 'settings' }}>
      <SettingsScreen store={store} />
    </NavProvider>,
  );
  return { store, storage };
}

const status = () => screen.getByRole('status', { name: 'Restore defaults status' });
const press = () => fireEvent.click(screen.getByRole('button', { name: 'Restore defaults' }));
const dialog = () => screen.getByRole('alertdialog', { name: 'Restore defaults' });

describe('Restore defaults', () => {
  it('asks first in plain words, with the safe answer focused; keeping the settings changes nothing', () => {
    const { store } = show();
    press();
    expect(within(dialog()).getByText(RESTORE_DEFAULTS_QUESTION)).toBeTruthy();
    expect(RESTORE_DEFAULTS_QUESTION).toMatch(/decks and replays are not touched/);
    const keep = within(dialog()).getByRole('button', { name: 'Keep my settings' });
    expect(document.activeElement).toBe(keep);
    fireEvent.click(keep);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(store.get().animationSpeed).toBe('slow');
    expect(status().textContent).toBe('');
  });

  it('Escape closes the question without changing anything', () => {
    const { store } = show();
    press();
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(store.get().showScryfallImages).toBe(false);
  });

  it('after yes: the settings are reset and a note with Undo shows in a status region; Undo puts every setting back', () => {
    const { store, storage } = show();
    press();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Restore defaults' }));
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
    expect(within(status()).getByText(RESTORED_NOTE)).toBeTruthy();
    // The player name field shows the default name again.
    expect((screen.getByRole('textbox', { name: 'Player 1' }) as HTMLInputElement).value).toBe('Player 1');

    fireEvent.click(within(status()).getByRole('button', { name: 'Undo' }));
    expect(store.get().animationSpeed).toBe('slow');
    expect(loadSettings(storage).showScryfallImages).toBe(false);
    expect((screen.getByRole('textbox', { name: 'Player 1' }) as HTMLInputElement).value).toBe('Ann');
    expect(within(status()).getByText(UNDONE_NOTE)).toBeTruthy();
    expect(within(status()).queryByRole('button', { name: 'Undo' })).toBeNull();
    // The Undo button went away: the focus is on Restore defaults, not lost.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Restore defaults' }));
  });

  it('the Undo button goes after a little while, and when another setting is changed', () => {
    vi.useFakeTimers();
    const { store } = show();
    press();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Restore defaults' }));
    act(() => vi.advanceTimersByTime(RESTORE_UNDO_MS - 1000));
    expect(within(status()).getByRole('button', { name: 'Undo' })).toBeTruthy();
    act(() => vi.advanceTimersByTime(1000));
    expect(status().textContent).toBe('');

    store.update({ animationSpeed: 'slow' });
    press();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Restore defaults' }));
    expect(within(status()).getByRole('button', { name: 'Undo' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Fast' }));
    expect(status().textContent).toBe('');
    expect(store.get().animationSpeed).toBe('fast');
  });
});
