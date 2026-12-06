/**
 * Bug H5, CR 208.2a, 208.5, 604.3, 707.2: a "*" creature that loses its characteristic-defining ability keeps the printed number in its expression
 * ("1+*" is 1, so Tarmogoyf is 0/1); a copy of one is judged by the abilities it copied, not by the copier's own printed values.
 */
import { describe, expect, it } from 'vitest';
import { getChars } from '../../../src/index';
import { cast, drive, find, pick, resolveAll, resolveTop, scenario, target } from './support';

const islands = (n: number): string[] => Array(n).fill('Island') as string[];

describe('H5: losing the characteristic-defining ability of a "1+*" toughness', () => {
  it('Stop Cold on Tarmogoyf: it is 0/1 and stays on the battlefield', () => {
    let s = scenario(['Stop Cold', 'Tarmogoyf', 'Island'], { p1: { battlefield: ['Tarmogoyf', ...islands(8)], hand: ['Stop Cold'] } });
    const g = find(s, 'Tarmogoyf', 'battlefield');
    s = cast(s, 'Stop Cold', [target(g)]);
    s = resolveAll(s);
    expect(s.objects[g]?.zone).toBe('battlefield');
    expect([getChars(s, g).power, getChars(s, g).toughness]).toEqual(['0', '1']);
  });

  it('a Clone of Tarmogoyf that lost its abilities is 0/1 and dies to 3 damage', () => {
    let s = scenario(['Stop Cold', 'Tarmogoyf', 'Clone', 'Island', 'Mountain', 'Lightning Bolt'], { p1: { battlefield: ['Tarmogoyf', ...islands(12), 'Mountain'], hand: ['Clone', 'Stop Cold', 'Lightning Bolt'] } });
    const g = find(s, 'Tarmogoyf', 'battlefield');
    s = drive(resolveTop(cast(s, 'Clone')), [pick(g)]);
    const c = find(s, 'Clone', 'battlefield');
    s = cast(s, 'Stop Cold', [target(c)]);
    s = resolveAll(s);
    expect([getChars(s, c).power, getChars(s, c).toughness]).toEqual(['0', '1']);
    s = cast(s, 'Lightning Bolt', [target(c)]);
    s = resolveAll(s);
    expect(s.objects[c]?.zone).not.toBe('battlefield');
    expect(s.objects[g]?.zone).toBe('battlefield');
  });
});
