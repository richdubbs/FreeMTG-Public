/**
 * The computer's plan for its whole turn:
 *  - a mana creature stays home when attacking with it would leave less of the hand castable after combat, two cards counted together, colors included
 *    (CR 508.1f, 601.2g-h): Llanowar Elves with a Forest and a Plains, Grizzly Bears and a second Llanowar Elves in hand;
 *  - a cheap permanent waits when casting it would leave too little mana for a token-making instant that costs more (CR 702.8a, 111.1): Dauntless
 *    Bodyguard with two Plains and Raise the Alarm in hand.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type Action, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const ai = (s: GameState, seed = 'plan'): Action => {
  const v = viewFor(s, s.pending!.player);
  return chooseAction(v, v.pending!, seed);
};
const cardOf = (s: GameState, a: Action): string => s.defs[s.objects[(a as { card: string }).card]!.defId]!.name;

/** Drive p1 with the computer (p2 only passes) until turn `until` begins; the names of the cards p1 cast, and the state after. */
function play(s: GameState, until = 2, p2Bot = false): { s: GameState; cast: string[] } {
  const cast: string[] = [];
  for (let i = 0; i < 300 && s.pending && s.turn.number < until; i++) {
    const d = s.pending;
    const a = d.player === 'p1' || p2Bot ? ai(s) : ({ type: 'pass', player: d.player } as Action);
    if (a.type === 'cast' && d.player === 'p1') cast.push(cardOf(s, a));
    s = act(s, a);
  }
  return { s, cast };
}

describe('a mana creature stays home when its mana pays for two cards after combat', () => {
  it('Forest, Plains, Llanowar Elves; Grizzly Bears and Llanowar Elves in hand: both cast', () => {
    const s = scenario(['Forest', 'Plains', 'Llanowar Elves', 'Grizzly Bears'], {
      p1: { hand: ['Grizzly Bears', 'Llanowar Elves'], battlefield: ['Forest', 'Plains', 'Llanowar Elves'] },
    });
    const r = play(s);
    expect(r.cast.sort()).toEqual(['Grizzly Bears', 'Llanowar Elves']);
    expect(r.s.players.find((p) => p.id === 'p2')!.life).toBe(20);
  });

  it('with a second Forest the Elves still attack and both cards are cast', () => {
    const s = scenario(['Forest', 'Plains', 'Llanowar Elves', 'Grizzly Bears'], {
      p1: { hand: ['Grizzly Bears', 'Llanowar Elves'], battlefield: ['Forest', 'Forest', 'Plains', 'Llanowar Elves'] },
    });
    const r = play(s);
    expect(r.cast.sort()).toEqual(['Grizzly Bears', 'Llanowar Elves']);
    expect(r.s.players.find((p) => p.id === 'p2')!.life).toBe(19);
  });
});

describe('a cheap permanent does not strand a token-making instant', () => {
  it('two Plains, Dauntless Bodyguard and Raise the Alarm: the Bodyguard waits, Raise the Alarm is cast on the opponent\'s turn', () => {
    const s = scenario(['Plains', 'Dauntless Bodyguard', 'Raise the Alarm'], {
      p1: { hand: ['Dauntless Bodyguard', 'Raise the Alarm'], battlefield: ['Plains', 'Plains'] },
    });
    const mine = play(s);
    expect(mine.cast).toEqual([]);
    const theirs = play(mine.s, 3);
    expect(theirs.cast).toContain('Raise the Alarm');
  });

  it('three Plains: the Bodyguard is cast and Raise the Alarm stays payable', () => {
    const s = scenario(['Plains', 'Dauntless Bodyguard', 'Raise the Alarm'], {
      p1: { hand: ['Dauntless Bodyguard', 'Raise the Alarm'], battlefield: ['Plains', 'Plains', 'Plains'] },
    });
    expect(play(s).cast).toEqual(['Dauntless Bodyguard']);
  });

  it('one Plains: Raise the Alarm is not payable this turn, so Elite Vanguard is cast', () => {
    const s = scenario(['Plains', 'Elite Vanguard', 'Raise the Alarm'], {
      p1: { hand: ['Elite Vanguard', 'Raise the Alarm'], battlefield: ['Plains'] },
    });
    expect(play(s).cast).toEqual(['Elite Vanguard']);
  });
});
