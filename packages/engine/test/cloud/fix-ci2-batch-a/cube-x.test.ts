/**
 * CR 107.3a, 601.2b, 601.2g, 605.3a: the largest X offered is the largest the player can pay for, with the mana abilities activated in the best order. Doubling
 * Cube ("{3}, {T}: Double the amount of each type of unspent mana you have.") is best activated last: after every other source has added its mana.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { defs } from './oracle';

function xQuestion(s: GameState): { min: number; max: number } {
  const s2 = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
  const d = s2.pending!;
  if (d.kind !== 'chooseNumber') throw new Error(`expected the X question, got ${d.kind}`);
  return { min: d.min, max: d.max };
}

describe('CR 601.2b: Fireball\'s largest X with Doubling Cube', () => {
  it('7 Forests, a Mountain and Doubling Cube, nothing floating: X up to 9 (8 mana, {3} for the Cube, 5 doubled is 10, {R} for Fireball)', () => {
    const s = scenario(['Fireball', 'Doubling Cube', 'Forest', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: ['Doubling Cube', ...Array(7).fill('Forest'), 'Mountain'] } });
    expect(xQuestion(s).max).toBe(9);
  });
  it('the same with 4 {G} floating and 3 Forests: X up to 9 too', () => {
    const s = scenario(['Fireball', 'Doubling Cube', 'Forest', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: ['Doubling Cube', ...Array(3).fill('Forest'), 'Mountain'] } });
    s.players[0]!.manaPool.push(...Array.from({ length: 4 }, () => ({ type: 'G' }) as never));
    expect(xQuestion(s).max).toBe(9);
  });
  it('X = 9 is paid by the automatic payment: Bob takes 9', () => {
    const s0 = scenario(['Fireball', 'Doubling Cube', 'Forest', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: ['Doubling Cube', ...Array(7).fill('Forest'), 'Mountain'] } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Fireball', 'hand') });
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 9 });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    expect(s.players[1]!.life).toBe(s0.players[1]!.life - 9);
  });
  it('with Mana Reflection (the Cube tapped for mana makes twice as much): 3 Forests and a Mountain give 8, {3} for the Cube, its 5 made twice is 10: X up to 14', () => {
    const s = scenario(['Fireball', 'Doubling Cube', 'Forest', 'Mountain'], { defs: defs('Mana Reflection'), p1: { hand: ['Fireball'], battlefield: ['Doubling Cube', 'Mana Reflection', ...Array(3).fill('Forest'), 'Mountain'] } });
    expect(xQuestion(s).max).toBe(14);
  });
  it('negative: without the Cube, 8 lands give X up to 7', () => {
    const s = scenario(['Fireball', 'Forest', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: [...Array(7).fill('Forest'), 'Mountain'] } });
    expect(xQuestion(s).max).toBe(7);
  });
});
