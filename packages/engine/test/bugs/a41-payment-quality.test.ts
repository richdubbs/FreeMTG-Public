import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, advanceTo, answer, find, scenario } from '../m3/scenario';

// Automatic payment: legal choices that keep more for later (not a rules matter; every payment here was legal before).
const auto = { kind: 'payCost' as const, auto: true as const };
const target = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });
const tapped = (s: GameState, name: string): boolean[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name).map((id) => s.objects[id]!.tapped);
function payAll(s: GameState): GameState {
  let t = s;
  for (let i = 0; i < 8 && t.pending && t.pending.kind !== 'priority'; i++) {
    const d = t.pending;
    if (d.kind === 'payCost') t = answer(t, auto);
    else if (d.kind === 'yesNo') t = answer(t, { kind: 'yesNo', yes: true });
    else break;
  }
  return t;
}

describe('A-41: automatic payment quality', () => {
  it('restricted mana first: Unsummon taps Karfell Harbinger, not the Island', () => {
    let s = scenario(['Karfell Harbinger', 'Island', 'Unsummon', 'Wandering Ones', 'Grizzly Bears'], { p1: { hand: ['Unsummon', 'Wandering Ones'], battlefield: ['Karfell Harbinger', 'Island', 'Grizzly Bears'] } });
    s = advanceTo(s, 3, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Unsummon', 'hand') });
    s = answer(s, target(find(s, 'Grizzly Bears', 'battlefield')));
    s = payAll(s);
    expect(tapped(s, 'Island')).toEqual([false]);
    expect(tapped(s, 'Karfell Harbinger')).toEqual([true]);
  });
  it('restricted mana first: Eldrazi Mimic uses Cultivator Drone and one Forest', () => {
    let s = scenario(['Cultivator Drone', 'Forest', 'Eldrazi Mimic'], { p1: { hand: ['Eldrazi Mimic'], battlefield: ['Cultivator Drone', 'Forest', 'Forest', 'Forest'] } });
    s = advanceTo(s, 3, 'main1');
    s = payAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Eldrazi Mimic', 'hand') }));
    expect(tapped(s, 'Forest').filter(Boolean).length).toBe(1);
    expect(tapped(s, 'Cultivator Drone')).toEqual([true]);
  });
  it('a land that makes two mana is not tapped for one: City of Traitors and Wastes pay {1} with the Wastes', () => {
    let s = scenario(['City of Traitors', 'Wastes', 'Myr Servitor'], { p1: { hand: ['Myr Servitor'], battlefield: ['City of Traitors', 'Wastes', 'Wastes', 'Wastes'] } });
    s = advanceTo(s, 3, 'main1');
    s = payAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Myr Servitor', 'hand') }));
    expect(s.zones.stack.length).toBe(1);
    expect(tapped(s, 'City of Traitors')).toEqual([false]);
  });
  it('the same land still pays {2} alone', () => {
    let s = scenario(['City of Traitors', 'Wastes', 'Eager Construct'], { p1: { hand: ['Eager Construct'], battlefield: ['City of Traitors', 'Wastes', 'Wastes'] } });
    s = advanceTo(s, 3, 'main1');
    s = payAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Eager Construct', 'hand') }));
    expect(tapped(s, 'City of Traitors')).toEqual([true]);
    expect(tapped(s, 'Wastes')).toEqual([false, false]);
  });
  it("Gaea's Cradle with many creatures is tapped for one mana rather than a Lotus Petal sacrificed", () => {
    let s = scenario(["Gaea's Cradle", 'Lotus Petal', 'Grizzly Bears', 'Llanowar Elves'], { p1: { hand: ['Llanowar Elves'], battlefield: ["Gaea's Cradle", 'Lotus Petal', ...Array(10).fill('Grizzly Bears')] } });
    s = advanceTo(s, 3, 'main1');
    s = payAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Llanowar Elves', 'hand') }));
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Lotus Petal')).toBe(true);
    expect(tapped(s, "Gaea's Cradle")).toEqual([true]);
  });
  it("K'rrik: 2 life pays {B}, the Swamp pays {B/P}: Vraska enters with 6 loyalty", () => {
    let s = scenario(["K'rrik, Son of Yawgmoth", 'Swamp', 'Wastes', "Vraska, Betrayal's Sting"], { p1: { hand: ["Vraska, Betrayal's Sting"], battlefield: ["K'rrik, Son of Yawgmoth", 'Swamp', ...Array(4).fill('Wastes')] } });
    s = advanceTo(s, 3, 'main1');
    s = payAll(act(s, { type: 'cast', player: 'p1', card: find(s, "Vraska, Betrayal's Sting", 'hand') }));
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = payAll(act(s, { type: 'pass', player: s.pending!.player }));
    const v = s.zones.battlefield.find((id) => s.objects[id]!.defId === "Vraska, Betrayal's Sting")!;
    expect(v).toBeDefined();
    expect(s.objects[v]!.counters['loyalty']).toBe(6);
  });
});
