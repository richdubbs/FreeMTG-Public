/** A player told to discard by another player's spell is asked with the spell's name, so they know what asks them (CR 701.9b, 608.2d). */
import { describe, expect, it } from 'vitest';
import { viewFor } from '../../src/index';
import { castAuto, passBoth, scenario } from '../m3/scenario';

describe('discard prompt names its source', () => {
  it("Chain of Smog: the targeted player's discard choice names the spell", () => {
    let s = scenario(['Chain of Smog', 'Swamp', 'Grizzly Bears', 'Forest'], { p1: { hand: ['Chain of Smog'], battlefield: ['Swamp', 'Swamp'] }, p2: { hand: ['Grizzly Bears', 'Forest', 'Forest'] } });
    s = castAuto(s, 'Chain of Smog', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] });
    s = passBoth(s);
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p2', prompt: 'Chain of Smog: choose 2 cards to discard.' });
    expect(viewFor(s, 'p2').pending?.prompt).toBe('Chain of Smog: choose 2 cards to discard.');
  });
});
