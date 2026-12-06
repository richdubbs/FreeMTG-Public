/**
 * The cast line names whose permanent a spell targets when another player controls one of the same name (targets are public, CR 601.2c, 115.1).
 */
import { describe, expect, it } from 'vitest';
import { act, find, findAll, scenario } from '../m3/scenario';

const lastCast = (s: { log: { text: string }[] }): string => [...s.log].reverse().find((e) => / casts Lightning Bolt/.test(e.text))!.text;

describe('the cast log says whose Grizzly Bears', () => {
  const cast = (s: ReturnType<typeof scenario>, target: string) => {
    let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
    for (let i = 0; i < 10 && t.pending && t.pending.kind !== 'priority'; i++) {
      const d = t.pending;
      if (d.kind === 'chooseTargets') t = act(t, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } } as never);
      else if (d.kind === 'payCost') t = act(t, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'payCost', auto: true } } as never);
      else break;
    }
    return t;
  };

  it('both players have Grizzly Bears: "targeting Grizzly Bears (Bob\'s)"', () => {
    const s = scenario(['Lightning Bolt', 'Mountain', 'Grizzly Bears'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const t = cast(s, findAll(s, 'Grizzly Bears', 'battlefield', 'p2')[0]!);
    expect(lastCast(t)).toMatch(/targeting Grizzly Bears \(Bob's\)\.$/);
  });

  it('only one player has Grizzly Bears: the name alone', () => {
    const s = scenario(['Lightning Bolt', 'Mountain', 'Grizzly Bears'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const t = cast(s, findAll(s, 'Grizzly Bears', 'battlefield', 'p2')[0]!);
    expect(lastCast(t)).toMatch(/targeting Grizzly Bears\.$/);
  });
});
