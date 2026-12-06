/**
 * Round edh-j-35 (code edhj35): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory of the 2026-09-25 text: unverified.
 *
 *   CR 702.43a, 614.1a, 122.6    "If a modular triggered ability would put one or more +1/+1 counters on a creature you control, that many plus one +1/+1 counters are put on it instead." (Zabaz, the Glimmerwasp)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { card, cast, find, full, obj, resolveAll, scenario } from '../r4-cost/support';

const plus = (s: GameState, id: ObjectId): number => s.objects[id]?.counters['+1/+1'] ?? 0;

describe('CR 702.43a, 614.1a: "If a modular triggered ability would put one or more +1/+1 counters on a creature you control, that many plus one +1/+1 counters are put on it instead." (Zabaz, the Glimmerwasp)', () => {
  const ZABAZ = card('Test Glimmer Wasp', 'Legendary Artifact Creature — Insect', 'If a modular triggered ability would put one or more +1/+1 counters on a creature you control, that many plus one +1/+1 counters are put on it instead.', '{0}', ['2', '2']);
  const MOD = card('Test Modular Bot', 'Artifact Creature — Construct', 'Modular 2', '{0}', ['0', '0']);
  const TARGET = card('Test Plain Bot', 'Artifact Creature — Construct', '', '{0}', ['1', '1']);
  const KILL = card('Test Zap', 'Sorcery', 'Destroy target creature.');
  const PUMP = card('Test Booster', 'Sorcery', 'Put two +1/+1 counters on target creature.');
  const defs = [ZABAZ, MOD, TARGET, KILL, PUMP];
  /** p1's Modular Bot (two counters) dies to p1's Zap; its trigger puts its counters on `into`. */
  const dies = (zabaz: boolean, into: 'mine' | 'theirs'): { s: GameState; bot: ObjectId } => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Zap'], battlefield: [...(zabaz ? ['Test Glimmer Wasp'] : []), { name: 'Test Modular Bot', counters: { '+1/+1': 2 } }, 'Test Plain Bot'] }, p2: { battlefield: ['Test Plain Bot'] } });
    const bot = find(s0, 'Test Modular Bot', 'battlefield', 'p1');
    const mine = find(s0, 'Test Plain Bot', 'battlefield', 'p1');
    const theirs = find(s0, 'Test Plain Bot', 'battlefield', 'p2');
    const dest = into === 'mine' ? mine : theirs;
    const s = resolveAll(cast(s0, 'Test Zap', { targets: [[obj(bot)]] }), { targets: [[obj(dest)]], yes: [true] });
    return { s, bot: dest };
  };
  it('is full', () => expect(full(ZABAZ)).toBe(true));
  it('CR 614.1a: the modular trigger puts the two counters plus one on your artifact creature', () => {
    const { s, bot } = dies(true, 'mine');
    expect(plus(s, bot)).toBe(3);
  });
  it('negative: without Zabaz the modular trigger puts exactly the two counters', () => {
    const { s, bot } = dies(false, 'mine');
    expect(plus(s, bot)).toBe(2);
  });
  it('negative: the creature must be one you control (an opponent\'s artifact creature gets the plain count)', () => {
    const { s, bot } = dies(true, 'theirs');
    expect(plus(s, bot)).toBe(2);
  });
  it('negative: counters put by a spell (not a modular triggered ability) are not increased', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Booster'], battlefield: ['Test Glimmer Wasp', 'Test Plain Bot'] } });
    const bot = find(s0, 'Test Plain Bot', 'battlefield', 'p1');
    const s = resolveAll(cast(s0, 'Test Booster', { targets: [[obj(bot)]] }), { targets: [[obj(bot)]] });
    expect(plus(s, bot)).toBe(2);
  });
  it('negative: a modular creature entering with its counters (a replacement, not a triggered ability) gets no extra counter', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Modular Bot'], battlefield: ['Test Glimmer Wasp'] } });
    const s = resolveAll(cast(s0, 'Test Modular Bot'));
    expect(plus(s, find(s, 'Test Modular Bot', 'battlefield', 'p1'))).toBe(2);
  });
  it('ruling 2021-06-18: Zabaz must be on the battlefield for the effect, so Zabaz\'s own modular trigger gets no extra counter', () => {
    const MODZ = card('Test Modular Wasp', 'Legendary Artifact Creature — Insect', 'Modular 2\nIf a modular triggered ability would put one or more +1/+1 counters on a creature you control, that many plus one +1/+1 counters are put on it instead.', '{0}', ['0', '0']);
    const s0 = scenario([], { defs: [MODZ, TARGET, KILL], p1: { hand: ['Test Zap'], battlefield: [{ name: 'Test Modular Wasp', counters: { '+1/+1': 2 } }, 'Test Plain Bot'] } });
    const wasp = find(s0, 'Test Modular Wasp', 'battlefield', 'p1');
    const dest = find(s0, 'Test Plain Bot', 'battlefield', 'p1');
    const s = resolveAll(cast(s0, 'Test Zap', { targets: [[obj(wasp)]] }), { targets: [[obj(dest)]], yes: [true] });
    expect(plus(s, dest)).toBe(2);
  });
});
