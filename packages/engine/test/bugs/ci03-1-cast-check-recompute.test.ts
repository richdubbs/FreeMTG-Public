import { describe, expect, it } from 'vitest';
import { legalActions } from '../../src/index';
import { CHARS_CACHE_STATS } from '../../src/rules/characteristics';
import { scenario } from '../m3/scenario';

const BOARD = ['Mycosynth Lattice', "Painter's Servant", 'Conspiracy', 'Encroaching Mycosynth', 'Mountain', 'Island'];
const HAND = ['Serra Angel', 'Hill Giant', 'Shivan Dragon', 'Craw Wurm', 'Air Elemental', 'Giant Spider', 'Lava Axe', 'Murder'];

describe('the castable spells of a hand on a board whose static abilities reach spells', () => {
  it('Mycosynth Lattice, Painter\'s Servant, Conspiracy, Encroaching Mycosynth and eight spells too expensive to cast: no full recompute of the characteristics per spell', () => {
    const s = scenario([...BOARD, ...HAND], { p1: { battlefield: BOARD, hand: HAND } });
    legalActions(s, 'p2'); // the board itself, once
    const before = CHARS_CACHE_STATS.misses;
    const actions = legalActions(s, 'p1');
    const misses = CHARS_CACHE_STATS.misses - before;
    expect(actions.filter((a) => a.kind === 'cast')).toEqual([]);
    // each spell is judged as it would be on the stack (CR 601.2a); with no card in the game able to give assist, a cost floor or a payment option, the
    // per-spell views those would need are not built
    expect(misses).toBeLessThanOrEqual(4); // two per spell before
  });
});
