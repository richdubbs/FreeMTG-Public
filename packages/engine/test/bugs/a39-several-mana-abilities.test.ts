import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, advanceTo, answer, find, labels, passBoth, scenario } from '../m3/scenario';

// Every mana ability of a source may be used for a payment, not only its first one (CR 605.3a, 601.2g).
const log = (s: GameState, from = 0): string[] => s.log.slice(from).map((e) => e.text);
const auto = { kind: 'payCost' as const, auto: true as const };

describe('A-39: a source with two mana productions', () => {
  it("Elementalist's Palette with 2 charge counters and a Mountain: Fireball's X goes up to 2", () => {
    const c0 = scenario(["Elementalist's Palette", 'Mountain', 'Fireball'], { p1: { hand: ['Fireball'], battlefield: [{ name: "Elementalist's Palette", counters: { charge: 2 } }, 'Mountain'] } });
    expect(act(c0, { type: 'cast', player: 'p1', card: find(c0, 'Fireball', 'hand') }).pending).toMatchObject({ kind: 'chooseNumber', max: 2 });
  });
  it('Elfhame Druid and 2 Forests pay the kicker of Canopy Surge', () => {
    let s = scenario(['Elfhame Druid', 'Forest', 'Canopy Surge'], { p1: { hand: ['Canopy Surge'], battlefield: ['Elfhame Druid', 'Forest', 'Forest'] } });
    s = advanceTo(s, 3, 'main1');
    const n = s.log.length;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Canopy Surge', 'hand') });
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'payCost') s = answer(s, auto);
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [d.options.find((o) => /kick/i.test(o.label))?.id ?? d.options[0]!.id] } as never);
      else break;
    }
    expect(log(s, n).join('\n')).not.toMatch(/can't pay the kicker/);
    expect(s.zones.stack.length).toBe(1);
  });
  it('Adarkar Unicorn pays the cumulative upkeep {1}{1} of Balduvian Fallen with {C}{U}', () => {
    let s = scenario(['Balduvian Fallen', 'Adarkar Unicorn'], { p1: { battlefield: [{ name: 'Balduvian Fallen', counters: { age: 1 } }, 'Adarkar Unicorn'] } });
    s = advanceTo(s, 3, 'upkeep');
    const n = s.log.length;
    s = passBoth(s);
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'payCost') s = answer(s, auto);
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else break;
    }
    expect(log(s, n)).not.toContain('Alice sacrifices Balduvian Fallen.');
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Balduvian Fallen')).toBe(true);
  });
  it('the payment prompt lists Adarkar Unicorn once, with every type it makes', () => {
    let s = scenario(['Balduvian Fallen', 'Adarkar Unicorn'], { p1: { battlefield: [{ name: 'Balduvian Fallen', counters: { age: 1 } }, 'Adarkar Unicorn'] } });
    s = advanceTo(s, 3, 'upkeep');
    s = passBoth(s);
    for (let i = 0; i < 4 && s.pending && s.pending.kind !== 'payCost'; i++) s = s.pending.kind === 'yesNo' ? answer(s, { kind: 'yesNo', yes: true }) : passBoth(s);
    expect(s.pending?.kind).toBe('payCost');
    const rows = (s.pending as { manaSources: { objectId: string; abilityKey: string; produces: string[] }[] }).manaSources.filter((m) => m.objectId === find(s, 'Adarkar Unicorn', 'battlefield'));
    expect(rows.length).toBe(1);
    expect([...rows[0]!.produces].sort()).toEqual(['C', 'U']);
  });
  it('a plain dual-ability source still pays with its first ability', () => {
    const s = scenario(['Llanowar Elves', 'Grizzly Bears', 'Forest'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Llanowar Elves', 'Forest'] } });
    expect(labels(advanceTo(s, 3, 'main1'), 'p1')).toContain('Cast Grizzly Bears');
  });
});
