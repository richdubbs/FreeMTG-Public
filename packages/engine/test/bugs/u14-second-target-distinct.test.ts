/**
 * "Move a counter from target permanent you control onto a second target permanent." (Nesting Grounds): "a second target" is a target different from the first
 * (CR 115.3; ruling of Daghatar the Adamant: the two targets must be different; cites from memory, unverified), whatever the first target's description.
 */
import { describe, expect, it } from 'vitest';
import { act, answer, find, scenario } from '../m3/scenario';
import { activations } from '../cloud/r3-cost/support';
import { card, full } from '../cloud/r3-cost/support';
import type { GameState } from '../../src/index';

const NEST = card('Test Nest', 'Land', '{1}, {T}: Move a counter from target permanent you control onto a second target permanent. Activate only as a sorcery.');
const BONDER = card('Test Bonder', 'Creature — Merfolk', '{U}, {Q}: Move a counter from target creature onto a second target creature.', '{2}{U}', ['3', '3']);
const DEFENSE = card('Test Defense', 'Enchantment', '{4}{W}: Move any number of counters from target permanent you control onto a second target permanent you control.');
const MOVER = card('Test Mover', 'Land', '{1}, {T}: Move one or more counters from target creature you control onto a second target creature.');
const LEGER = card('Test Legerdemain', 'Sorcery', 'Exchange control of target artifact or creature and another target permanent that shares one of those types with it.');
const ROCK = card('Test Rock', 'Artifact', '');
const MTN = card('Test Mtn', 'Basic Land — Mountain', '');
const defs = [NEST, BONDER, DEFENSE, ROCK, MTN];

const secondTarget = (d: ReturnType<typeof card>) => {
  const ab = (d.faces[0]!.abilities as unknown as { effect?: { targets: { id: string; distinctFrom?: string[] }[] } }[]).find((a) => a.effect?.targets.length === 2)!;
  return ab.effect!.targets[1]!;
};

describe('"onto a second target permanent": the second target differs from the first (CR 115.3; Nesting Grounds, Leech Bonder, Resourceful Defense)', () => {
  it('each card is full and its second target is distinct from the first', () => {
    for (const d of [NEST, BONDER, DEFENSE, MOVER]) {
      expect(full(d)).toBe(true);
      expect(secondTarget(d).distinctFrom).toEqual(['t0']);
    }
  });
  it('"another target permanent that shares one of those types with it" still renders and stays automated (Legerdemain)', () => {
    expect(full(LEGER)).toBe(true);
  });
  it('in a game the second target list of Nesting Grounds leaves out the first target, and the counter moves', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Test Nest', 'Test Mtn', { name: 'Test Rock', counters: { charge: 1 } }, 'Test Rock'] }, p2: {}, defs });
    const [rockA, rockB] = s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Rock');
    const [move] = activations(s, 'Test Nest');
    s = act(s, move!.action);
    expect(s.pending?.kind).toBe('chooseTargets');
    expect((s.pending as { objects: string[] }).objects).toContain(rockA);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: rockA! }] });
    expect(s.pending?.kind).toBe('chooseTargets');
    const second = (s.pending as { objects: string[] }).objects;
    expect(second).not.toContain(rockA);
    expect(second).toContain(rockB);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: rockB! }] });
    for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
      if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else break;
    }
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    expect(s.objects[rockA!]!.counters['charge'] ?? 0).toBe(0);
    expect(s.objects[rockB!]!.counters['charge']).toBe(1);
  });
});
