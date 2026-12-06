import { describe, expect, it } from 'vitest';
import { legalActions, type GameState } from '../../src/index';
import { act, advanceTo, answer, find, passBoth, scenario } from '../m3/scenario';

// Automatic payment ("Auto pay", CR 601.2g-h) of a permanent's own activated ability uses the other sources first: a man-land that animates itself
// (Inkmoth Nexus, Mutavault) is not tapped for its own {1}, so it can still attack (CR 506.3, 508.1a). The payment prompt names the same sources.
const mine = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
const untapped = (s: GameState): string[] => mine(s).filter((id) => !s.objects[id]!.tapped).map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
function animate(field: string[], name: string): { s: GameState; src: string; preview: string[] | undefined } {
  let s = scenario([...new Set(field)], { p1: { battlefield: field } });
  s = advanceTo(s, 3, 'main1');
  const src = find(s, name, 'battlefield', 'p1');
  const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && !x.isMana && (x.action as { source?: string }).source === src);
  expect(a).toBeDefined();
  s = act(s, a!.action);
  let preview: string[] | undefined;
  for (let i = 0; i < 4 && s.pending?.kind === 'payCost'; i++) { preview = s.pending.autoTaps; s = answer(s, { kind: 'payCost', auto: true }); }
  expect(s.zones.stack.length).toBe(1);
  return { s, src, preview };
}

describe('auto pay leaves the permanent whose ability is paid for', () => {
  it('Inkmoth Nexus ({1}: becomes a 1/1 ...) with an Island: the Island pays, the Nexus stays untapped', () => {
    const { s, src, preview } = animate(['Inkmoth Nexus', 'Island'], 'Inkmoth Nexus');
    expect(preview).toEqual(['Island']);
    expect(s.objects[src]!.tapped).toBe(false);
    expect(untapped(s)).toEqual(['Inkmoth Nexus']);
  });
  it('two Inkmoth Nexus: the other one pays', () => {
    const { s, src } = animate(['Inkmoth Nexus', 'Inkmoth Nexus'], 'Inkmoth Nexus');
    expect(s.objects[src]!.tapped).toBe(false);
    expect(untapped(s)).toEqual(['Inkmoth Nexus']);
  });
  it('Mutavault with a Forest: the Forest pays', () => {
    const { s, src, preview } = animate(['Mutavault', 'Forest'], 'Mutavault');
    expect(preview).toEqual(['Forest']);
    expect(s.objects[src]!.tapped).toBe(false);
  });
  it('Inkmoth Nexus with Llanowar Elves only: the Elves pay', () => {
    const { s, src } = animate(['Inkmoth Nexus', 'Llanowar Elves'], 'Inkmoth Nexus');
    expect(s.objects[src]!.tapped).toBe(false);
    expect(untapped(s)).toEqual(['Inkmoth Nexus']);
  });
  it('Inkmoth Nexus alone still pays for itself', () => {
    const { s, src } = animate(['Inkmoth Nexus'], 'Inkmoth Nexus');
    expect(s.objects[src]!.tapped).toBe(true);
  });
});

// The permanents the spell or ability targets are tapped last too (CR 601.2c before 601.2g): an animated man-land that is equipped is not tapped for the
// equip cost while a mana creature can pay it, so it can still attack.
describe('auto pay leaves the permanent the ability targets', () => {
  function equipAnimated(field: string[], land: string): { s: GameState; land: string; preview: string[] | undefined } {
    let { s, src } = animate(field, land);
    s = passBoth(s);
    expect(s.zones.stack.length).toBe(0);
    const eq = find(s, 'Bonesplitter', 'battlefield', 'p1');
    const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && !x.isMana && (x.action as { source?: string }).source === eq);
    expect(a).toBeDefined();
    s = act(s, a!.action);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: src }] });
    let preview: string[] | undefined;
    for (let i = 0; i < 4 && s.pending?.kind === 'payCost'; i++) { preview = s.pending.autoTaps; s = answer(s, { kind: 'payCost', auto: true }); }
    expect(s.zones.stack.length).toBe(1);
    return { s, land: src, preview };
  }
  it('Mutavault animated, then Bonesplitter equipped to it with Llanowar Elves untapped: the Elves pay, the Mutavault stays untapped', () => {
    const { s, land, preview } = equipAnimated(['Mutavault', 'Forest', 'Bonesplitter', 'Llanowar Elves'], 'Mutavault');
    expect(preview).toEqual(['Llanowar Elves']);
    expect(s.objects[land]!.tapped).toBe(false);
  });
  it("the same with Mishra's Factory listed before the Elves", () => {
    const { s, land } = equipAnimated(["Mishra's Factory", 'Forest', 'Llanowar Elves', 'Bonesplitter'], "Mishra's Factory");
    expect(s.objects[land]!.tapped).toBe(false);
  });
});
