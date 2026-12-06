import { describe, expect, it } from 'vitest';
import { payableXs } from '../../src/rules/cost';
import { act, find, scenario } from '../m3/scenario';

// X may be any number the player can pay for (CR 107.3a, 601.2b).
describe('U-1: X beyond 60', () => {
  it('Fireball with 80 Mountains offers X up to 79', () => {
    const s = scenario(['Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: Array(80).fill('Mountain') } });
    const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
    expect(t.pending).toMatchObject({ kind: 'chooseNumber', max: 79 });
  });
  it('Fireball with 30 Mountains still offers X up to 29', () => {
    const s = scenario(['Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: Array(30).fill('Mountain') } });
    expect(act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') }).pending).toMatchObject({ kind: 'chooseNumber', max: 29 });
  });
  it('payableXs: a growing cost is searched past the values tried one by one', () => {
    expect(payableXs((x) => x <= 77, false)).toEqual(Array.from({ length: 78 }, (_, i) => i));
    expect(payableXs((x) => x <= 60, false).length).toBe(61);
    expect(payableXs((x) => x <= 5000, false).length).toBe(1001);
    expect(payableXs((x) => x % 2 === 0 && x < 50, true)).toEqual(Array.from({ length: 25 }, (_, i) => 2 * i));
    // every value tried up to 60 (restricted mana that pays only from X = 5 on), then the search past it
    expect(payableXs((x) => x >= 5 && x <= 70, true)).toEqual(Array.from({ length: 66 }, (_, i) => i + 5));
  });
});
