/**
 * Bug H2 / A-31 (CR 610.3, 800.4a): what a player exiled "until this leaves the battlefield" (or "until an opponent becomes the monarch") comes back when that
 * player leaves the game: the return is not a spell or ability of the leaver, so the leaver's departure does not stop it.
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState } from '../../../src/index';
import { act, answer, concede, find, mpScenario, namesOn, resolveStack } from './helpers';

const obj = (id: string): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id }] });

function cast(s: GameState, name: string): GameState {
  return act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
}

describe('CR 610.3, 800.4a: cards exiled until the exiler leaves return when its controller leaves the game', () => {
  it('Banisher Priest: Bears return under Bob when Alice concedes', () => {
    let s = mpScenario({ players: 3, cards: ['Banisher Priest', 'Grizzly Bears'], zones: { p1: { battlefield: ['Plains', 'Plains', 'Plains'], hand: ['Banisher Priest'] }, p2: { battlefield: ['Grizzly Bears'] } } });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = cast(s, 'Banisher Priest');
    s = resolveStack(s, [obj(bears)]);
    s = resolveStack(s, [obj(bears)]);
    expect(namesOn(s, 'p2')).not.toContain('Grizzly Bears');
    s = concede(s, 'p1').state;
    expect(namesOn(s, 'p2')).toContain('Grizzly Bears');
  });

  it('another player leaving returns nothing; the owner leaving returns nothing and does not hang', () => {
    for (const leaver of ['p3', 'p2']) {
      let s = mpScenario({ players: 3, cards: ['Banisher Priest', 'Grizzly Bears'], zones: { p1: { battlefield: ['Plains', 'Plains', 'Plains'], hand: ['Banisher Priest'] }, p2: { battlefield: ['Grizzly Bears'] } } });
      const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
      s = cast(s, 'Banisher Priest');
      s = resolveStack(s, [obj(bears)]);
      s = resolveStack(s, [obj(bears)]);
      s = concede(s, leaver as 'p2' | 'p3').state;
      expect(namesOn(s, 'p2')).not.toContain('Grizzly Bears');
      expect(namesOn(s, 'p1')).toContain('Banisher Priest');
    }
  });

  it('Palace Jailer: the Giant returns under Carol when Alice concedes as the monarch', () => {
    let s = mpScenario({ players: 3, cards: ['Palace Jailer', 'Hill Giant'], zones: { p1: { battlefield: ['Plains', 'Plains', 'Plains', 'Plains'], hand: ['Palace Jailer'] }, p3: { battlefield: ['Hill Giant'] } } });
    const giant = find(s, 'Hill Giant', 'battlefield', 'p3');
    s = cast(s, 'Palace Jailer');
    s = resolveStack(s, [obj(giant)]);
    s = resolveStack(s, [obj(giant)]);
    expect(namesOn(s, 'p3')).not.toContain('Hill Giant');
    s = concede(s, 'p1').state;
    expect(namesOn(s, 'p3')).toContain('Hill Giant');
  });
});
