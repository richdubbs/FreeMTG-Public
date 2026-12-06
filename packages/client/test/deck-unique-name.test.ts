import { describe, expect, it } from 'vitest';
import { duplicateDeck, emptyDeck, uniqueDeckName } from '../src/decks/model';

describe('uniqueDeckName', () => {
  it('keeps a name no saved deck has', () => {
    expect(uniqueDeckName('Mono Red', ['Elves'])).toBe('Mono Red');
  });
  it('numbers a name a saved deck already has, ignoring case and outer spaces', () => {
    expect(uniqueDeckName('Mono Red', ['mono red '])).toBe('Mono Red (2)');
    expect(uniqueDeckName('Mono Red', ['Mono Red', 'Mono Red (2)'])).toBe('Mono Red (3)');
  });
  it('numbers a second copy of the same deck', () => {
    const d = emptyDeck('Mono Red', 'casual', '2026-01-01T00:00:00.000Z', 'deck-1');
    expect(duplicateDeck(d, '2026-01-02T00:00:00.000Z', 'deck-2', ['Mono Red']).name).toBe('Copy of Mono Red');
    expect(duplicateDeck(d, '2026-01-02T00:00:00.000Z', 'deck-3', ['Mono Red', 'Copy of Mono Red']).name).toBe('Copy of Mono Red (2)');
  });
});
