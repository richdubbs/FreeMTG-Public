/**
 * Replacement worker, round edh-j-395: the round's readings played through the engine with synthetic cards (invented names, design 6.10).
 * Alice (p1) is the active player of turn 1, Bob (p2) the other player. CR cites not checked against the rules text in this session.
 *
 *   CR 120.1, 400.7, 608.2c   "~ deals 1 damage to each opponent and planeswalker it has dealt damage to this game." (The Fallen)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, activations, card, drive, full, lifeOf, resolveAll, scenario } from '../r3-cost/support';

const FALLEN = card('Test Fallen', 'Creature — Zombie', '{0}: Test Fallen deals 1 damage to any target.\n{0}: Test Fallen deals 1 damage to each opponent and planeswalker it has dealt damage to this game.', '{0}', ['1', '1']);
const OTHER = card('Test Pinger', 'Creature — Zombie', '{0}: Test Pinger deals 1 damage to any target.', '{0}', ['1', '1']);
const WALKER = compileCard({ name: 'Test Walker', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Test', oracle_text: '+1: You gain 1 life.', colors: [], keywords: [], loyalty: '5' } as OracleCard);
const defs = [FALLEN, OTHER, WALKER];
const start = () => scenario([], { p1: { battlefield: ['Test Fallen', 'Test Pinger'] }, p2: { battlefield: [{ name: 'Test Walker', counters: { loyalty: 5 } }] }, defs });
const find = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((x) => s.objects[x]!.defId === name)!;
const ping = (s: GameState, who: string, target: { kind: 'player'; id: 'p2' } | { kind: 'object'; id: ObjectId }): GameState =>
  resolveAll(drive(act(s, activations(s, who).find((a) => a.label.includes('any target'))!.action), { targets: [[target as never]] }));
const sweep = (s: GameState): GameState => resolveAll(act(s, activations(s, 'Test Fallen').find((a) => a.label.includes('opponent and planeswalker'))!.action));
const loyalty = (s: GameState, id: ObjectId): number => (s.objects[id]!.counters as Record<string, number>)['loyalty'] ?? 0;

describe('"~ deals N damage to each opponent and planeswalker it has dealt damage to this game." (CR 120.1, 400.7, 608.2c)', () => {
  it('has no manual part', () => expect(full(FALLEN)).toBe(true));
  it('hurts the opponent it has dealt damage to and the planeswalker it has dealt damage to', () => {
    let s = start();
    const w = find(s, 'Test Walker');
    s = ping(s, 'Test Fallen', { kind: 'player', id: 'p2' });
    s = ping(s, 'Test Fallen', { kind: 'object', id: w });
    expect(lifeOf(s, 'p2')).toBe(19);
    expect(loyalty(s, w)).toBe(4);
    s = sweep(s);
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(loyalty(s, w)).toBe(3);
  });
  it('the negative case: nothing it has not damaged is hurt (damage by another source does not count)', () => {
    let s = start();
    const w = find(s, 'Test Walker');
    s = ping(s, 'Test Pinger', { kind: 'player', id: 'p2' });
    s = ping(s, 'Test Pinger', { kind: 'object', id: w });
    s = sweep(s);
    expect(lifeOf(s, 'p2')).toBe(19);
    expect(loyalty(s, w)).toBe(4);
  });
  it('only the one it has damaged: the opponent but not the planeswalker, and the reverse', () => {
    let s = start();
    const w = find(s, 'Test Walker');
    s = ping(s, 'Test Fallen', { kind: 'player', id: 'p2' });
    s = sweep(s);
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(loyalty(s, w)).toBe(5);
    let t = start();
    const w2 = find(t, 'Test Walker');
    t = ping(t, 'Test Fallen', { kind: 'object', id: w2 });
    t = sweep(t);
    expect(lifeOf(t, 'p2')).toBe(20);
    expect(loyalty(t, w2)).toBe(3);
  });
});
