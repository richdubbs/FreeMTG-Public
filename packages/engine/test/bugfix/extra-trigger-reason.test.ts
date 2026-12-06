/**
 * CR 603.2d: a triggered ability that triggers an additional time records the permanent that made it (PendingTrigger.extraBy, StackInfo.extraBy) and the log
 * says so: Panharmonicon (a permanent entering), Teysa Karlov (a creature dying).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function settle(s0: GameState): GameState {
  let s = s0;
  for (let i = 0; i < 20; i++) {
    const d = s.pending as any;
    if (!d || s.result || d.kind === 'priority') break;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x: any) => x.id) });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
    else throw new Error(`unexpected ${d.kind}`);
  }
  return s;
}
const extraOnStack = (s: GameState): (string | undefined)[] => s.zones.stack.map((id) => s.objects[id]!.stack?.extraBy);

describe('CR 603.2d: the additional triggering names its cause', () => {
  it('Panharmonicon: the second Mulldrifter trigger is marked and logged', () => {
    let s = scenario(['Panharmonicon', 'Mulldrifter', 'Island'], { p1: { hand: ['Mulldrifter'], battlefield: ['Panharmonicon', ...(Array(5).fill('Island') as string[])] } });
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Mulldrifter', 'hand') }));
    s = settle(pass(pass(s)));
    expect(extraOnStack(s).sort()).toEqual(['Panharmonicon', undefined]);
    expect(s.log.filter((l) => /triggers an additional time because of Panharmonicon\.$/.test(l.text))).toHaveLength(1);
  });
  it('Teysa Karlov: a dying creature makes Blood Artist trigger again, named on the stack', () => {
    let s = scenario(['Teysa Karlov', 'Blood Artist', 'Wrath of God', 'Grizzly Bears', 'Plains'], {
      p1: { hand: ['Wrath of God'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Grizzly Bears'] },
      p2: { battlefield: ['Blood Artist', 'Teysa Karlov'] },
    });
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Wrath of God', 'hand') }));
    s = settle(pass(pass(s)));
    const extras = extraOnStack(s).filter((x) => x !== undefined);
    expect(extras.length).toBeGreaterThan(0);
    expect(extras.every((x) => x === 'Teysa Karlov')).toBe(true);
    expect(s.log.some((l) => /^Blood Artist's ability triggers an additional time because of Teysa Karlov\.$/.test(l.text))).toBe(true);
  });
  it('negative: with no doubler nothing is marked or logged', () => {
    let s = scenario(['Mulldrifter', 'Island'], { p1: { hand: ['Mulldrifter'], battlefield: Array(5).fill('Island') as string[] } });
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Mulldrifter', 'hand') }));
    s = settle(pass(pass(s)));
    expect(extraOnStack(s)).toEqual([undefined]);
    expect(s.log.some((l) => /additional time because of/.test(l.text))).toBe(false);
  });
});
