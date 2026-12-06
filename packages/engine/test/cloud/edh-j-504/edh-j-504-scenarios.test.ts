/**
 * Round edh-j-504 scenarios (CR cites from memory, unverified): Swirl the Mists, "All instances of color words in the text of spells and permanents are changed to the
 * chosen color word." (CR 612.1, 612.2, 613.1c). Fixture-card reads from the default compiler; synthetic names elsewhere (design 6.10).
 */
import { describe, expect, it } from 'vitest';
import { getChars } from '../../../src/index';
import { cast, color, find, gamePath, islands, ptOf, resolveTop, scenario, target } from '../../m6/text/support';

describe('Swirl the Mists (CR 612.1, 612.2, 613.1c)', () => {
  const swirl = gamePath('Swirl the Mists');
  it('is automated', () => expect(swirl.automation.level, JSON.stringify(swirl.automation)).toBe('full'));

  const board = () => scenario(['Swirl the Mists', 'Crusade', 'White Knight', 'Black Knight', 'Island'], {
    p1: { hand: ['Swirl the Mists'], battlefield: islands(4) }, p2: { battlefield: ['Crusade', 'White Knight', 'Black Knight'] },
  });

  it('as it enters its controller chooses a color word; every color word of every permanent becomes it (Crusade: "Black creatures get +1/+1")', () => {
    let s = board();
    const crusade = find(s, 'Crusade', 'battlefield');
    const white = find(s, 'White Knight', 'battlefield');
    const black = find(s, 'Black Knight', 'battlefield');
    expect([ptOf(s, white), ptOf(s, black)]).toEqual([[3, 3], [2, 2]]);
    s = resolveTop(cast(s, 'Swirl the Mists'), [color('B')]);
    expect(getChars(s, crusade).abilities[0]!.def.text).toBe('Black creatures get +1/+1.');
    expect(getChars(s, black).name).toBe('Black Knight'); // CR 612.2: a name is never changed
    expect(ptOf(s, black)).toEqual([3, 3]);
  });

  it('CR 601.2c, 612.1: a spell cast afterwards chooses its targets from the changed words ("nonblack" becomes "nonred"); the same spell is not changed before', () => {
    const start = () => scenario(['Swirl the Mists', 'Doom Blade', 'Ash Zealot', 'Black Knight', 'Island', 'Swamp'], {
      p1: { hand: ['Swirl the Mists', 'Doom Blade'], battlefield: [...islands(4), 'Swamp', 'Swamp'] }, p2: { battlefield: ['Ash Zealot', 'Black Knight'] },
    });
    const s0 = start();
    const zealot = find(s0, 'Ash Zealot', 'battlefield');
    const knight = find(s0, 'Black Knight', 'battlefield');
    // without Swirl: Doom Blade cannot target the black creature, can the red one
    expect(() => cast(s0, 'Doom Blade', [target(knight)])).toThrow();
    expect(() => cast(s0, 'Doom Blade', [target(zealot)])).not.toThrow();
    // with Swirl choosing red: "nonred" , so the black creature is a legal target and the red one is not
    const s1 = resolveTop(cast(s0, 'Swirl the Mists'), [color('R')]);
    expect(() => cast(s1, 'Doom Blade', [target(zealot)])).toThrow();
    const s2 = resolveTop(cast(s1, 'Doom Blade', [target(knight)]));
    expect(find(s2, 'Black Knight', 'graveyard')).toBeDefined();
  });
});
