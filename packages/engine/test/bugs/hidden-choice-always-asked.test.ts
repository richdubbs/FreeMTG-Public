/**
 * A choice among cards only its chooser can see ("Look at the top seven cards of your library. Put up to two land cards from among them ...") is asked even when
 * there is nothing to choose, so the other player cannot tell "no land among them" from "a land, and none was taken" (CR 400.2, 401.5; from memory, unverified).
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '../../src/index';
import { answer, castAuto, pass, scenario } from '../m3/scenario';

const BEARS = Array(7).fill('Grizzly Bears') as string[];
const WITH_FOREST = ['Grizzly Bears', 'Grizzly Bears', 'Forest', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'];

function cast(spell: string, library: string[]): GameState {
  const s = scenario([spell, 'Island', 'Forest', 'Grizzly Bears', 'Lightning Bolt', 'Counterspell'], { p1: { hand: [spell], battlefield: ['Forest', 'Island', 'Island', 'Island'], library }, p2: { battlefield: ['Island'] } });
  return pass(pass(castAuto(s, spell)));
}

/** What Bob sees: the end of the log and the pending decision. */
const bobSees = (s: GameState) => {
  const v = viewFor(s, 'p2');
  return { log: v.log.slice(-3).map((l) => l.text), pending: v.pending === null ? null : { kind: v.pending.kind, player: v.pending.player, prompt: v.pending.prompt } };
};

describe('a choice among hidden cards looks the same to the other player whether or not there is anything to choose', () => {
  for (const spell of ["Cartographer's Survey", 'Commune with Beavers']) {
    it(`${spell}: Bob sees the same wait, then the same log`, () => {
      // with nothing to take, the cards put on the bottom still differ, so the order of the rest is asked in both games (three equal cards would need no order)
      const none = cast(spell, BEARS.map((c, i) => (spell === 'Commune with Beavers' ? (i % 2 === 0 ? 'Lightning Bolt' : 'Counterspell') : c)));
      const some = cast(spell, WITH_FOREST);
      expect(none.pending?.kind).toBe('chooseObjects');
      expect(none.pending?.player).toBe('p1');
      expect(bobSees(none)).toEqual(bobSees(some));
      const after = (s: GameState) => bobSees(answer(s, { kind: 'chooseObjects', ids: [] })).log;
      expect(after(none)).toEqual(after(some));
    });
  }

  it('Mitotic Manipulation: asked with nothing to choose too', () => {
    const s = cast('Mitotic Manipulation', Array(7).fill('Lightning Bolt') as string[]);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect((s.pending as { options: unknown[] }).options).toEqual([]);
  });

  it('Show and Tell: each player is asked about their hand, also with nothing to put onto the battlefield', () => {
    const mk = (hand: string[]) => {
      const s = scenario(['Show and Tell', 'Island', 'Grizzly Bears', 'Lightning Bolt'], { p1: { hand: ['Show and Tell', ...hand], battlefield: ['Island', 'Island', 'Island'] }, p2: { hand: ['Lightning Bolt'], battlefield: ['Island'] } });
      return pass(pass(castAuto(s, 'Show and Tell')));
    };
    const none = mk(['Lightning Bolt']);
    const some = mk(['Grizzly Bears']);
    expect(none.pending?.kind).toBe('chooseObjects');
    expect(bobSees(none)).toEqual(bobSees(some));
  });
});
