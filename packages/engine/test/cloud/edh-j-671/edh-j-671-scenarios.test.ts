/**
 * Commander replacement worker 671 (round edh-j-671): the round's reading played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default
 * compiler, each test with its negative case. Alice (p1) is the active player of turn 1; Bob (p2) is her opponent. CR cites are from memory (unverified).
 *
 *   CR 608.2d, 601.2, 120.3, 107.1a   "Choose a player who cast one or more sorcery spells this turn. ~ deals damage to that player equal to half the damage dealt by one of those sorcery spells this turn, rounded down." (Backdraft)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { card, cast, full, lifeOf, resolveAll, scenario } from '../r3-cost/support';

const ECHO = card('Test Echo', 'Instant', 'Choose a player who cast one or more sorcery spells this turn. Test Echo deals damage to that player equal to half the damage dealt by one of those sorcery spells this turn, rounded down.');
const SEAR5 = card('Test Sear', 'Sorcery', 'Test Sear deals 5 damage to target player.');
const SEAR8 = card('Test Scorch', 'Sorcery', 'Test Scorch deals 8 damage to target player.');
const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 9 damage to target player.');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const defs = [ECHO, SEAR5, SEAR8, ZAP, BEAR];
const start = (hand: string[]): GameState => scenario([], { p1: { hand }, defs });
const play = (s: GameState, name: string, to = 'p2'): GameState => resolveAll(cast(s, name, { targets: [[{ kind: 'player', id: to }]] }));

describe('Backdraft (CR 608.2d, 120.3): "Choose a player who cast one or more sorcery spells this turn. ~ deals damage to that player equal to half the damage dealt by one of those sorcery spells this turn, rounded down."', () => {
  it('is fully automated', () => expect(full(ECHO)).toBe(true));
  it('the only player who cast a sorcery is chosen and is dealt half the damage of the sorcery, rounded down (5 -> 2)', () => {
    const s = resolveAll(cast(play(start(['Test Sear', 'Test Echo']), 'Test Sear'), 'Test Echo'));
    expect(lifeOf(s, 'p2')).toBe(15);
    expect(lifeOf(s, 'p1')).toBe(18);
  });
  it('one of those sorceries: the most damage dealt by any one of them counts, not the sum (8 and 5 -> 4)', () => {
    let s = play(start(['Test Sear', 'Test Scorch', 'Test Echo']), 'Test Sear');
    s = play(s, 'Test Scorch');
    s = resolveAll(cast(s, 'Test Echo'));
    expect(lifeOf(s, 'p2')).toBe(7);
    expect(lifeOf(s, 'p1')).toBe(16);
  });
  it('negative: damage from an instant spell is not damage from a sorcery spell (a 9-damage instant and a 5-damage sorcery -> 2)', () => {
    let s = play(start(['Test Zap', 'Test Sear', 'Test Echo']), 'Test Zap');
    s = play(s, 'Test Sear');
    s = resolveAll(cast(s, 'Test Echo'));
    expect(lifeOf(s, 'p1')).toBe(18);
  });
  it('negative: nobody cast a sorcery this turn, so nobody is chosen and no damage is dealt', () => {
    let s = play(start(['Test Zap', 'Test Echo']), 'Test Zap');
    s = resolveAll(cast(s, 'Test Echo'));
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(lifeOf(s, 'p2')).toBe(11);
  });
  it('negative: a sorcery that dealt no damage (a creature spell and a sorcery that only draws) gives 0', () => {
    const DRAW = card('Test Study', 'Sorcery', 'Draw a card.');
    const s0 = scenario([], { p1: { hand: ['Test Study', 'Test Echo'] }, defs: [...defs, DRAW] });
    const s = resolveAll(cast(resolveAll(cast(s0, 'Test Study')), 'Test Echo'));
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('negative: half of 1 damage is 0, rounded down', () => {
    const PING = card('Test Ping', 'Sorcery', 'Test Ping deals 1 damage to target player.');
    const s0 = scenario([], { p1: { hand: ['Test Ping', 'Test Echo'] }, defs: [...defs, PING] });
    const s = resolveAll(cast(play(s0, 'Test Ping'), 'Test Echo'));
    expect(lifeOf(s, 'p1')).toBe(20);
  });
});
