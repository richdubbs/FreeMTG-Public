/**
 * edh-j-393: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings). Each test is named after the rule it checks, with its negative case.
 *
 *   CR 303.4f, 603.6a, 707.2   "When ~ enters attached to a creature, each other nontoken creature you control becomes a copy of that creature." (Infinite Reflection)
 *   CR 614.1c, 614.12, 707.5   "Nontoken creatures you control enter as a copy of enchanted creature." (Infinite Reflection)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, find, scenario } from '../../m3/scenario';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const BEAR = card('Test Grizzly', 'Creature — Bear', 'Trample', ['4', '4']);
const ELF = card('Test Elf', 'Creature — Elf', '', ['1', '1']);
const WOLF = card('Test Wolf', 'Creature — Wolf', 'Haste', ['3', '2']);
const MIRROR = card('Test Mirror Aura', 'Enchantment — Aura', 'Enchant creature\nWhen this Aura enters attached to a creature, each other nontoken creature you control becomes a copy of that creature.');
const SHADOW = card('Test Shadow Aura', 'Enchantment — Aura', 'Enchant creature\nNontoken creatures you control enter as a copy of enchanted creature.');
const nameOf = (s: GameState, id: ObjectId): string => getChars(s, id)!.name;
const on = (s: GameState, defId: string, player?: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (player === undefined || s.objects[id]!.controller === player));
const castAura = (s: GameState, aura: string, target: ObjectId): GameState => {
  const cast = act(s, { type: 'cast', player: 'p1', card: find(s, aura, 'hand', 'p1') });
  return resolveAll(cast, { targets: [{ kind: 'object', id: target }] });
};

describe('CR 303.4f, 603.6a, 707.2: "When ~ enters attached to a creature, each other nontoken creature you control becomes a copy of that creature."', () => {
  it('is full', () => expect(full(MIRROR)).toBe(true));
  const run = (): { s: GameState; bear: ObjectId } => {
    const s0 = scenario([], { defs: [BEAR, ELF, WOLF, MIRROR], p1: { hand: ['Test Mirror Aura'], battlefield: ['Test Grizzly', 'Test Elf'] }, p2: { battlefield: ['Test Wolf'] } });
    const bear = on(s0, 'Test Grizzly')[0]!;
    return { s: castAura(s0, 'Test Mirror Aura', bear), bear };
  };
  it('my other creature becomes a copy of the enchanted one; the enchanted one and an opponent\'s creature are unchanged', () => {
    const { s, bear } = run();
    const elf = on(s, 'Test Elf')[0]!;
    expect(nameOf(s, elf)).toBe('Test Grizzly');
    expect(Number(getChars(s, elf)!.power)).toBe(4);
    expect(nameOf(s, bear)).toBe('Test Grizzly');
    expect(nameOf(s, on(s, 'Test Wolf', 'p2')[0]!)).toBe('Test Wolf');
  });
  it('the Aura entered attached to the creature it enchants (CR 303.4f)', () => {
    const { s, bear } = run();
    const aura = on(s, 'Test Mirror Aura')[0]!;
    expect(s.objects[aura]!.attachedTo).toBe(bear);
  });
});

describe('CR 614.1c, 614.12, 707.5: "Nontoken creatures you control enter as a copy of enchanted creature."', () => {
  it('is full', () => expect(full(SHADOW)).toBe(true));
  const run = (caster: 'p1' | 'p2'): GameState => {
    const s0 = scenario([], { defs: [BEAR, ELF, WOLF, SHADOW], p1: { hand: ['Test Shadow Aura', 'Test Elf'], battlefield: ['Test Grizzly'] }, p2: { battlefield: [] } });
    const bear = on(s0, 'Test Grizzly')[0]!;
    const s1 = castAura(s0, 'Test Shadow Aura', bear);
    if (caster === 'p1') return settle(act(s1, { type: 'cast', player: 'p1', card: find(s1, 'Test Elf', 'hand', 'p1') }));
    return s1;
  };
  it('a creature I cast enters as a copy of the enchanted creature', () => {
    const s = resolveAll(run('p1'));
    const copies = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && nameOf(s, id) === 'Test Grizzly');
    expect(copies.length).toBe(2);
    expect(on(s, 'Test Elf', 'p1').length).toBe(1);
  });
  it('negative: without the Aura the creature enters as itself (a creature cast before the Aura is untouched)', () => {
    const s0 = scenario([], { defs: [BEAR, ELF], p1: { hand: ['Test Elf'], battlefield: ['Test Grizzly'] } });
    const s = resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Elf', 'hand', 'p1') }));
    expect(nameOf(s, on(s, 'Test Elf', 'p1')[0]!)).toBe('Test Elf');
  });
  it('negative: an opponent\'s creature entering is not a copy (the replacement is for creatures I control)', () => {
    const s0 = scenario([], { defs: [BEAR, WOLF, SHADOW], p1: { hand: ['Test Shadow Aura'], battlefield: ['Test Grizzly'] }, p2: { hand: ['Test Wolf'] } });
    const s1 = castAura(s0, 'Test Shadow Aura', on(s0, 'Test Grizzly')[0]!);
    expect(on(s1, 'Test Shadow Aura').length).toBe(1);
    expect(s1.zones.battlefield.some((id) => s1.objects[id]!.controller === 'p2')).toBe(false);
  });
});
