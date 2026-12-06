/**
 * Bug B-3: "Each player shuffles their hand and graveyard into their library, then draws seven cards" (Timetwister, Day's Undoing). Every player
 * shuffles first, then every player draws (CR 608.2c, 101.4; unverified): a card one player is given while another draws (Alms Collector) is not
 * shuffled away by a shuffle that comes after it.
 */
import { describe, expect, it } from 'vitest';
import { answer, scenario } from '../m5/helpers';
import { cast } from '../m5/cr-examples/helpers';
import { pass } from '../m3/scenario';
import type { GameState } from '../../src/index';

function settle(s: GameState): GameState {
  for (let i = 0; i < 60; i++) {
    const d = s.pending as { kind: string } | null;
    if (!d || (d.kind === 'priority' && s.zones.stack.length === 0)) return s;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected ${d.kind}`);
  }
  return s;
}

describe('B-3: every player shuffles, then every player draws', () => {
  for (const spell of ['Timetwister', "Day's Undoing"]) {
    it(`${spell} with the opponent's Alms Collector: the card Alms Collector gives stays in its owner's hand`, () => {
      let s = scenario([spell, 'Island', 'Alms Collector'], { p1: { hand: [spell], battlefield: ['Island', 'Island', 'Island'] }, p2: { battlefield: ['Alms Collector'] } });
      s = settle(cast(s, spell));
      expect({ alice: s.zones.hand.p1!.length, bob: s.zones.hand.p2!.length }).toEqual({ alice: 1, bob: 8 });
    }, 60_000);
  }

  it('Timetwister without a replacement: both players end with seven cards and every graveyard is empty', () => {
    let s = scenario(['Timetwister', 'Island'], { p1: { hand: ['Timetwister', 'Island'], graveyard: ['Island'], battlefield: ['Island', 'Island', 'Island'] }, p2: { hand: ['Island'], graveyard: ['Island', 'Island'] } });
    s = settle(cast(s, 'Timetwister'));
    expect({ alice: s.zones.hand.p1!.length, bob: s.zones.hand.p2!.length }).toEqual({ alice: 7, bob: 7 });
    expect(s.zones.graveyard.p2!.length).toBe(0);
    expect(s.zones.graveyard.p1!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toEqual(['Timetwister']);
  }, 60_000);
});
