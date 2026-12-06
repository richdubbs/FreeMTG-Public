/**
 * Tribute (CR 702.104a-b): the opponent asked whether to pay tribute is told what happens if they don't: the creature's "if tribute wasn't paid" ability,
 * in the card's words.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

const payAll = (s: GameState): GameState => { while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true }); return s; };

describe('the tribute question', () => {
  it('Pharagax Giant: says what happens if tribute is not paid', () => {
    let s = scenario(['Pharagax Giant', 'Mountain'], { p1: { hand: ['Pharagax Giant'], battlefield: Array(5).fill('Mountain') }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Pharagax Giant', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.player).toBe('p2');
    expect(s.pending?.prompt).toBe('Tribute 2: have Pharagax Giant enter with 2 +1/+1 counters on it? If you don\'t: "When Pharagax Giant enters, if tribute wasn\'t paid, Pharagax Giant deals 5 damage to each opponent."');
  });
});
