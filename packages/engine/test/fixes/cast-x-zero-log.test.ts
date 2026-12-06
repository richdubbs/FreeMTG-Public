/** CR 107.3, 601.2b: the X announced for a spell is in its cast line, 0 included (Endless One cast for {0} enters with no counters). */
import { describe, expect, it } from 'vitest';
import { act, answer, find, scenario } from '../m3/scenario';

describe('cast line names X = 0', () => {
  it('Endless One with no mana: "casts Endless One with X = 0"', () => {
    let s = scenario(['Endless One'], { p1: { hand: ['Endless One'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Endless One', 'hand', 'p1') });
    for (let i = 0; i < 4 && s.pending?.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true });
    expect(s.log.map((l) => l.text)).toContain('Alice casts Endless One with X = 0.');
  }, 60000);
});
