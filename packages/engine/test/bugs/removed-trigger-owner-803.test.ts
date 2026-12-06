/**
 * A trigger with no legal target (CR 603.3d) never goes on the stack, so its "X triggers: ..." line was never told whose it is, while a trigger that
 * does go on the stack reads "Bob's Sea Gate Oracle triggers: ...". The trigger line names the controller in both cases.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { castAuto, passBoth, scenario } from '../m3/scenario';

const texts = (s: GameState): string[] => s.log.map((e) => e.text);

describe('a trigger removed for want of a target says whose it is', () => {
  it('CR 603.3d: Gravedigger with an empty graveyard', () => {
    let s = scenario(['Gravedigger', 'Swamp'], { p1: { hand: ['Gravedigger'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp'] } });
    s = passBoth(castAuto(s, 'Gravedigger'));
    const t = texts(s);
    const i = t.indexOf('Gravedigger\'s triggered ability is removed from the stack: there is no legal target for "target creature card from your graveyard".');
    expect(i).toBeGreaterThan(0);
    expect(t[i - 1]).toMatch(/^Alice's Gravedigger triggers: When Gravedigger enters/);
  });
});
