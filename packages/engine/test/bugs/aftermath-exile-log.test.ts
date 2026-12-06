import { describe, expect, it } from 'vitest';
import { act, answer, find, pass, scenario } from '../m3/scenario';

/** CR 702.127a (checked against the 2026-11-06 rules): an aftermath half cast from a graveyard is exiled instead of going anywhere else as it leaves the stack; the log says so. */
describe('aftermath: the exile is logged', () => {
  it('Memory cast from the graveyard: "Memory is exiled as it leaves the stack."', () => {
    let s = scenario(['Commit // Memory', 'Island'], { p1: { graveyard: ['Commit // Memory'], battlefield: Array(6).fill('Island') } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Commit // Memory', 'graveyard'), face: 1 });
    s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) {
      if (s.pending?.kind === 'priority') s = pass(s);
      else throw new Error(`unexpected ${s.pending?.kind}`);
    }
    expect(s.zones.exile).toHaveLength(1);
    const lines = s.log.map((l) => l.text);
    expect(lines).toContain('Memory is exiled as it leaves the stack.');
    expect(lines.indexOf('Memory is exiled as it leaves the stack.')).toBeGreaterThan(lines.findIndex((t) => /Memory resolves/.test(t)));
  }, 30000);

  it('a split card cast from the hand that is not aftermath gets no such line', () => {
    let s = scenario(['Commit // Memory', 'Island', 'Grizzly Bears'], { p1: { hand: ['Commit // Memory'], battlefield: Array(6).fill('Island') }, p2: { battlefield: ['Grizzly Bears'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Commit // Memory', 'hand'), face: 0 });
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p2') }] } as never);
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [d.options[0]!.id] });
      else s = answer(s, { kind: 'payCost', auto: true });
    }
    expect(s.log.some((l) => /is exiled as it leaves the stack/.test(l.text))).toBe(false);
  }, 30000);
});
