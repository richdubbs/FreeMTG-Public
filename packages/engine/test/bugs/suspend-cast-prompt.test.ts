import { describe, expect, it } from 'vitest';
import { act, answer, find, scenario } from '../m3/scenario';
import { resolveTop, target } from '../m5/cr-examples/helpers';

/**
 * CR 702.62a (checked against the 2026-11-06 rules): when the last time counter is removed from a suspended card, its owner may cast it without paying its mana cost.
 * The question says so: the suspend "cost" of that cast is no cost at all.
 */
describe('suspend: the cast question when the last time counter is removed', () => {
  it('asks to cast the card without paying its mana cost, and the cast pays no mana', () => {
    let s = scenario(['Greater Gargadon', 'Timecrafting', 'Mountain'], { p1: { hand: ['Timecrafting'], exile: [{ name: 'Greater Gargadon', counters: { time: 1 } }], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
    const garg = find(s, 'Greater Gargadon', 'exile');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Timecrafting', 'hand') });
    while (s.pending && s.pending.kind !== 'priority') {
      const d = s.pending;
      if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [d.options[0]!.id] });
      else if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 1 });
      else if (d.kind === 'chooseTargets') s = answer(s, target(garg));
      else s = answer(s, { kind: 'payCost', auto: true });
    }
    s = resolveTop(s); // Timecrafting: the last time counter is removed
    for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'yesNo'; i++) {
      if (s.pending.kind === 'priority') s = act(s, { type: 'pass', player: s.pending.player });
      else s = answer(s, { kind: 'payCost', auto: true });
    }
    expect(s.pending?.kind).toBe('yesNo');
    const prompt = (s.pending as unknown as { prompt: string }).prompt;
    expect(prompt).toBe('Cast Greater Gargadon without paying its mana cost?');
    s = answer(s, { kind: 'yesNo', yes: true });
    const onStack = s.zones.stack.map((id) => s.objects[id]!).find((o) => o.defId === 'Greater Gargadon');
    expect(onStack).toBeDefined();
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Mountain' && !s.objects[id]!.tapped)).toHaveLength(2); // Timecrafting ({X}{R}, X = 1) tapped two; the cast tapped none
  }, 30000);
});
