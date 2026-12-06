/**
 * A choice among some of the top cards the player sees (Satyr Wayfinder: the lands among the four cards revealed) is titled with the number of cards seen, not with
 * the number of options (CR 701.20a).
 */
import { describe, expect, it } from 'vitest';
import { HIDDEN_DEF } from '@openmtg/engine';
import { topOfLibrary } from '../../src/prompts/ChoicePrompts';

type View = Parameters<typeof topOfLibrary>[0];
const view = (seen: string[]): View => ({
  zones: { library: { p1: ['a', 'b', 'c', 'd', 'e', 'f'] } },
  objects: Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => [id, { id, defId: seen.includes(id) ? 'Swamp' : HIDDEN_DEF }])),
}) as unknown as View;

describe('the top cards a library choice is about', () => {
  it('the two lands that are cards 1 and 2 of four revealed: the top 4', () => {
    expect(topOfLibrary(view(['a', 'b', 'c', 'd']), 'p1', ['a', 'b'])).toBe(4);
  });
  it('the two lands that are cards 2 and 4 of four revealed: the top 4', () => {
    expect(topOfLibrary(view(['a', 'b', 'c', 'd']), 'p1', ['b', 'd'])).toBe(4);
  });
  it('all of the cards looked at: their number', () => {
    expect(topOfLibrary(view(['a', 'b', 'c']), 'p1', ['a', 'b', 'c'])).toBe(3);
  });
  it('a card below the cards seen: none', () => {
    expect(topOfLibrary(view(['a', 'b']), 'p1', ['a', 'e'])).toBeNull();
  });
});
