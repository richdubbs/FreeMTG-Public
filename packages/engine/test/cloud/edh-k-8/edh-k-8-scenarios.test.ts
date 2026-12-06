/**
 * Commander group E, round edh-k-8: the round's readings played through the engine with synthetic cards (invented names, design 6.10).
 * Alice (p1) is the active player of turn 1. CR cites not checked against the rules text in this session (listed in the record).
 *
 *   CR 305.7, 613.1d, 607.2d, 614.12   "As this enchantment enters, choose two basic land types." + "Basic lands of the first chosen type are the second chosen type." (Illusionary Terrain)
 *   CR 614.12, 607.2d, 105.1, 205.3m   "As this artifact enters, choose white Citizen, blue Camarid, black Thrull, red Goblin, or green Saproling." + "... token of the chosen color and type." (Sarpadian Empires)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type PlayerId } from '../../../src/index';
import { answer } from '../../m3/scenario';
import { act, activations, card, cast, drive, full, legal, passBoth, scenario } from '../r3-cost/support';

/** Answers the pair option asked for (by label), then the rest by the default script. */
function settle(s0: GameState, pick: string): GameState {
  let s = s0;
  for (let i = 0; i < 30 && s.pending && s.pending.kind !== 'priority'; i++) {
    const p = s.pending as unknown as { kind: string; options?: { id: string; label: string }[] };
    if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options!.find((o) => o.label === pick)!.id] } as never);
    else s = drive(s);
  }
  return s;
}
function settleAll(s0: GameState, pick: string): GameState {
  let s = s0;
  for (let i = 0; i < 12 && s.zones.stack.length > 0; i++) s = settle(passBoth(s), pick);
  return s;
}
const tokens = (s: GameState): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token').map((id) => { const c = getChars(s, id); return `${c.colors.join('')} ${c.subtypes.join(' ')} ${c.power}/${c.toughness}`; });

describe('"As this artifact enters, choose white Citizen, blue Camarid, black Thrull, red Goblin, or green Saproling." + "Create a 1/1 creature token of the chosen color and type." (CR 614.12, 607.2d)', () => {
  const SARP = card('Test Empires', 'Artifact', 'As this artifact enters, choose white Citizen, blue Camarid, black Thrull, red Goblin, or green Saproling.\n{0}, {T}: Create a 1/1 creature token of the chosen color and type.');
  const defs = [SARP];
  const run = (pick: string): GameState => {
    let s = scenario([], { p1: { hand: ['Test Empires'] }, p2: {}, defs });
    s = settleAll(settle(cast(s, 'Test Empires'), pick), pick);
    s = settleAll(settle(act(s, activations(s, 'Test Empires')[0]!.action), pick), pick);
    return s;
  };
  it('is automated', () => expect(full(SARP), JSON.stringify(SARP.automation)).toBe(true));
  it('the choice of "red Goblin" makes a red Goblin token, and the color and the type come from the same pair', () => {
    expect(tokens(run('red Goblin'))).toEqual(['R Goblin 1/1']);
  });
  it('each pair keeps its own color and type (white Citizen, green Saproling), never a mix', () => {
    expect(tokens(run('white Citizen'))).toEqual(['W Citizen 1/1']);
    expect(tokens(run('green Saproling'))).toEqual(['G Saproling 1/1']);
  });
  it('nothing is made by the choice itself: a token appears only when the ability is activated', () => {
    let s = scenario([], { p1: { hand: ['Test Empires'] }, p2: {}, defs });
    s = settleAll(settle(cast(s, 'Test Empires'), 'blue Camarid'), 'blue Camarid');
    expect(tokens(s)).toEqual([]);
  });
  it('the negative case: a second copy keeps its own choice, each copy makes its own pair (never a mix of the two)', () => {
    let s = scenario([], { p1: { hand: ['Test Empires', 'Test Empires'] }, p2: {}, defs });
    s = settleAll(settle(cast(s, 'Test Empires'), 'red Goblin'), 'red Goblin');
    s = settleAll(settle(cast(s, 'Test Empires'), 'blue Camarid'), 'blue Camarid');
    const mine = (st: GameState) => legal(st, 'p1', 'activate').filter((a) => a.isMana !== true && st.defs[st.objects[a.object!]!.defId]!.name === 'Test Empires');
    expect(mine(s)).toHaveLength(2);
    for (let i = 0; i < 2; i++) s = settleAll(settle(act(s, mine(s)[0]!.action), 'red Goblin'), 'red Goblin');
    expect(tokens(s).sort()).toEqual(['R Goblin 1/1', 'U Camarid 1/1']);
  });
});

describe('"As this enchantment enters, choose two basic land types." + "Basic lands of the first chosen type are the second chosen type." (CR 305.7, 613.1d, 607.2d, 614.12)', () => {
  const TERRAIN = card('Test Terrain', 'Enchantment', 'As this enchantment enters, choose two basic land types.\nBasic lands of the first chosen type are the second chosen type.');
  const defs = [TERRAIN, card('Island', 'Basic Land — Island', ''), card('Forest', 'Basic Land — Forest', '')];
  const names: string[] = [];
  /** Answers the land types asked for in order (the chooseName decisions), then the rest by the default script. */
  const settleNames = (s0: GameState, picks: string[]): { s: GameState; offered: string[][] } => {
    let s = s0;
    const offered: string[][] = [];
    const left = [...picks];
    for (let i = 0; i < 30 && s.pending && s.pending.kind !== 'priority'; i++) {
      const p = s.pending as unknown as { kind: string; options?: string[] };
      if (p.kind === 'chooseName') { offered.push([...(p.options ?? [])]); s = answer(s, { kind: 'chooseName', name: left.shift()! }); } else s = drive(s);
    }
    return { s, offered };
  };
  const landTypes = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && getChars(s, id).types.includes('Land')).map((id) => getChars(s, id).subtypes.join('+')).sort();
  const start = (picks: string[]) => {
    const s0 = scenario([], { p1: { hand: ['Test Terrain'], battlefield: ['Island', 'Island', 'Forest'] }, p2: { battlefield: ['Island'] }, defs });
    const r = settleNames(cast(s0, 'Test Terrain'), picks);
    let s = r.s;
    const offered = [...r.offered];
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) { const n = settleNames(passBoth(s), picks.slice(offered.length)); s = n.s; offered.push(...n.offered); }
    return { s, offered };
  };
  it('is automated', () => expect(full(TERRAIN), JSON.stringify(TERRAIN.automation)).toBe(true));
  it('Islands of every player become Swamps; other basic lands stay as they are', () => {
    const { s } = start(['Island', 'Swamp']);
    expect(landTypes(s, 'p1')).toEqual(['Forest', 'Swamp', 'Swamp']);
    expect(landTypes(s, 'p2')).toEqual(['Swamp']);
  });
  it('the order matters: choosing Swamp first and Island second turns no Island into anything (there are no Swamps), only Swamps into Islands', () => {
    const { s } = start(['Swamp', 'Island']);
    expect(landTypes(s, 'p1')).toEqual(['Forest', 'Island', 'Island']);
  });
  it('the second choice never offers the first type again ("two" basic land types are two different ones)', () => {
    const { offered } = start(['Island', 'Swamp']);
    expect(offered).toHaveLength(2);
    expect(offered[0]).toContain('Island');
    expect(offered[1]).not.toContain('Island');
    expect(offered[1]).toContain('Swamp');
  });
  void names;
});
