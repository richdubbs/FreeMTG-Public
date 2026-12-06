/**
 * With the turn order reversed (Aeon Engine), a player who leaves the game while others have passed: the passes are counted in turn order, so every player
 * still in the game gets priority before the step ends (CR 117.4, 800.4a, 101.4; cited from memory).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { concede, mpScenario, pass } from '../m12/rules/helpers';
import { tweak } from '../m4/helpers';

const reversed = (): GameState => tweak(mpScenario({ players: 4 }), (t) => { t.turn.reversed = true; });

describe('reversed turn order: a leaver among the players who passed', () => {
  it('A and D pass, D concedes while C holds priority: C passes, then B still gets priority', () => {
    let s = reversed();
    const step = s.turn.step;
    expect(s.pending?.player).toBe('p1');
    s = pass(s);
    expect(s.pending?.player).toBe('p4');
    s = pass(s);
    expect(s.pending?.player).toBe('p3');
    s = concede(s, 'p4').state;
    expect(s.priority.passes).toBe(1);
    s = pass(s);
    expect(s.turn.step).toBe(step);
    expect(s.pending?.player).toBe('p2');
  });

  it('the leaver holds priority: it passes to the next player in reversed order', () => {
    let s = reversed();
    s = pass(s); // A
    expect(s.pending?.player).toBe('p4');
    s = concede(s, 'p4').state;
    expect(s.pending?.player).toBe('p3');
    const step = s.turn.step;
    s = pass(s); // C
    expect(s.turn.step).toBe(step);
    expect(s.pending?.player).toBe('p2');
  });
});
