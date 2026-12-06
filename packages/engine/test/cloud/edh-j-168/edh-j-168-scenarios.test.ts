/**
 * edh-j-168: Rock Hydra's damage prevention played through the engine with synthetic cards (invented names, design 6.10). CR 615.1, 615.7, 122.1 (cites from memory, unverified).
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
// ---- "For each 1 damage that would be dealt to ~, if it has a +1/+1 counter on it, remove a +1/+1 counter from it and prevent that 1 damage." (Rock Hydra's wording) -------------------------
import { scenario } from '../../m3/scenario';
import { cast, card as cmdCard, counters as countersOf, full, resolveAll } from '../cmd3/helpers';

describe('edh-j-168: damage to the creature is prevented as far as it has +1/+1 counters, one counter removed for each point (CR 615.1, 615.7, 122.1)', () => {
  const ROCK = cmdCard('Test Stone Hydra', 'Creature — Hydra', 'For each 1 damage that would be dealt to this creature, if it has a +1/+1 counter on it, remove a +1/+1 counter from it and prevent that 1 damage.', ['2', '2']);
  const BOLT2 = cmdCard('Test Spark Two', 'Instant', 'Test Spark Two deals 2 damage to target creature.');
  const BOLT5 = cmdCard('Test Spark Five', 'Instant', 'Test Spark Five deals 5 damage to target creature.');
  const game = (cn: Record<string, number>) => scenario([], { defs: [ROCK, BOLT2, BOLT5], p1: { hand: ['Test Spark Two', 'Test Spark Five'] }, p2: { battlefield: [{ name: 'Test Stone Hydra', counters: cn }] } });
  const hit = (s: GameState, spell: string): GameState => {
    const hydra = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Stone Hydra')!;
    return resolveAll(cast(s, spell, { targets: [{ kind: 'object', id: hydra }] }));
  };
  const hydraOf = (s: GameState): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Stone Hydra') ?? '';
  it('the card compiles fully automated', () => expect(full(ROCK)).toBe(true));
  it('more counters than damage: all the damage is prevented and that many counters are removed', () => {
    const s = hit(game({ '+1/+1': 4 }), 'Test Spark Two');
    expect(s.objects[hydraOf(s)]?.damage).toBe(0);
    expect(countersOf(s, hydraOf(s), '+1/+1')).toBe(2);
  });
  it('fewer counters than damage: only that many points are prevented, the rest is dealt, and no counter is left', () => {
    const s = hit(game({ '+1/+1': 2 }), 'Test Spark Five');
    expect(countersOf(s, hydraOf(s), '+1/+1')).toBe(0);
    // 3 points of damage on a creature with no counter left (a 2/2 with two +1/+1 counters is 4/4 until they are removed, then 2/2): it dies
    expect(hydraOf(s)).toBe('');
  });
  it('negative: without a +1/+1 counter nothing is prevented (other counters do not count)', () => {
    const s = hit(game({ time: 3 }), 'Test Spark Two');
    expect(hydraOf(s)).toBe('');
  });
});
