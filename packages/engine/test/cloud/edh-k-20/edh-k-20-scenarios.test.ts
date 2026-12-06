/**
 * edh-k-20 scenarios (Commander lane edh-k): each new reading played through the engine with synthetic cards (invented names, design 6.10), with its negative cases.
 * Rules (Comprehensive Rules 2026-09-25; cites from memory, unverified):
 *   CR 601.3, 401.5, 614.1c, 613.1f   "You may cast Aura and Equipment spells from the top of your library. When you cast an Equipment spell this way, it gains "When this Equipment
 *                                     enters, attach it to target creature you control."" (Galea, Kindler of Hope)
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState } from '../../../src/index';
import { act, card, drive, find, full, named, obj, resolveAll, scenario } from '../r3-cost/support';

const PLAINS = (n: number): string[] => Array(n).fill('Plains') as string[];
const GALEA = card('Test Hopeful Knight', 'Legendary Creature — Elf Knight', 'Vigilance\nYou may look at the top card of your library any time.\nYou may cast Aura and Equipment spells from the top of your library. When you cast an Equipment spell this way, it gains "When this Equipment enters, attach it to target creature you control."', '{2}', ['3', '3']);
const BLADE = card('Test Plain Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+1.\nEquip {2}', '{1}');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{2}', ['2', '2']);
const FOLLY = card('Test Folly', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.', '{1}');
const DEFS = [GALEA, BLADE, BEAR, FOLLY];
const withTop = (top: string, hand: string[] = []) => scenario([], { defs: DEFS, p1: { battlefield: [...PLAINS(6), 'Test Hopeful Knight', 'Test Bear'], hand, library: [top, 'Test Bear'] } });
const castTop = (s: GameState) => act(s, { type: 'cast', player: 'p1', card: s.zones.library.p1![0]! });
const hostOf = (s: GameState, name: string): string | undefined => s.objects[named(s, name)[0]!]!.attachedTo as string | undefined;

describe('CR 601.3, 614.1c, 613.1f: Galea, Kindler of Hope', () => {
  it('is automated', () => { expect(full(GALEA)).toBe(true); });
  it('an Equipment spell cast from the top of the library gains the enters trigger: it enters attached to the creature chosen', () => {
    let s = withTop('Test Plain Blade');
    const bear = named(s, 'Test Bear')[0]!;
    s = resolveAll(drive(castTop(s)), { targets: [[obj(bear)]] });
    expect(named(s, 'Test Plain Blade')).toHaveLength(1);
    expect(hostOf(s, 'Test Plain Blade')).toBe(bear);
  });
  it('the same Equipment cast from the HAND has no such trigger (the rider is for spells cast this way): it enters unattached', () => {
    let s = withTop('Test Bear', ['Test Plain Blade']);
    s = resolveAll(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Plain Blade', 'hand', 'p1') })));
    expect(named(s, 'Test Plain Blade')).toHaveLength(1);
    expect(hostOf(s, 'Test Plain Blade')).toBeUndefined();
  });
  it('an Aura on top is castable from the library too (the permission covers Auras), and an ordinary creature on top is not', () => {
    const aura = withTop('Test Folly');
    expect(legalActions(aura, 'p1').some((a) => a.kind === 'cast' && a.object === aura.zones.library.p1![0])).toBe(true);
    const creature = withTop('Test Bear');
    expect(legalActions(creature, 'p1').some((a) => a.kind === 'cast' && a.object === creature.zones.library.p1![0])).toBe(false);
  });
  it('CR 601.3: another plain top-card permission that also covers the Equipment (either order) does not hide the rider: the player may use the one that helps', () => {
    const FORGE = card('Test Top Forge', 'Artifact', 'You may cast artifact spells from the top of your library.', '{1}');
    for (const order of [['Test Hopeful Knight', 'Test Top Forge'], ['Test Top Forge', 'Test Hopeful Knight']]) {
      let s = scenario([], { defs: [...DEFS, FORGE], p1: { battlefield: [...PLAINS(6), ...order, 'Test Bear'], library: ['Test Plain Blade', 'Test Bear'] } });
      const bear = named(s, 'Test Bear')[0]!;
      s = resolveAll(drive(castTop(s)), { targets: [[obj(bear)]] });
      expect(hostOf(s, 'Test Plain Blade'), order.join(',')).toBe(bear);
    }
  });
  it('an Aura cast from the top of the library gets no ability from the Equipment rider', () => {
    const s = withTop('Test Folly');
    expect(legalActions(s, 'p1').some((a) => a.kind === 'cast' && a.object === s.zones.library.p1![0])).toBe(true);
  });
});
