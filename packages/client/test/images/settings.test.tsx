/**
 * Scryfall card images are turned off across the app: whatever an older settings record or a connected store says, the cards never ask
 * Scryfall for pictures, and the setter writes nothing.
 */
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { connectScryfallSetting, getShowScryfallImages, setShowScryfallImages, SETTINGS_KEY, useShowScryfallImages } from '../../src/images/settings';

function Probe() {
  const [on] = useShowScryfallImages();
  return <p>{on ? 'on' : 'off'}</p>;
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  connectScryfallSetting(null);
  localStorage.clear();
});

describe('Scryfall card images stay off', () => {
  it('reads off with no record, with an old record that turned them on, and with an unreadable record', () => {
    expect(getShowScryfallImages()).toBe(false);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ showScryfallImages: true, scryfallDefaultOn: true }));
    expect(getShowScryfallImages()).toBe(false);
    localStorage.setItem(SETTINGS_KEY, 'not json');
    expect(getShowScryfallImages()).toBe(false);
  });

  it('the setter leaves the shared settings record as it was', () => {
    expect(SETTINGS_KEY).toBe('openmtg.settings.v1');
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ fullControl: true, playerNames: ['Ann', 'Bo'] }));
    setShowScryfallImages(true);
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toEqual({ fullControl: true, playerNames: ['Ann', 'Bo'] });
    expect(Object.keys(localStorage)).toEqual([SETTINGS_KEY]);
  });

  it('a connected settings store that says on does not turn the cards on', () => {
    const page = { get: () => true, set: () => {}, subscribe: () => () => {} };
    render(<Probe />);
    expect(screen.getByText('off')).toBeTruthy();
    act(() => connectScryfallSetting(page));
    expect(screen.getByText('off')).toBeTruthy();
    act(() => setShowScryfallImages(true));
    expect(screen.getByText('off')).toBeTruthy();
  });
});
