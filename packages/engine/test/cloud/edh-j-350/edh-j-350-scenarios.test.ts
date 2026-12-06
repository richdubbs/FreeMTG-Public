/**
 * Commander worker, round edh-j-350: the round's reading played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * CR cites are written from memory: unverified.
 *
 *   CR 615.5, 615.7, 603.7, 122.1   "Prevent the next 7 damage that would be dealt to any target this turn. If it's a creature, put a +0/+1 counter on it for each 1 damage prevented this way at the beginning of the next end step."
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { answer, find, pass, scenario } from '../../m3/scenario';
import { card, cast, full, resolveAll, settle } from '../cmd3/helpers';

const idOf = (s: GameState, name: string, player = 'p1'): ObjectId => find(s, name, 'battlefield', player);
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const toEnd = (s0: GameState): GameState => {
  let s = s0;
  for (let i = 0; i < 80 && !(s.turn.step === 'end' && s.pending?.kind === 'priority'); i++) {
    s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : s.pending?.kind === 'priority' ? pass(s) : settle(s);
  }
  return resolveAll(s); // two prevented hits make two delayed triggers (ordered by the player); the delayed trigger of the beginning of the end step goes on the stack and resolves
};
const ZAP = card('Test Zap Three', 'Instant', '~ deals 3 damage to any target.');

describe('CR 615.5, 615.7, 603.7, 122.1: a shield on any target that puts counters on a creature at the next end step', () => {
  const WARD = card('Test Veteran Ward', 'Instant', "Prevent the next 4 damage that would be dealt to any target this turn. If it's a creature, put a +0/+1 counter on it for each 1 damage prevented this way at the beginning of the next end step.");
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '6']);
  const game = (): GameState => scenario([], { defs: [WARD, ZAP, BEAR], p1: { hand: ['Test Veteran Ward', 'Test Zap Three', 'Test Zap Three'], battlefield: ['Test Plain Bear'] }, p2: { battlefield: ['Test Plain Bear'] } });
  const zap = (s: GameState, target: { kind: 'object'; id: ObjectId } | { kind: 'player'; id: string }): GameState => resolveAll(cast(s, 'Test Zap Three', { targets: [target] }));
  it('is full', () => expect(full(WARD)).toBe(true));
  it('a creature: 4 of 6 damage prevented over two hits; the counters (4) come only at the beginning of the next end step', () => {
    const s0 = game();
    const bear = idOf(s0, 'Test Plain Bear', 'p1');
    const s1 = resolveAll(cast(s0, 'Test Veteran Ward', { targets: [{ kind: 'object', id: bear }] }));
    const s2 = zap(s1, { kind: 'object', id: bear });
    expect(s2.objects[bear]!.damage).toBe(0);
    expect(s2.objects[bear]!.counters['+0/+1'] ?? 0).toBe(0); // not yet: at the beginning of the next end step
    const s3 = zap(s2, { kind: 'object', id: bear });
    expect(s3.objects[bear]!.damage).toBe(2); // 1 more prevented (shield used up), 2 dealt
    const s4 = toEnd(s3);
    expect(s4.objects[bear]!.counters['+0/+1']).toBe(4);
  });
  it('negative: no damage prevented, no counters', () => {
    const s0 = game();
    const bear = idOf(s0, 'Test Plain Bear', 'p1');
    const s1 = resolveAll(cast(s0, 'Test Veteran Ward', { targets: [{ kind: 'object', id: bear }] }));
    const s2 = toEnd(s1);
    expect(s2.objects[bear]!.counters['+0/+1'] ?? 0).toBe(0);
  });
  it('negative: damage to another creature is not prevented and puts no counters on the shielded one', () => {
    const s0 = game();
    const bear = idOf(s0, 'Test Plain Bear', 'p1');
    const foe = idOf(s0, 'Test Plain Bear', 'p2');
    const s1 = resolveAll(cast(s0, 'Test Veteran Ward', { targets: [{ kind: 'object', id: bear }] }));
    const s2 = zap(s1, { kind: 'object', id: foe });
    expect(s2.objects[foe]!.damage).toBe(3);
    const s3 = toEnd(s2);
    expect(s3.objects[bear]!.counters['+0/+1'] ?? 0).toBe(0);
    expect(s3.objects[foe]!.counters['+0/+1'] ?? 0).toBe(0);
  });
  it('a player target: the damage is prevented and no creature gets counters', () => {
    const s0 = game();
    const bear = idOf(s0, 'Test Plain Bear', 'p1');
    const s1 = resolveAll(cast(s0, 'Test Veteran Ward', { targets: [{ kind: 'player', id: 'p2' }] }));
    const life = lifeOf(s1, 'p2');
    const s2 = zap(s1, { kind: 'player', id: 'p2' });
    expect(lifeOf(s2, 'p2')).toBe(life);
    const s3 = toEnd(s2);
    expect(s3.objects[bear]!.counters['+0/+1'] ?? 0).toBe(0);
  });
});
