/**
 * Turntimber Symbiosis (CR 712.8, 122.6, 614.1c): "Look at the top seven cards of your library. You may put a creature card from among them onto the
 * battlefield. If that card has mana value 3 or less, it enters with three additional +1/+1 counters on it. Put the rest on the bottom of your library in a
 * random order." Cast as its front face from the hand.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { answer, castAuto, find, pass, scenario } from '../m3/scenario';

const NAME = 'Turntimber Symbiosis // Turntimber, Serpentine Wood';

function cast(creature: string): GameState {
  let s = scenario([NAME, 'Forest', creature], {
    p1: { hand: [NAME], battlefield: Array(7).fill('Forest'), library: [creature, 'Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'] },
  });
  s = castAuto(s, NAME, { face: 0 });
  for (let i = 0; i < 6 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

function choose(s: GameState, name: string): GameState {
  expect(s.pending?.kind).toBe('chooseObjects');
  return answer(s, { kind: 'chooseObjects', ids: [find(s, name, 'library', 'p1')] });
}

describe('Turntimber Symbiosis puts a creature from the top seven onto the battlefield', () => {
  it('a creature of mana value 3 or less enters with three additional +1/+1 counters', () => {
    const s = choose(cast('Grizzly Bears'), 'Grizzly Bears');
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    expect(s.objects[bears]!.counters['+1/+1']).toBe(3);
    expect(s.zones.library.p1!.some((id) => s.objects[id]!.defId === 'Grizzly Bears')).toBe(false);
  });
  it('a creature of mana value 4 enters without counters', () => {
    const s = choose(cast('Hill Giant'), 'Hill Giant');
    const giant = find(s, 'Hill Giant', 'battlefield', 'p1');
    expect(s.objects[giant]!.counters['+1/+1'] ?? 0).toBe(0);
  });
});
