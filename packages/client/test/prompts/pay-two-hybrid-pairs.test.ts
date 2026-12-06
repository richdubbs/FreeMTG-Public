/**
 * Paying by hand for a cost with two different hybrid symbols (CR 107.4e): Evelyn, the Covetous {2}{U/B}{B}{B/R}, Toluz, Clever Conductor {W/U}{U}{U/B}.
 * The chosen mana is matched to the hybrid symbols in the way that pays the most of them, whatever order the lands were picked in.
 */
import { describe, expect, it } from 'vitest';
import { neededColors, stillToPay } from '../../src/prompts/payCost';

describe('hybrid symbols of two different pairs', () => {
  it('Evelyn: Swamp, Swamp, Island leave {2}, not {1}{B/R}', () => {
    expect(stillToPay('{2}{U/B}{B}{B/R}', ['B', 'B', 'U'])).toBe('{2}');
    expect(stillToPay('{2}{U/B}{B}{B/R}', ['B', 'B', 'U', 'W', 'U'])).toBe('');
  });
  it('Toluz: Island, Island, Plains pay {W/U}{U}{U/B}', () => {
    expect(stillToPay('{W/U}{U}{U/B}', ['U', 'U', 'W'])).toBe('');
    expect(stillToPay('{W/U}{U}{U/B}', ['U', 'W'])).toBe('{U/B}');
  });
  it('a {2/W} takes the {W} only when no hybrid needs it', () => {
    expect(stillToPay('{W/U}{2/W}', ['W', 'R', 'R'])).toBe('');
    expect(stillToPay('{W/U}{2/W}', ['W', 'R'])).toBe('{1}');
    expect(stillToPay('{W/U}{2/W}', ['W', 'U'])).toBe('');
  });
  it('the colors still needed follow the best match', () => {
    // B, B, U: the {B} and both hybrids can be paid ({U} to {U/B}, {B} to {B/R}); no color is still needed
    expect(neededColors('{2}{U/B}{B}{B/R}', [{ color: 'B' }, { color: 'B' }, { color: 'U' }], [])).toEqual([]);
    // U, W for Toluz: {W/U} takes {W}, {U} takes {U}; {U/B} is still open
    expect(neededColors('{W/U}{U}{U/B}', [{ color: 'U' }, { color: 'W' }], [])).toEqual(['U', 'B']);
  });
});
