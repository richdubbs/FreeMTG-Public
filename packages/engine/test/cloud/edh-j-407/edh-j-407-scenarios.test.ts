/**
 * edh-j-407: "Spend only colored mana on X. No more than one mana of each color may be spent this way." (CR 107.3a, 106.6, 601.2f; Emblazoned Golem) played through the engine with a
 * synthetic card (invented name, design 6.10). Alice (p1) is the active player of turn 1. CR cites not checked against the Comprehensive Rules text are listed as unverified in the
 * round's record.
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId } from '../../../src/index';
import { card, cast, full, legal, resolveAll, scenario } from '../r3-cost/support';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const idOn = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name)!;
const GOLEM = card('Test Prism Golem', 'Artifact Creature — Golem', 'Kicker {X}\nSpend only colored mana on X. No more than one mana of each color may be spent this way.\nIf Test Prism Golem was kicked, it enters with X +1/+1 counters on it.', '{2}', ['1', '1']); // the printed cost has generic mana of its own, which the restriction never touches
const WASTE = card('Test Waste', 'Land', '{T}: Add {C}.');
const start = (lands: string[]) => scenario(['Island', 'Swamp', 'Mountain', 'Forest'], { p1: { hand: ['Test Prism Golem'], battlefield: lands }, p2: {}, defs: [GOLEM, WASTE] });
const castable = (s: GameState): boolean => legal(s, 'p1', 'cast').some((a) => nameOf(s, a.object!) === 'Test Prism Golem');
const counters = (s: GameState): number => s.objects[idOn(s, 'Test Prism Golem')]!.counters['+1/+1'] ?? 0;

describe('"Spend only colored mana on X. No more than one mana of each color may be spent this way." (CR 107.3a, 106.6; Emblazoned Golem)', () => {
  it('has no manual part', () => expect(full(GOLEM)).toBe(true));
  it('five colors pay X = 5 beside the printed {2}: five counters', () => {
    const s = resolveAll(cast(start(['Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Plains', 'Plains']), 'Test Prism Golem', { yes: [true], x: [5] }));
    expect(counters(s)).toBe(5);
  });
  it('the printed {2} may be paid with colorless or repeated colors while X takes different colors', () => {
    const s = resolveAll(cast(start(['Test Waste', 'Test Waste', 'Plains', 'Island']), 'Test Prism Golem', { yes: [true], x: [2] }));
    expect(counters(s)).toBe(2);
  });
  it('the negative case: two lands of the same color pay X = 1 but not X = 2 (the {2} is paid by two more lands)', () => {
    const s0 = start(['Plains', 'Plains', 'Plains', 'Plains']);
    expect(counters(resolveAll(cast(s0, 'Test Prism Golem', { yes: [true], x: [1] })))).toBe(1);
    expect(() => cast(s0, 'Test Prism Golem', { yes: [true], x: [2] })).toThrow();
  });
  it('the negative case: colorless mana can not pay X, so the kicker is not offered', () => {
    const s = resolveAll(cast(start(['Test Waste', 'Test Waste', 'Test Waste']), 'Test Prism Golem', { yes: [true], x: [1] }));
    expect(counters(s)).toBe(0);
  });
  it('not kicked: only the printed {2} is paid and it enters with no counters', () => {
    const s = resolveAll(cast(start(['Test Waste', 'Test Waste']), 'Test Prism Golem', { yes: [false] }));
    expect(s.zones.battlefield.some((id) => nameOf(s, id) === 'Test Prism Golem')).toBe(true);
    expect(counters(s)).toBe(0);
  });
});
