/**
 * Round edh-j-506 (Agrus Kos, Eternal Soldier): "Whenever ~ becomes the target of an ability that targets only it, you may pay {1}{R/W}. If you do, copy that ability for each other creature
 * you control that ability could target. Each copy targets a different one of those creatures.", played through the engine with synthetic cards.
 *   CR 603.2, 115.9c      the trigger needs an ability whose one target is the creature itself
 *   CR 707.10c, 115.1     one copy of the ability for each other creature its controller... that the ability could target, each targeting only that creature
 *   CR 118.1              the payment is optional and the copies are made only if it is paid
 * The CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { activations, act, card, drive, find, full, obj, resolveAll, scenario } from '../r3-cost/support';

const KNIGHT = card('Test Hedron Knight', 'Creature — Soldier', 'Whenever ~ becomes the target of an ability that targets only it, you may pay {1}{R/W}. If you do, copy that ability for each other creature you control that ability could target. Each copy targets a different one of those creatures.', '{3}', ['3', '3']);
const FOX = card('Test Sprout Fox', 'Creature — Fox', '', '{1}', ['1', '1']);
const OWL = card('Test Sprout Owl', 'Creature — Bird', '', '{1}', ['1', '1']);
const WARDED = card('Test Red Ward', 'Creature — Wall', 'Protection from artifacts', '{1}', ['2', '2']);
const FOE = card('Test Foe Bear', 'Creature — Bear', '', '{1}', ['1', '1']);
const PINGER = card('Test Pinger', 'Artifact', '{0}: Test Pinger deals 1 damage to target creature.', '{1}');
const TWIN = card('Test Twin Pinger', 'Artifact', '{0}: Test Twin Pinger deals 1 damage to each of up to two target creatures.', '{1}');
const DEFS = [KNIGHT, FOX, OWL, WARDED, FOE, PINGER, TWIN];

const setup = () => scenario(['Mountain'], { defs: DEFS, p1: { battlefield: ['Mountain', 'Mountain', 'Test Hedron Knight', 'Test Sprout Fox', 'Test Sprout Owl', 'Test Red Ward', 'Test Pinger', 'Test Twin Pinger'] }, p2: { battlefield: ['Test Foe Bear'] } });
const ping = (s: GameState, at: string, owner: 'p1' | 'p2', yes: boolean, who = 'Test Pinger'): GameState =>
  resolveAll(drive(act(s, activations(s, who)[0]!.action), { targets: [[obj(find(s, at, 'battlefield', owner))]] }), { yes: [yes] });
const damage = (s: GameState, name: string, owner: 'p1' | 'p2' = 'p1'): number => s.objects[find(s, name, 'battlefield', owner)]!.damage;
const alive = (s: GameState, name: string): boolean => s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === name);
const tapped = (s: GameState): number => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Mountain' && s.objects[id]!.tapped).length;

describe('Agrus Kos, Eternal Soldier: copies of an ability that targets only it', () => {
  it('is automated', () => { expect(full(KNIGHT)).toBe(true); });
  it('paid: each other creature you control that the ability could target gets a copy (the fox and the owl die); the knight takes the original; the opponent\'s creature and the protected one are left alone', () => {
    const s = ping(setup(), 'Test Hedron Knight', 'p1', true);
    expect(damage(s, 'Test Hedron Knight')).toBe(1);
    expect(alive(s, 'Test Sprout Fox')).toBe(false);
    expect(alive(s, 'Test Sprout Owl')).toBe(false);
    expect(damage(s, 'Test Red Ward')).toBe(0); // protection from artifacts: the ability cannot target it
    expect(damage(s, 'Test Foe Bear', 'p2')).toBe(0);
    expect(tapped(s)).toBe(2); // {1}{R/W}
  });
  it('not paid: no copy', () => {
    const s = ping(setup(), 'Test Hedron Knight', 'p1', false);
    expect(damage(s, 'Test Hedron Knight')).toBe(1);
    expect(alive(s, 'Test Sprout Fox')).toBe(true);
    expect(alive(s, 'Test Sprout Owl')).toBe(true);
    expect(tapped(s)).toBe(0);
  });
  it('an ability that targets another creature does not trigger it', () => {
    const s = ping(setup(), 'Test Sprout Fox', 'p1', true);
    expect(alive(s, 'Test Sprout Fox')).toBe(false);
    expect(alive(s, 'Test Sprout Owl')).toBe(true);
    expect(damage(s, 'Test Hedron Knight')).toBe(0);
  });
  it('an ability with two targets (the knight and another) is not "only it": no copy', () => {
    const s0 = setup();
    const s = resolveAll(drive(act(s0, activations(s0, 'Test Twin Pinger')[0]!.action), { targets: [[obj(find(s0, 'Test Hedron Knight', 'battlefield', 'p1')), obj(find(s0, 'Test Sprout Fox', 'battlefield', 'p1'))]] }), { yes: [true] });
    expect(alive(s, 'Test Sprout Owl')).toBe(true);
    expect(damage(s, 'Test Hedron Knight')).toBe(1);
  });
});
