/**
 * "If you cast this spell during your main phase, you may exile up to one other target ..." (Return to Dust): the second target is chosen only when the
 * condition holds as the spell is cast (CR 601.2c, 115.1): cast at instant speed outside the caster's main phase there is no second target to choose.
 */
import { describe, expect, it } from 'vitest';
import { type GameState } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

const board = (): GameState => scenario(['Return to Dust', 'Sol Ring', 'Ornithopter', 'Plains'], {
  p1: { battlefield: ['Sol Ring', 'Ornithopter'] }, p2: { hand: ['Return to Dust'], battlefield: Array(4).fill('Plains') } });

describe('Return to Dust asks for its second target only when cast in the caster\'s main phase', () => {
  it('cast by p2 in p1\'s main phase: one target', () => {
    let s = pass(board()); // p2 gets priority in p1's main phase
    expect(s.pending?.player).toBe('p2');
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Return to Dust', 'hand', 'p2') });
    expect(s.pending?.kind).toBe('chooseTargets');
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Sol Ring', 'battlefield') }] });
    expect(s.pending?.kind).not.toBe('chooseTargets');
  });

  it('cast by p1 in p1\'s main phase: the second target is asked', () => {
    let s = scenario(['Return to Dust', 'Sol Ring', 'Ornithopter', 'Plains'], {
      p1: { hand: ['Return to Dust'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Sol Ring', 'Ornithopter'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Return to Dust', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Sol Ring', 'battlefield') }] });
    expect(s.pending?.kind).toBe('chooseTargets');
  });
});
