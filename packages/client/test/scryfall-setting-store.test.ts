/**
 * The Scryfall images setting connected to the page-wide settings store (main.tsx). Scryfall card images are disabled: whatever the store or the
 * Images screen asks for, the cards read the setting as off, and the stored record keeps it off.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { connectScryfallSetting, getShowScryfallImages, setShowScryfallImages } from '../src/images/settings';
import { scryfallSettingSource, SettingsStore, SETTINGS_KEY } from '../src/settings/settings';
import { memoryStorage } from './game-fixtures';

afterEach(() => connectScryfallSetting(null));

describe('Scryfall images setting backed by the settings store', () => {
  it('is off by default, stays off when asked to turn on, and a later save from the Settings screen keeps it off', () => {
    const storage = memoryStorage();
    const store = new SettingsStore(storage);
    connectScryfallSetting(scryfallSettingSource(store));
    expect(getShowScryfallImages()).toBe(false);

    setShowScryfallImages(true);
    expect(getShowScryfallImages()).toBe(false);

    store.update({ fullControl: true });
    expect(getShowScryfallImages()).toBe(false);
    expect(JSON.parse(storage.getItem(SETTINGS_KEY)!)).toMatchObject({ showScryfallImages: false, fullControl: true });
  });

  it('a change on the Settings screen never turns the images on for the cards', () => {
    const store = new SettingsStore(memoryStorage());
    connectScryfallSetting(scryfallSettingSource(store));
    store.update({ showScryfallImages: true });
    expect(getShowScryfallImages()).toBe(false);
  });
});
