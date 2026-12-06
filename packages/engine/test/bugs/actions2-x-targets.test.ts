/**
 * The largest X offered counts the cost reductions that read the targets chosen after X (CR 601.2b-f): Hinata, Dawn-Crowned ("Spells you cast cost {1}
 * less to cast for each target") and Fireball with 12 Mountains: X = 12 at one target costs 12 mana.
 */
import { describe, expect, it } from 'vitest';
import { act, answer, find, scenario } from '../m3/scenario';

describe('X and cost reductions that read the targets', () => {
  it('Hinata and Fireball with 12 Mountains offer X = 12, and one target is paid with 12 mana', () => {
    const s = scenario(['Hinata, Dawn-Crowned', 'Fireball', 'Mountain', 'Grizzly Bears'], {
      p1: { hand: ['Fireball'], battlefield: ['Hinata, Dawn-Crowned', ...Array(12).fill('Mountain')] }, p2: { battlefield: ['Grizzly Bears'] } });
    let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
    const d = t.pending as { kind: string; max?: number; options?: number[] };
    expect(d.kind).toBe('chooseNumber');
    expect(d.max).toBe(12);
    t = answer(t, { kind: 'chooseNumber', n: 12 } as never);
    while (t.pending?.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    expect(t.pending?.kind).toBe('payCost');
    t = answer(t, { kind: 'payCost', auto: true });
    expect(t.zones.stack.length).toBe(1);
  }, 30000);

  it('without Hinata 12 Mountains offer X = 11', () => {
    const s = scenario(['Fireball', 'Mountain', 'Grizzly Bears'], { p1: { hand: ['Fireball'], battlefield: Array(12).fill('Mountain') }, p2: { battlefield: ['Grizzly Bears'] } });
    const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
    expect((t.pending as { max?: number }).max).toBe(11);
  }, 30000);

  it('Hinata and Blaze (one target) with 4 Mountains offer X = 4, not more', () => {
    const s = scenario(['Hinata, Dawn-Crowned', 'Blaze', 'Mountain'], { p1: { hand: ['Blaze'], battlefield: ['Hinata, Dawn-Crowned', ...Array(4).fill('Mountain')] } });
    const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Blaze', 'hand') });
    expect((t.pending as { max?: number }).max).toBe(4);
  }, 30000);

  it('Hinata and Genesis Wave (no target) with 6 Forests offer X = 3', () => {
    const s = scenario(['Hinata, Dawn-Crowned', 'Genesis Wave', 'Forest'], { p1: { hand: ['Genesis Wave'], battlefield: ['Hinata, Dawn-Crowned', ...Array(6).fill('Forest')] } });
    const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Genesis Wave', 'hand') });
    expect((t.pending as { max?: number }).max).toBe(3);
  }, 30000);
});
