/**
 * A mana ability the automatic payer leaves to the player (a cost beside {T}, or an "if" beside adding mana) counts for the playable cards with every color
 * it can make (CR 601.2g-h, 605.3a): Gemstone Mine ("{T}, Remove a mining counter from this land: Add one mana of any color. If there are no mining counters
 * on this land, sacrifice it.") and Gemstone Caverns with its luck counter pay the {U}{U} of Jace Beleren with a Plains and an Island, and the automatic
 * payment pays it the same way.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { synthetic } from '../m6/face-down/support';
import { castAuto, find, legal, pool, scenario } from '../m3/scenario';

const TENDO = synthetic('Test Ice Bridge', 'Land', '', 'This land enters with a charge counter on it.\n{T}: Add {C}.\n{T}, Remove a charge counter from this land: Add one mana of any color.');
const CARDS = ['Gemstone Mine', 'Gemstone Caverns', 'Jace Beleren', 'Plains', 'Island'];
const offered = (s: GameState): boolean => legal(s, 'p1', 'cast').some((a) => (a as { card?: string }).card === find(s, 'Jace Beleren', 'hand', 'p1') || a.label.includes('Jace Beleren'));
const board = (third: { name: string; counters?: Record<string, number> }): GameState => scenario(CARDS, { defs: [TENDO], p1: { hand: ['Jace Beleren'], battlefield: ['Plains', 'Island', third] } });

describe('a by-hand mana ability of any color counts for the playable cards (CR 601.2g-h, 605.3a)', () => {
  it('Gemstone Mine with three mining counters: Jace Beleren is offered, and the automatic payment uses the Mine for {U}', () => {
    const s0 = board({ name: 'Gemstone Mine', counters: { mining: 3 } });
    expect(offered(s0)).toBe(true);
    const s = castAuto(s0, 'Jace Beleren');
    expect(s.pending?.kind).not.toBe('payCost');
    expect(s.zones.stack.length).toBe(1);
    expect(s.objects[find(s0, 'Gemstone Mine', 'battlefield', 'p1')]!.counters['mining']).toBe(2);
    expect(pool(s, 'p1')).toBe('');
  });
  it('Gemstone Mine with its last counter: offered, and the Mine is sacrificed as it pays', () => {
    const s0 = board({ name: 'Gemstone Mine', counters: { mining: 1 } });
    expect(offered(s0)).toBe(true);
    const s = castAuto(s0, 'Jace Beleren');
    expect(s.zones.stack.length).toBe(1);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Gemstone Mine')).toBe(false);
  });
  it('Gemstone Mine with no counters: not offered (its cost can\'t be paid, CR 118.3)', () => {
    expect(offered(board({ name: 'Gemstone Mine', counters: {} }))).toBe(false);
  });
  it('Gemstone Caverns with a luck counter: offered and paid; without one it makes only {C}, so not offered', () => {
    const s0 = board({ name: 'Gemstone Caverns', counters: { luck: 1 } });
    expect(offered(s0)).toBe(true);
    expect(castAuto(s0, 'Jace Beleren').zones.stack.length).toBe(1);
    expect(offered(board({ name: 'Gemstone Caverns' }))).toBe(false);
  });
  it('a land with "{T}, Remove a charge counter from this land: Add one mana of any color." agrees: offered with its counter, not without', () => {
    expect(offered(board({ name: 'Test Ice Bridge', counters: { charge: 1 } }))).toBe(true);
    expect(offered(board({ name: 'Test Ice Bridge', counters: {} }))).toBe(false);
  });
});
