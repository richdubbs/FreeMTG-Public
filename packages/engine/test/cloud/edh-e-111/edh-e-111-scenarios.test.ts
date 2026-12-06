/**
 * Commander group E, round edh-e-111: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Alice (p1) is the active player of turn 1. Each test is named after the rule it checks, with its negative case. CR cites are from the Comprehensive Rules 2026-09-25 (cites not
 * re-read against the real text are).
 *
 *   CR 118.12a, 122.1, 608.2h  "put a +1/+1 counter on ~, then sacrifice ~ unless you pay {1} for each +1/+1 counter on it"
 *   CR 119.3, 401.4, 400.3     "Target opponent loses 2 life and puts a card from their hand on top of their library."
 *   CR 205.1a, 205.3m, 608.2d  "Choose a creature type. Each creature you control becomes that type until end of turn."
 *   CR 302.6, 400.7, 608.2c    "if ~ didn't attack this turn, ~ deals 2 damage to you unless it came under your control this turn"; "sacrifice this creature unless it attacked this turn"
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, getChars, hasKeyword, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, advanceTo, answer, find, legal, pass, scenario } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers, toStep } from '../../m4/helpers';
import { counters, full, inYard, named, resolveAll, settle } from '../cmd3/helpers';

function mk(name: string, type: string, text: string, p?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const one = (s: GameState, name: string): ObjectId => named(s, name)[0]!;
const kw = (s: GameState, id: ObjectId, k: string): boolean => hasKeyword(getChars(s, id), k);

const SWELL = mk('Test Swell', 'Creature — Plant', 'At the beginning of your upkeep, put a +1/+1 counter on Test Swell, then sacrifice Test Swell unless you pay {1} for each +1/+1 counter on it.', ['1', '1']);
const PROBE = mk('Test Probe', 'Sorcery', 'Target opponent loses 2 life and puts a card from their hand on top of their library.');
const FLAPPER = mk('Test Flapper', 'Creature — Drake', 'Trample\n{2}: Test Flapper gains flying and loses trample until end of turn.', ['3', '3']);
const BEAR = mk('Test Bear', 'Creature — Bear', '', ['2', '2']);
const SHADE = mk('Test Shade', 'Creature — Shade', '{1}: Target creature loses forestwalk until end of turn.', ['1', '1']);
const STRIDER = mk('Test Strider', 'Creature — Elf', 'Forestwalk', ['1', '1']);
const SWAMPER = mk('Test Swamper', 'Creature — Zombie', 'Swampwalk', ['1', '1']);
const SHIFTER = mk('Test Shifter', 'Creature — Wizard', '{0}: Choose a creature type. Each creature you control becomes that type until end of turn.', ['1', '1']);
const RAIDER = mk('Test Raider', 'Creature — Goblin', "At the beginning of your end step, if Test Raider didn't attack this turn, Test Raider deals 2 damage to you unless it came under your control this turn.", ['2', '2']);
const FURY = mk('Test Fury', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has "At the beginning of your end step, sacrifice this creature unless it attacked this turn."');
const DEFS: CardDef[] = [SWELL, PROBE, FLAPPER, BEAR, SHADE, STRIDER, SWAMPER, SHIFTER, RAIDER, FURY];

describe('the synthetic cards are automated', () => {
  it('every synthetic card plays fully', () => {
    for (const d of DEFS) expect(full(d), d.name).toBe(true);
  });
});

describe('CR 118.12a, 122.1, 608.2h: "put a +1/+1 counter on ~, then sacrifice ~ unless you pay {1} for each +1/+1 counter on it."', () => {
  const upkeep = (start: number, lands: number): GameState => {
    const s = scenario([], { p1: { battlefield: [{ name: 'Test Swell', counters: start > 0 ? { '+1/+1': start } : {} }, ...Array<string>(lands).fill('Plains')] }, defs: DEFS });
    return advanceTo(s, 3, 'upkeep');
  };
  it('the new counter is counted: with one land and the payment made, it keeps the creature with one counter', () => {
    const s = resolveAll(upkeep(0, 1), { yes: true });
    expect(named(s, 'Test Swell').length).toBe(1);
    expect(counters(s, one(s, 'Test Swell'), '+1/+1')).toBe(1);
  });
  it('declining the payment sacrifices it (the counter was still put first)', () => {
    const s = resolveAll(upkeep(0, 1), { yes: false });
    expect(named(s, 'Test Swell').length).toBe(0);
    expect(inYard(s, 'Test Swell')).toBe(true);
  });
  it('negative: with two counters already, the third makes the price {3}; two lands cannot pay it, so it is sacrificed', () => {
    const s = resolveAll(upkeep(2, 2), { yes: true });
    expect(named(s, 'Test Swell').length).toBe(0);
  });
  it('the price grows with the counters: three lands pay for the third counter', () => {
    const s = resolveAll(upkeep(2, 3), { yes: true });
    expect(counters(s, one(s, 'Test Swell'), '+1/+1')).toBe(3);
  });
});

describe('CR 119.3, 401.4, 400.3: "Target opponent loses 2 life and puts a card from their hand on top of their library."', () => {
  const start = (): GameState => scenario(['Plains'], { p1: { hand: ['Test Probe'], library: ['Plains'] }, p2: { hand: ['Test Bear', 'Test Shade', 'Plains'] }, defs: DEFS });
  const cast = (s: GameState): GameState => {
    let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Probe', 'hand', 'p1') });
    t = settle(t, { targets: [{ kind: 'player', id: 'p2' }] });
    return t;
  };
  it('the opponent loses 2 life and chooses which of THEIR cards goes on top of THEIR library', () => {
    let s = cast(start());
    const p2hand = [...s.zones.hand['p2']!];
    const bear = find(s, 'Test Bear', 'hand', 'p2');
    s = resolveAll(s, { objects: [bear] });
    expect(life(s, 'p2')).toBe(18);
    expect(s.zones.hand['p2']!.length).toBe(p2hand.length - 1);
    expect(s.objects[s.zones.library['p2']![0]!]!.defId).toBe('Test Bear'); // (a new object in the library, CR 400.7)
    expect(s.zones.hand['p2']!.map((id) => s.objects[id]!.defId)).not.toContain('Test Bear');
  });
  it('negative: the caster\'s own hand and library are untouched, and only one card moves', () => {
    let s = cast(start());
    const mine = [...s.zones.hand['p1']!];
    const lib = [...s.zones.library['p1']!];
    s = resolveAll(s, {});
    expect(s.zones.hand['p1']!).toEqual(mine);
    expect(s.zones.library['p1']!).toEqual(lib);
    expect(life(s, 'p1')).toBe(20);
  });
});

describe('CR 613.1f, 611.2a, 702.9a: "~ gains flying and loses trample until end of turn."', () => {
  it('flying is gained and trample lost until end of turn, then both come back', () => {
    let s = scenario([], { p1: { battlefield: ['Test Flapper', 'Plains', 'Plains'] }, defs: DEFS });
    const id = one(s, 'Test Flapper');
    expect(kw(s, id, 'trample')).toBe(true);
    expect(kw(s, id, 'flying')).toBe(false);
    const a = legal(s, 'p1', 'activate').find((x) => x.object === id && x.isMana !== true)!;
    s = resolveAll(act(s, a.action));
    expect(kw(s, id, 'flying')).toBe(true);
    expect(kw(s, id, 'trample')).toBe(false);
    s = advanceTo(s, 2, 'upkeep');
    expect(kw(s, id, 'flying')).toBe(false);
    expect(kw(s, id, 'trample')).toBe(true);
  });
});

describe('CR 702.14a, 702.14c, 613.1f: "Target creature loses forestwalk until end of turn."', () => {
  it('only forestwalk is lost; another landwalk stays', () => {
    let s = scenario([], { p1: { battlefield: ['Test Shade', 'Plains'] }, p2: { battlefield: ['Test Strider', 'Test Swamper'] }, defs: DEFS });
    const strider = one(s, 'Test Strider');
    const swamper = one(s, 'Test Swamper');
    const shade = one(s, 'Test Shade');
    expect(kw(s, strider, 'forestwalk')).toBe(true);
    const a = legal(s, 'p1', 'activate').find((x) => x.object === shade && x.isMana !== true)!;
    s = act(s, a.action);
    s = resolveAll(settle(s, { targets: [{ kind: 'object', id: strider }] }));
    expect(kw(s, strider, 'forestwalk')).toBe(false);
    expect(kw(s, swamper, 'swampwalk')).toBe(true);
  });
});

describe('CR 205.1a, 205.3m, 608.2d: "Choose a creature type. Each creature you control becomes that type until end of turn."', () => {
  it('your creatures become the one chosen type; the opponent\'s do not', () => {
    let s = scenario([], { p1: { battlefield: ['Test Shifter', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const shifter = one(s, 'Test Shifter');
    const mine = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Bear' && s.objects[id]!.controller === 'p1')!;
    const theirs = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Bear' && s.objects[id]!.controller === 'p2')!;
    const a = legal(s, 'p1', 'activate').find((x) => x.object === shifter && x.isMana !== true)!;
    s = act(s, a.action);
    for (let guard = 0; guard < 10 && s.zones.stack.length > 0; guard++) s = s.pending!.kind === 'chooseName' ? answer(s, { kind: 'chooseName', name: 'Goblin' }) : settle(pass(s));
    const t1 = getChars(s, mine).subtypes;
    expect(t1).toEqual(['Goblin']);
    expect(getChars(s, shifter).subtypes).toEqual(t1);
    expect(getChars(s, theirs).subtypes).toEqual(['Bear']);
  });
});

describe('CR 302.6, 400.7, 608.2c: "if ~ didn\'t attack this turn, ~ deals 2 damage to you unless it came under your control this turn."', () => {
  const endStep = (since: number, attack: boolean): GameState => {
    let s = scenario([], { p1: { battlefield: [{ name: 'Test Raider', since }] }, defs: DEFS });
    // a creature that came under your control this turn is summoning sick: there is no declaration to make for it
    if (since === 0) s = declareAttackers(toDeclareAttackers(s), attack ? [[one(s, 'Test Raider')]] : []);
    return resolveAll(toStep(s, 'end'));
  };
  it('a creature you have controlled since before the turn that did not attack deals 2 damage to you', () => {
    expect(life(endStep(0, false), 'p1')).toBe(18);
  });
  it('negative: one that came under your control this turn deals none', () => {
    expect(life(endStep(1, false), 'p1')).toBe(20);
  });
  it('negative: one that attacked deals none', () => {
    expect(life(endStep(0, true), 'p1')).toBe(20);
  });
});

describe('CR 608.2c, 113.1a, 508.1: "Enchanted creature has \'At the beginning of your end step, sacrifice this creature unless it attacked this turn.\'"', () => {
  const run = (attack: boolean): GameState => {
    let s = scenario([], { p1: { hand: ['Test Fury'], battlefield: ['Test Bear'] }, defs: DEFS });
    const bear = one(s, 'Test Bear');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Fury', 'hand', 'p1') });
    s = resolveAll(settle(s, { targets: [{ kind: 'object', id: bear }] }));
    s = declareAttackers(toDeclareAttackers(s), attack ? [[bear]] : []);
    return resolveAll(toStep(s, 'end'));
  };
  it('the enchanted creature that did not attack is sacrificed at the end step', () => {
    expect(named(run(false), 'Test Bear').length).toBe(0);
  });
  it('negative: the enchanted creature that attacked is kept', () => {
    expect(named(run(true), 'Test Bear').length).toBe(1);
  });
});
