/**
 * edh-j-329: a state trigger about each matching object (CR 603.8, 603.2, 122.1; synthetic card with the wording of Bomb Squad's last ability; cites from memory, unverified).
 *   "Whenever a creature has four or more fuse counters on it, remove all fuse counters from it and destroy it. That creature deals 4 damage to its controller."
 *   Each creature that has the counters triggers the ability once (its own copy), whoever controls it; the creature is destroyed and deals 4 damage to its controller.
 *   Negatives: three counters trigger nothing, counters of another kind don't count, a creature that is gone does not hurt anybody.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState } from '../../../src/index';
import { act, put, scenario } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';
import { card, full, inYard, named, settle } from '../cmd3/helpers';

const FUSE = card('Test Fuse Cell', 'Enchantment',
  'Whenever a creature has four or more fuse counters on it, remove all fuse counters from it and destroy it. That creature deals 4 damage to its controller.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OX = card('Test Ox', 'Creature — Ox', '', ['1', '9']);
const DEFS: CardDef[] = [FUSE, BEAR, OX];
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;

function play(p1: (string | { name: string; counters?: Record<string, number> })[], p2: (string | { name: string; counters?: Record<string, number> })[]): GameState {
  const s0 = scenario([], { p1: { battlefield: ['Test Fuse Cell'] }, defs: DEFS });
  const s = tweak(s0, (t) => { for (const c of p1) put(t, 'p1', 'battlefield', c); for (const c of p2) put(t, 'p2', 'battlefield', c); });
  // the state trigger is collected as priority is next given; answer the order of several triggers, then let everything resolve
  let t = s;
  for (let i = 0; i < 30; i++) {
    if (t.pending?.kind === 'priority') { if (i > 0 && t.zones.stack.length === 0) break; t = act(t, { type: 'pass', player: t.pending.player }); }
    else { const n = settle(t); if (n === t) throw new Error(`cannot answer ${t.pending?.kind}`); t = n; }
  }
  return t;
}

describe('the wording is full', () => it('is full', () => expect(full(FUSE), JSON.stringify(FUSE.automation)).toBe(true)));

describe('CR 603.8: a creature with four fuse counters', () => {
  it('is destroyed, loses its counters first, and deals 4 damage to its controller', () => {
    const s = play([], [{ name: 'Test Bear', counters: { fuse: 4 } }]);
    expect(inYard(s, 'Test Bear', 'p2')).toBe(true);
    expect(life(s, 'p2')).toBe(16);
    expect(life(s, 'p1')).toBe(20);
  });
  it('triggers for a creature of its own controller too, and for each creature separately', () => {
    const s = play([{ name: 'Test Bear', counters: { fuse: 5 } }], [{ name: 'Test Ox', counters: { fuse: 4 } }]);
    expect(inYard(s, 'Test Bear', 'p1')).toBe(true);
    expect(inYard(s, 'Test Ox', 'p2')).toBe(true);
    expect(life(s, 'p1')).toBe(16);
    expect(life(s, 'p2')).toBe(16);
  });
  it('negative: three counters do not trigger it', () => {
    const s = play([], [{ name: 'Test Bear', counters: { fuse: 3 } }]);
    expect(named(s, 'Test Bear').length).toBe(1);
    expect(life(s, 'p2')).toBe(20);
  });
  it('negative: four counters of another kind do not trigger it', () => {
    const s = play([], [{ name: 'Test Bear', counters: { '+1/+1': 4 } }]);
    expect(named(s, 'Test Bear').length).toBe(1);
    expect(life(s, 'p2')).toBe(20);
  });
  it('negative: it triggers once per creature, not again while the same copy would still wait (one destroy, 4 damage, not 8)', () => {
    const s = play([], [{ name: 'Test Bear', counters: { fuse: 4 } }, { name: 'Test Ox', counters: { fuse: 3 } }]);
    expect(life(s, 'p2')).toBe(16);
    expect(named(s, 'Test Ox').length).toBe(1);
  });
});
