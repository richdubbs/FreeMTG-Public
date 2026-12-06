/**
 * Round edh-j-351 (code edhj351): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 107.3a, 106.6, 120.3, 601.2h   "Spend only black and/or red mana on X." and "... but not more than the amount of {B} spent on X, ..." (Soul Burn)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, card, cast, drive, find, full, lifeOf, passBoth, resolveAll, scenario } from '../r4-cost/support';

describe('CR 107.3a, 601.2h: "Spend only black and/or red mana on X." and life gained limited by the {B} spent on X', () => {
  const BURN = card('Test Soul Plan', 'Sorcery', 'Spend only black and/or red mana on X. ~ deals X damage to any target. You gain life equal to the damage dealt, but not more than the amount of {B} spent on X, the player\'s life total before the damage was dealt, the planeswalker\'s loyalty before the damage was dealt, or the creature\'s toughness.', '{X}{2}{B}');
  const defs = [BURN];
  const maxX = (s: GameState): number => {
    const p = s.pending;
    if (p?.kind !== 'chooseNumber') throw new Error(`expected an X choice, got ${p?.kind}`);
    return p.max;
  };
  const board = (lands: string[]): GameState => scenario(['Swamp', 'Mountain', 'Forest'], { defs, p1: { hand: ['Test Soul Plan'], battlefield: lands } });
  const play = (lands: string[], x: number): GameState => resolveAll(cast(board(lands), 'Test Soul Plan', { x: [x], targets: [[{ kind: 'player', id: 'p2' }]] }));
  it('is full', () => expect(full(BURN)).toBe(true));
  it('X can be as large as the black and red mana you have: a Forest does not count toward it', () => {
    const s = board(['Swamp', 'Mountain', 'Forest', 'Forest', 'Forest', 'Forest']);
    expect(maxX(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Soul Plan', 'hand', 'p1') }))).toBe(1);
  });
  it('paid with black mana on X, it gains as much life as the damage', () => {
    const t = play(['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'], 2);
    expect(lifeOf(t, 'p2')).toBe(18);
    expect(lifeOf(t, 'p1')).toBe(22);
  });
  it('review: life can not be paid for the X (K\'rrik ruling 2019-08-23): the {B} of the cost can be paid with life, the X mana can not', () => {
    const KRRIK = card('Test Blood Lord', 'Legendary Creature — Vampire', 'For each {B} in a cost, you may pay 2 life rather than pay that mana.', '{0}', ['3', '3']);
    const s = scenario(['Swamp', 'Mountain'], { defs: [BURN, KRRIK], p1: { hand: ['Test Soul Plan'], battlefield: ['Test Blood Lord', 'Swamp', 'Mountain', 'Mountain'] } });
    expect(maxX(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Soul Plan', 'hand', 'p1') }))).toBe(1);
  });
  it('review: "{B} spent on X" in a spell that does not restrict its X to black stays manual (fail closed)', () => {
    expect(full(card('Test Loose Plan', 'Sorcery', 'Test Loose Plan deals X damage to any target. You gain life equal to the damage dealt, but not more than the amount of {B} spent on X, the player\'s life total before the damage was dealt, the planeswalker\'s loyalty before the damage was dealt, or the creature\'s toughness.', '{X}{2}{B}'))).toBe(false);
  });
  it('negative: red mana paid on X is not {B} spent on X, so no life is gained', () => {
    const t = play(['Swamp', 'Mountain', 'Mountain', 'Mountain', 'Mountain'], 2);
    expect(lifeOf(t, 'p2')).toBe(18);
    expect(lifeOf(t, 'p1')).toBe(20);
  });
});
