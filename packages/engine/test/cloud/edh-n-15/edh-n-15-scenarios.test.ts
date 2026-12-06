/**
 * Commander worker, round edh-n-15: the round's reading played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * CR cites are written from memory: unverified.
 *
 *   CR 615.5, 615.7, 603.7, 122.1   "Prevent the next 3 damage that would be dealt to target creature this turn. At the beginning of the next end step, put a +0/+1 counter on that creature for each 1 damage prevented this way."
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { answer, find, pass, scenario } from '../../m3/scenario';
import { card, cast, full, resolveAll, settle } from '../cmd3/helpers';

const idOf = (s: GameState, name: string, player = 'p1'): ObjectId => find(s, name, 'battlefield', player);
const toEnd = (s0: GameState): GameState => {
  let s = s0;
  for (let i = 0; i < 80 && !(s.turn.step === 'end' && s.pending?.kind === 'priority'); i++) {
    s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : s.pending?.kind === 'priority' ? pass(s) : settle(s);
  }
  return resolveAll(s); // the delayed trigger of the beginning of the end step goes on the stack and resolves
};
const ZAP = card('Test Zap Two', 'Instant', '~ deals 2 damage to any target.');

describe('CR 615.5, 615.7, 603.7, 122.1: a shield on a target creature that puts counters on it at the next end step', () => {
  const BOON = card('Test Mending Boon', 'Instant', 'Prevent the next 3 damage that would be dealt to target creature this turn. At the beginning of the next end step, put a +0/+1 counter on that creature for each 1 damage prevented this way.');
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '6']);
  const game = (): GameState => scenario([], { defs: [BOON, ZAP, BEAR], p1: { hand: ['Test Mending Boon', 'Test Zap Two', 'Test Zap Two'], battlefield: ['Test Plain Bear'] }, p2: { battlefield: ['Test Plain Bear'] } });
  const zap = (s: GameState, id: ObjectId): GameState => resolveAll(cast(s, 'Test Zap Two', { targets: [{ kind: 'object', id }] }));
  it('is full', () => expect(full(BOON)).toBe(true));
  it('4 damage over two hits: 3 prevented, 1 dealt; the 3 counters come only at the beginning of the next end step', () => {
    const s0 = game();
    const bear = idOf(s0, 'Test Plain Bear', 'p1');
    const s1 = resolveAll(cast(s0, 'Test Mending Boon', { targets: [{ kind: 'object', id: bear }] }));
    const s2 = zap(s1, bear);
    expect(s2.objects[bear]!.damage).toBe(0);
    expect(s2.objects[bear]!.counters['+0/+1'] ?? 0).toBe(0); // not yet: at the beginning of the next end step
    const s3 = zap(s2, bear);
    expect(s3.objects[bear]!.damage).toBe(1); // the shield had 1 left
    const s4 = toEnd(s3);
    expect(s4.objects[bear]!.counters['+0/+1']).toBe(3);
  });
  it('negative: no damage prevented, no counters', () => {
    const s0 = game();
    const bear = idOf(s0, 'Test Plain Bear', 'p1');
    const s1 = resolveAll(cast(s0, 'Test Mending Boon', { targets: [{ kind: 'object', id: bear }] }));
    const s2 = toEnd(s1);
    expect(s2.objects[bear]!.counters['+0/+1'] ?? 0).toBe(0);
  });
  it('negative: damage to another creature is not prevented and puts no counters on either', () => {
    const s0 = game();
    const bear = idOf(s0, 'Test Plain Bear', 'p1');
    const foe = idOf(s0, 'Test Plain Bear', 'p2');
    const s1 = resolveAll(cast(s0, 'Test Mending Boon', { targets: [{ kind: 'object', id: bear }] }));
    const s2 = zap(s1, foe);
    expect(s2.objects[foe]!.damage).toBe(2);
    const s3 = toEnd(s2);
    expect(s3.objects[bear]!.counters['+0/+1'] ?? 0).toBe(0);
    expect(s3.objects[foe]!.counters['+0/+1'] ?? 0).toBe(0);
  });
  it('negative: damage to a player is not prevented', () => {
    const s0 = game();
    const bear = idOf(s0, 'Test Plain Bear', 'p1');
    const s1 = resolveAll(cast(s0, 'Test Mending Boon', { targets: [{ kind: 'object', id: bear }] }));
    const life = s1.players.find((x) => x.id === 'p2')!.life;
    const s2 = resolveAll(cast(s1, 'Test Zap Two', { targets: [{ kind: 'player', id: 'p2' }] }));
    expect(s2.players.find((x) => x.id === 'p2')!.life).toBe(life - 2);
    expect(toEnd(s2).objects[bear]!.counters['+0/+1'] ?? 0).toBe(0);
  });
});
