/** CR 608.2d: a choice of cards says what is done with the chosen cards when the card's instruction says it, so the chooser can tell which way to choose. */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

type Pending = { kind: string; player?: string; prompt?: string; options?: string[]; max?: number };

function searchThenAsk(spell: string, found: number): Pending {
  let s: GameState = scenario([spell, 'Island', 'Grizzly Bears', 'Serra Angel', 'Llanowar Elves', 'Forest'], {
    p1: { hand: [spell], battlefield: ['Island', 'Island', 'Island', 'Island'], library: ['Grizzly Bears', 'Serra Angel', 'Llanowar Elves', 'Forest', 'Island'] },
    p2: {},
  });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  for (let g = 0; g < 20; g++) {
    const d = s.pending as unknown as Pending;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'chooseObjects' && d.player === 'p1') s = answer(s, { kind: 'chooseObjects', ids: d.options!.slice(0, Math.min(found, d.max ?? found)) });
    else return d;
  }
  throw new Error('no question for the opponent');
}

describe('a choice says where the chosen cards go', () => {
  it('Intuition: the opponent is told the chosen card goes to the hand and the rest to the graveyard', () => {
    const d = searchThenAsk('Intuition', 3);
    expect(d.player).toBe('p2');
    expect(d.prompt).toBe("Intuition: choose 1 to put into Alice's hand (the rest go into Alice's graveyard)");
  });
  it('Gifts Ungiven: the other way round', () => {
    const d = searchThenAsk('Gifts Ungiven', 4);
    expect(d.player).toBe('p2');
    expect(d.prompt).toBe("Gifts Ungiven: choose 2 to put into Alice's graveyard (the rest go into Alice's hand)");
  });
});
