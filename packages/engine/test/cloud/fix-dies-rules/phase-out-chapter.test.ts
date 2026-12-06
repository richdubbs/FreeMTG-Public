/**
 * CR 603.2, 715.2b, 702.26b: a chapter ability that triggered when proliferate put a lore counter on a Saga still triggers when
 * the same spell then phases the Saga out (Ripples of Potential and History of Benalia, real cards from the fixture); a permanent phased out by an earlier
 * instruction does not trigger on a later one.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { answer, castAuto, find, pass, scenario } from '../../m3/scenario';
import { def, full } from './oracle';

const logs = (s: GameState): string[] => s.log.map((l) => l.text);

function drain(s0: GameState, saga: string, phase: boolean): GameState {
  let s = s0;
  for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
    const d = s.pending as unknown as { kind: string; options?: { id: string }[]; items?: { id: string }[] };
    if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: d.options!.filter((o) => o.id === `object:${saga}`).map((o) => o.id) });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: phase ? [saga] : [] });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items!.map((x) => x.id) });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else s = pass(s);
  }
  return s;
}

describe('CR 603.2, 702.26b: a chapter reached before its Saga phases out still triggers', () => {
  it('the cards compile fully', () => {
    for (const n of ['Ripples of Potential', 'History of Benalia']) expect(full(def(n)), n).toBe(true);
  });
  it.each([true, false])('Ripples of Potential proliferates History of Benalia to III (phased out: %s): chapter III triggers', (phase) => {
    let s = scenario(['Ripples of Potential', 'History of Benalia', 'Island'], { p1: { hand: ['Ripples of Potential'], battlefield: [{ name: 'History of Benalia', counters: { lore: 1 } }, 'Island', 'Island'] } });
    const saga = find(s, 'History of Benalia', 'battlefield');
    s = drain(s, saga, false); // chapter II of the lore counter of the first main phase
    expect(s.objects[saga]!.counters?.lore).toBe(2);
    s = drain(castAuto(s, 'Ripples of Potential'), saga, phase);
    if (phase) expect([s.objects[saga]!.counters?.lore, s.objects[saga]!.phasedOut]).toEqual([3, true]);
    else expect(s.objects[saga]).toBeUndefined(); // sacrificed after III (CR 715.4)
    expect(logs(s).some((l) => /^(?:\w+'s )?History of Benalia triggers: III/.test(l))).toBe(true);
  });
});
