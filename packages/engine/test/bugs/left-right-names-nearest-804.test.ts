/**
 * CR 101.4, 614.12a: "As Pramikon, Sky Rampart enters, choose left or right." in a game of three or more players: the question says which way is which (left is the next
 * player in turn order) and who the nearest opponent on each side is for the chooser, instead of a bare "left" / "right".
 */
import { describe, expect, it } from 'vitest';
import { act, mpScenario } from '../m12/rules/helpers';
import { castAuto } from '../m3/scenario';

describe('Pramikon, Sky Rampart in a four-player game', () => {
  it('labels left and right with the nearest player that way', () => {
    let s = mpScenario({ players: 4, cards: ['Pramikon, Sky Rampart', 'Island', 'Mountain'], zones: { p1: { hand: ['Pramikon, Sky Rampart'], battlefield: ['Island', 'Mountain', 'Plains'] } } });
    s = castAuto(s, 'Pramikon, Sky Rampart');
    for (let i = 0; i < 10 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
    const d = s.pending as { kind: string; prompt: string; options: { id: string; label: string }[] };
    expect(d.kind).toBe('chooseOption');
    expect(d.prompt).toBe('As Pramikon, Sky Rampart enters, choose left or right.');
    expect(d.options.map((o) => o.label)).toEqual(['left (the next player in turn order; for you: Bob)', 'right (the player before in turn order; for you: Dan)']);
  });
});
