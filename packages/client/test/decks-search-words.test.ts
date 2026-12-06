/** The deckbuilder search's filters in words (the line under the search bar) and the legality note on a result. */
import { describe, expect, it } from 'vitest';
import { formatOption } from '../src/decks/formats';
import { EMPTY_FILTERS, filterWords, legalityNote } from '../src/decks/searchQuery';

const fmt = formatOption;

describe('filterWords', () => {
  it('says nothing with no filter set in a format without a legality list', () => {
    expect(filterWords(EMPTY_FILTERS, fmt('casual'), '')).toEqual([]);
  });

  it('names the colors, types, mana value and format in words', () => {
    const words = filterWords({ ...EMPTY_FILTERS, colors: 'UR', types: 'creature , elf', mv: '<= 2' }, fmt('modern'), '');
    expect(words).toEqual(['blue and red', 'type creature, elf', 'mana value <=2', 'legal in Modern']);
    expect(filterWords({ ...EMPTY_FILTERS, colors: 'C', legalOnly: false }, fmt('modern'), 'WUB')).toEqual(['colorless', 'white, blue and black identity']);
  });
});

describe('legalityNote', () => {
  it('says why a card cannot go in the deck, and nothing for a legal card or a format without a list', () => {
    expect(legalityNote({ modern: 'legal' }, fmt('modern'))).toBeNull();
    expect(legalityNote({ modern: 'banned' }, fmt('modern'))).toBe('Banned in Modern');
    expect(legalityNote({ modern: 'not_legal' }, fmt('modern'))).toBe('Not legal in Modern');
    expect(legalityNote({}, fmt('modern'))).toBe('Not legal in Modern');
    expect(legalityNote({ vintage: 'restricted' }, fmt('vintage'))).toBe('Restricted in Vintage: 1 copy');
    expect(legalityNote({ modern: 'not_legal' }, fmt('casual'))).toBeNull();
  });
});
