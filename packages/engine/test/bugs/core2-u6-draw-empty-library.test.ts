/**
 * A draw of many cards from a library that runs out: only the first draw from the empty library matters (CR 121.4, 704.5b; cited from memory), so the engine
 * stops there instead of attempting (and logging) every remaining draw.
 */
import { describe, expect, it } from 'vitest';
import { createGame, type GameState } from '../../src/index';
import { act, castAuto, pass, scenario } from '../m3/scenario';
import { compiledDefs } from '../fixtures';

function disciple(power: number): GameState {
  let s = scenario(['Disciple of Bolas', 'Grizzly Bears', 'Swamp'], {
    p1: { hand: ['Disciple of Bolas'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', { name: 'Grizzly Bears', counters: { '+1/+1': power - 2 } }] } }); // library: 20 Plains
  s = castAuto(s, 'Disciple of Bolas');
  while (s.pending && s.zones.stack.length) {
    s = s.pending.kind === 'chooseObjects' ? act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'chooseObjects', ids: [s.pending.options[0]!] } }) : pass(s);
  }
  return s;
}

describe('drawing more cards than the library holds', () => {
  it('a million cards: the library is drawn, one failed draw is recorded, the player loses, quickly and with a short log', () => {
    const t0 = Date.now();
    const s = disciple(1_000_000);
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(s.log.length).toBeLessThan(1000);
    expect(s.log.filter((l) => /attempts to draw from an empty library/.test(l.text))).toHaveLength(1);
    expect(s.zones.library.p1).toHaveLength(0);
    expect(s.zones.hand.p1).toHaveLength(20);
    expect(s.result?.winner).toBe('p2');
  });

  it('negative: a draw the library covers draws every card and records no failed draw', () => {
    const s = disciple(5);
    expect(s.zones.hand.p1).toHaveLength(5);
    expect(s.players.find((p) => p.id === 'p1')!.drewFromEmptyLibrary).toBeFalsy();
    expect(s.result).toBeFalsy();
  });

  it('a starting hand larger than the deck: the deal stops at the first failed draw', () => {
    const t0 = Date.now();
    const s = createGame({ seed: 'u6', defs: compiledDefs(['Plains']),
      players: [{ name: 'A', deck: Array<string>(40).fill('Plains') }, { name: 'B', deck: Array<string>(40).fill('Plains') }],
      options: { startingPlayer: 'p1', skipMulligans: true, startingHandSize: 1000 } } as Parameters<typeof createGame>[0]);
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(s.log.length).toBeLessThan(1000);
  });
});
