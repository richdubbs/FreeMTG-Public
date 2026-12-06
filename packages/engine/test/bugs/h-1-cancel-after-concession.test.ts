/**
 * Cancelling an action that a concession re-ran (CR 734.1, 104.3a, 800.4a): the action is reversed and the game goes on from the state after the
 * concession, with a decision pending, as it does when nobody conceded.
 */
import { describe, expect, it } from 'vitest';
import { applyAction } from '../../src/index';
import { act, concede, find, mpScenario } from '../m12/rules/helpers';

const start = () => {
  let s = mpScenario({ players: 4, cards: ['Grizzly Bears', 'Forest'], zones: { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] } } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand', 'p1') });
  expect(s.pending?.kind).toBe('payCost');
  return s;
};

describe('cancel after a concession during a payment', () => {
  it('the caster gets priority again and the game goes on without the leaver', () => {
    let s = concede(start(), 'p3').state;
    expect(s.pending?.kind).toBe('payCost'); // the cast was re-run, still waiting for the payment
    const r = applyAction(s, { type: 'cancel', player: 'p1' });
    expect(r.error).toBeUndefined();
    s = r.state;
    expect(s.pending?.kind).toBe('priority');
    expect(s.pending?.player).toBe('p1');
    expect(s.suspended).toBeNull();
    expect(s.players.find((p) => p.id === 'p3')!.hasLost).toBe(true);
    expect(s.zones.stack).toHaveLength(0);
    expect(find(s, 'Grizzly Bears', 'hand', 'p1')).toBeDefined(); // the cast is reversed
    expect(s.log.at(-1)!.text).toMatch(/cancels\./);
    // the game is not stuck: the passes go round the three players left
    for (const p of ['p1', 'p2', 'p4']) {
      expect(s.pending?.kind).toBe('priority');
      expect(s.pending?.player).toBe(p);
      s = act(s, { type: 'pass', player: p });
    }
    expect(s.pending?.kind).toBe('priority');
  });

  it('gives the same priority as a cancel without the concession', () => {
    const plain = applyAction(start(), { type: 'cancel', player: 'p1' }).state;
    const after = applyAction(concede(start(), 'p3').state, { type: 'cancel', player: 'p1' }).state;
    expect(after.pending?.kind).toBe(plain.pending?.kind);
    expect(after.pending?.player).toBe(plain.pending?.player);
    expect(after.priority).toEqual(plain.priority);
  });
});
