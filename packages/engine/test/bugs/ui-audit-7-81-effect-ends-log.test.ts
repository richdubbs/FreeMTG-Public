/**
 * CR 611.2a: when a lasting effect ends because a turn begins, the log names its source ("Gideon of the Trials's effect ends: Player 1's turn begins.")
 * rather than an unnamed "An effect ends".
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer } from '../../src';
import { act, advanceTo, answer, find, legal, pass, scenario } from '../m3/scenario';

const GIDEON = 'Gideon of the Trials';

describe('the log names the effect that ends', () => {
  it("Gideon of the Trials's +1 ends as its controller's next turn begins, and the line names Gideon", () => {
    let s = scenario([GIDEON, 'Grizzly Bears'], { p1: { battlefield: [{ name: GIDEON, counters: { loyalty: 3 } }] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = advanceTo(s, s.turn.number, 'main1');
    const start = s.turn.number;
    s = act(s, legal(s, 'p1', 'activate').find((a) => /\+1: Until your next turn/.test(a.label))!.action);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p2') }] } as DecisionAnswer);
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
    s = advanceTo(s, start + 2, 'upkeep');
    const lines = s.log.map((e) => e.text);
    expect(lines.some((t) => /^Gideon of the Trials's effect ends: .*'s turn begins\.$/.test(t))).toBe(true);
    expect(lines.some((t) => /^An effect ends: /.test(t))).toBe(false);
  });
});
