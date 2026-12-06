/**
 * Round edh-j-15 (code edhj15): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 702.165a, 115.1, 707.10   "Whenever a creature you control becomes the target of a backup ability, copy that ability. You may choose new targets for the copy." (Mirror-Shield Hoplite)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { answer, card, cast, find, full, obj, resolveAll, scenario } from '../r4-cost/support';
import { pass } from '../../m3/scenario';

const plusCounters = (s: GameState, id: ObjectId): number => s.objects[id]?.counters['+1/+1'] ?? 0;

// ---- Mirror-Shield Hoplite ----------------------------------------------------------------------------------------------------------------------------
describe('CR 702.165a, 115.1, 707.10: "Whenever a creature you control becomes the target of a backup ability, copy that ability. You may choose new targets for the copy."', () => {
  const HOPLITE = card('Test Shield Hoplite', 'Creature — Soldier', 'Whenever a creature you control becomes the target of a backup ability, copy that ability. You may choose new targets for the copy. This ability triggers only once each turn.', '{0}', ['1', '1']);
  const BACKER = card('Test Backer', 'Creature — Soldier', 'Backup 1', '{0}', ['1', '1']);
  const PINGER = card('Test Pinger', 'Creature — Soldier', 'When ~ enters, put a +1/+1 counter on target creature.', '{0}', ['1', '1']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const defs = [HOPLITE, BACKER, PINGER, BEAR];
  const board = (): GameState => scenario([], { defs, p1: { hand: ['Test Backer', 'Test Pinger'], battlefield: ['Test Shield Hoplite', 'Test Bear'] }, p2: { battlefield: [{ name: 'Test Bear' }] } });
  it('is full', () => expect(full(HOPLITE)).toBe(true));
  it('CR 702.165a, 707.10: a backup ability that targets your creature is copied; the original and the copy each put a counter', () => {
    const s0 = board();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const s = resolveAll(cast(s0, 'Test Backer', { targets: [[obj(bear)], [obj(bear)]], yes: [true] }), { targets: [[obj(bear)], [obj(bear)]], yes: [true] });
    expect(plusCounters(s, bear)).toBe(2);
  });
  it('negative: a backup ability that targets an opponent\'s creature is not copied (it is not a creature you control)', () => {
    const s0 = board();
    const theirs = find(s0, 'Test Bear', 'battlefield', 'p2');
    const s = resolveAll(cast(s0, 'Test Backer', { targets: [[obj(theirs)]], yes: [true] }), { targets: [[obj(theirs)]], yes: [true] });
    expect(plusCounters(s, theirs)).toBe(1);
  });
  it('negative: a triggered ability that is not a backup ability is not copied', () => {
    const s0 = board();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const s = resolveAll(cast(s0, 'Test Pinger', { targets: [[obj(bear)]], yes: [true] }), { targets: [[obj(bear)]], yes: [true] });
    expect(plusCounters(s, bear)).toBe(1);
  });
});
