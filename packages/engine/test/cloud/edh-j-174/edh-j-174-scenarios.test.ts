/**
 * edh-j-174 (Commander replacement worker 17, round 1): the round's readings played through the engine with synthetic cards (invented names, design 6.10). CR cites from memory, unverified.
 *
 *   CR 502.3, 614.1a, 122.1   "Enchanted creature has "If this creature would untap during your untap step, remove a +1/+1 counter from it instead. If you do, untap it."" (Bewitching Leechcraft)
 */
import { describe, expect, it } from 'vitest';
import type { ObjectId, TargetChoice } from '../../../src/index';
import { advanceTo, card, cast, find, full, resolveAll, scenario } from '../r5-cost/support';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2'], ['G']);
const LEECH = card('Test Leech Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has "If this creature would untap during your untap step, remove a +1/+1 counter from it instead. If you do, untap it."', '{0}');

describe('the synthetic cards are automated', () => {
  it('play fully', () => { expect(full(LEECH), JSON.stringify(LEECH.automation)).toBe(true); });
});

describe('"Enchanted creature has "If this creature would untap during your untap step, remove a +1/+1 counter from it instead. If you do, untap it."" (CR 502.3, 614.1a, 122.1; Bewitching Leechcraft)', () => {
  const setup = (counters: number, enchanted = true) => {
    let s = scenario([], { defs: [BEAR, LEECH], p1: { hand: enchanted ? ['Test Leech Aura'] : [], battlefield: ['Test Bear'] } });
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    if (enchanted) s = resolveAll(cast(s, 'Test Leech Aura', { targets: [[obj(bear)]] }));
    s.objects[bear]!.tapped = true;
    if (counters > 0) s.objects[bear]!.counters['+1/+1'] = counters;
    return { s, bear };
  };
  it('with a +1/+1 counter, the untap step removes one counter and the creature untaps', () => {
    const { s: s0, bear } = setup(2);
    const s = advanceTo(s0, 3, 'upkeep');
    expect(s.objects[bear]!.tapped).toBe(false);
    expect(s.objects[bear]!.counters['+1/+1']).toBe(1);
  });
  it('negative: with no +1/+1 counter, it stays tapped (nothing is removed, so it does not untap)', () => {
    const { s: s0, bear } = setup(0);
    const s = advanceTo(s0, 3, 'upkeep');
    expect(s.objects[bear]!.tapped).toBe(true);
  });
  it('negative: a creature that is not enchanted untaps normally and keeps its counters', () => {
    const { s: s0, bear } = setup(2, false);
    const s = advanceTo(s0, 3, 'upkeep');
    expect(s.objects[bear]!.tapped).toBe(false);
    expect(s.objects[bear]!.counters['+1/+1']).toBe(2);
  });
  it('negative: only its controller\'s untap step is replaced (the other player\'s untap step leaves it tapped and keeps the counters)', () => {
    const { s: s0, bear } = setup(2);
    const s = advanceTo(s0, 2, 'upkeep');
    expect(s.objects[bear]!.tapped).toBe(true);
    expect(s.objects[bear]!.counters['+1/+1']).toBe(2);
  });
  it('stun counters: the stun counter is removed instead of untapping, with or without a +1/+1 counter, and the +1/+1 counter stays', () => {
    for (const n of [0, 1]) {
      const { s: s0, bear } = setup(n);
      s0.objects[bear]!.counters['stun'] = 1;
      const s = advanceTo(s0, 3, 'upkeep');
      expect(s.objects[bear]!.tapped).toBe(true);
      expect(s.objects[bear]!.counters['stun'] ?? 0).toBe(0);
      expect(s.objects[bear]!.counters['+1/+1'] ?? 0).toBe(n);
    }
  });
});
