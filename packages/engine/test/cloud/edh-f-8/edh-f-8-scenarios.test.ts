/**
 * Commander group F, round edh-f-8: each reading of the round played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * design 6.10), each with its negative case.
 *
 *   CR 602.2b, 118.3, 119.4   "Pay 2 life or {2}: ..." with "Any player may activate this ability." (a cost that is a choice between two whole costs; Tidal Control)
 *   CR 613.1d, 205.1a, 306.4  "As long as ~ has seven or more loyalty counters on him, he's a 7/7 Dragon God creature with flying and indestructible." (Grand Master of Flowers)
 *   CR 701.21a, 205.2a        "you may choose a card type. If you do, each player sacrifices a permanent of their choice of that type." (World Queller)
 *   CR 506.5, 603.10a         "Whenever another creature dies, if it was attacking or blocking alone, exile it and investigate." (Thijarian Witness)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, getChars, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, advanceTo, answer, life, pass, scenario } from '../../m3/scenario';
import { card, full, resolveAll, settle } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, who?: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who))!;
const has = (s: GameState, name: string, who?: string): boolean => s.zones.battlefield.some((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who));
const inZone = (s: GameState, zone: 'graveyard' | 'exile' | 'hand', who: string, name: string): boolean => (zone === 'exile' ? s.zones.exile : s.zones[zone][who] ?? []).some((id) => nameOf(s, id) === name);
const vanilla = (name: string, p: number, t: number, type = 'Creature — Beast'): CardDef => card(name, type, '', [String(p), String(t)]);
const colored = (name: string, type: string, text: string, color: string, cost = '{0}'): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [color] } as OracleCard);
const clues = (s: GameState, who: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === who && getChars(s, id)!.subtypes.includes('Clue')).length;

describe('CR 602.2b, 118.3, 119.4: "Pay 2 life or {2}: Counter target red or green spell. Any player may activate this ability." (Tidal Control)', () => {
  const TIDE = card('Test Rising Tide', 'Enchantment', 'Pay 2 life or {2}: Counter target red or green spell. Any player may activate this ability.');
  const RED = colored('Test Red Spark', 'Instant', 'You gain 1 life.', 'R');
  const BLUE = colored('Test Blue Spark', 'Instant', 'You gain 1 life.', 'U');
  const PLAINS = card('Plains', 'Basic Land — Plains', '{T}: Add {W}.');
  const D = [TIDE, RED, BLUE, PLAINS];
  it('is full', () => expect(full(TIDE), JSON.stringify(TIDE.automation)).toBe(true));
  const castBy = (s0: GameState, who: string, name: string): GameState => settle(act(s0, { type: 'cast', player: who, card: s0.zones.hand[who]!.find((id) => nameOf(s0, id) === name)! }));
  const activate = (s0: GameState, who: string, target: ObjectId, option?: string): GameState => {
    const src = on(s0, 'Test Rising Tide');
    let s = act(s0, { type: 'activate', player: who, source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key } as never);
    for (let guard = 0; guard < 20 && s.pending && s.pending.kind !== 'priority'; guard++) {
      const d = s.pending;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d.options.find((o) => option !== undefined && o.label.toLowerCase().includes(option)) ?? d.options[0]!).id] });
      else s = settle(s);
    }
    return s;
  };
  it('its controller pays 2 life (the first cost) and the red spell is countered', () => {
    let s = scenario([], { defs: D, p1: { battlefield: ['Test Rising Tide'] }, p2: { hand: ['Test Red Spark'] } });
    s = castBy(advanceTo(s, 2, 'main1'), 'p2', 'Test Red Spark'); // p2's turn; p2 casts, p1 gets priority after p2 passes
    const spell = s.zones.stack[s.zones.stack.length - 1]!;
    s = pass(s);
    const before = life(s, 'p1');
    s = resolveAll(activate(s, 'p1', spell, 'life'));
    expect(life(s, 'p1')).toBe(before - 2);
    expect(inZone(s, 'graveyard', 'p2', 'Test Red Spark')).toBe(true);
    expect(life(s, 'p2')).toBe(20); // the spell did not resolve
  });
  it('an opponent of its controller may activate it too, paying {2} with their own mana', () => {
    let s = scenario([], { defs: D, p1: { battlefield: ['Test Rising Tide'], hand: ['Test Red Spark'] }, p2: { battlefield: ['Plains', 'Plains'] } });
    s = castBy(s, 'p1', 'Test Red Spark');
    const spell = s.zones.stack[s.zones.stack.length - 1]!;
    s = pass(s); // p1 passes: p2 has priority
    const before = life(s, 'p2');
    s = resolveAll(activate(s, 'p2', spell, '{2}'));
    expect(life(s, 'p2')).toBe(before); // paid with mana, not life
    expect(s.zones.battlefield.filter((id) => nameOf(s, id) === 'Plains' && s.objects[id]!.tapped).length).toBe(2);
    expect(inZone(s, 'graveyard', 'p1', 'Test Red Spark')).toBe(true);
    expect(life(s, 'p1')).toBe(20);
  });
  it('negative: a blue spell is no legal target', () => {
    let s = scenario([], { defs: D, p1: { battlefield: ['Test Rising Tide'], hand: ['Test Blue Spark'] } });
    s = castBy(s, 'p1', 'Test Blue Spark');
    const spell = s.zones.stack[s.zones.stack.length - 1]!;
    expect(() => resolveAll(activate(s, 'p1', spell, 'life'))).toThrow();
  });
});

describe('CR 613.1d, 613.4b, 205.1a, 306.4: "As long as ~ has seven or more loyalty counters on him, he\'s a 7/7 Dragon God creature with flying and indestructible." (Grand Master of Flowers)', () => {
  const MASTER = compileCard({ name: 'Test Old Master', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Sage', loyalty: '3', colors: [], keywords: [],
    oracle_text: "As long as Test Old Master has seven or more loyalty counters on him, he's a 7/7 Dragon God creature with flying and indestructible.\n+1: You gain 1 life." } as unknown as OracleCard);
  it('is full', () => expect(full(MASTER), JSON.stringify(MASTER.automation)).toBe(true));
  const board = (n: number): GameState => scenario([], { defs: [MASTER], p1: { battlefield: [{ name: 'Test Old Master', counters: { loyalty: n } }] } });
  it('with seven loyalty counters it is a legendary 7/7 Dragon God creature with flying and indestructible, and no planeswalker', () => {
    const s = board(7);
    const c = getChars(s, on(s, 'Test Old Master'))!;
    expect(c.types).toEqual(['Creature']);
    expect([...c.subtypes].sort()).toEqual(['Dragon', 'God']);
    expect(c.supertypes).toContain('Legendary');
    expect(`${c.power}/${c.toughness}`).toBe('7/7');
    expect(c.keywords.map((k) => k.keyword).sort()).toEqual(['flying', 'indestructible']);
  });
  it('negative: with six it is only a planeswalker', () => {
    const s = board(6);
    const c = getChars(s, on(s, 'Test Old Master'))!;
    expect(c.types).toEqual(['Planeswalker']);
    expect(c.subtypes).toEqual(['Sage']);
  });
  it('its loyalty ability can still be activated while it is a creature (CR 606.3: a loyalty ability of a permanent), and the seventh counter turns it into one', () => {
    let s = board(6);
    const src = on(s, 'Test Old Master');
    s = resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key } as never)));
    expect(s.objects[src]!.counters['loyalty']).toBe(7);
    expect(getChars(s, src)!.types).toEqual(['Creature']);
    expect(life(s, 'p1')).toBe(21);
    s = advanceTo(s, 3, 'main1');
    expect(activatedAbilities(s, s.objects[src]!).length).toBe(1);
    s = resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key } as never)));
    expect(s.objects[src]!.counters['loyalty']).toBe(8);
    expect(life(s, 'p1')).toBe(22);
  });
});

describe('CR 701.21a, 205.2a, 608.2d: "you may choose a card type. If you do, each player sacrifices a permanent of their choice of that type." (World Queller)', () => {
  const QUELLER = card('Test Stern Judge', 'Creature — Avatar', 'At the beginning of your upkeep, you may choose a card type. If you do, each player sacrifices a permanent of their choice of that type.', ['4', '4']);
  const BEAR = vanilla('Test Bear', 2, 2);
  const RELIC = card('Test Relic', 'Artifact', '');
  const D = [QUELLER, BEAR, RELIC];
  it('is full', () => expect(full(QUELLER), JSON.stringify(QUELLER.automation)).toBe(true));
  const upkeep = (yes: boolean, type: string, p2: string[]): GameState => {
    let s = advanceTo(scenario([], { defs: D, p1: { battlefield: ['Test Stern Judge', 'Test Relic'] }, p2: { battlefield: p2 } }), 3, 'upkeep');
    for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
      const d = s.pending!;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d.options.find((o) => o.label.toLowerCase() === type.toLowerCase() || o.id.toLowerCase() === type.toLowerCase()) ?? (() => { throw new Error(`no option ${type}: ${d.options.map((o) => o.label).join('/')}`); })()).id] });
      else if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: d.options!.find((o) => o.toLowerCase() === type.toLowerCase())! } as never);
      else if (d.kind === 'priority') s = pass(s);
      else s = settle(s);
    }
    return s;
  };
  it('artifact chosen: each player sacrifices an artifact; a player with none sacrifices nothing; creatures stay', () => {
    const s = upkeep(true, 'artifact', ['Test Bear']);
    expect(has(s, 'Test Relic')).toBe(false);
    expect(has(s, 'Test Stern Judge')).toBe(true);
    expect(has(s, 'Test Bear', 'p2')).toBe(true);
  });
  it('creature chosen: each player sacrifices a creature (its controller too: the Judge itself, its only creature)', () => {
    const s = upkeep(true, 'creature', ['Test Bear', 'Test Relic']);
    expect(has(s, 'Test Stern Judge')).toBe(false);
    expect(has(s, 'Test Bear', 'p2')).toBe(false);
    expect(has(s, 'Test Relic', 'p1')).toBe(true);
    expect(has(s, 'Test Relic', 'p2')).toBe(true);
  });
  it('negative: declining to choose sacrifices nothing', () => {
    const s = upkeep(false, 'creature', ['Test Bear']);
    expect(has(s, 'Test Stern Judge')).toBe(true);
    expect(has(s, 'Test Bear', 'p2')).toBe(true);
    expect(has(s, 'Test Relic')).toBe(true);
  });
  it('negative: a card type no permanent has (instant) sacrifices nothing', () => {
    const s = upkeep(true, 'instant', ['Test Bear']);
    expect(has(s, 'Test Stern Judge')).toBe(true);
    expect(has(s, 'Test Bear', 'p2')).toBe(true);
    expect(has(s, 'Test Relic')).toBe(true);
  });
});

describe('CR 506.5, 603.10a, 608.2h: "Whenever another creature dies, if it was attacking or blocking alone, exile it and investigate." (Thijarian Witness)', () => {
  const WITNESS = card('Test Silent Witness', 'Creature — Alien', 'Whenever another creature dies, if it was attacking or blocking alone, exile it and investigate.', ['0', '4']);
  const RAIDER = vanilla('Test Raider', 2, 2);
  const SCOUT = vanilla('Test Scout', 2, 2, 'Creature — Scout');
  const WALL = vanilla('Test Wall', 3, 5, 'Creature — Wall');
  const GUARD = vanilla('Test Guard', 3, 5, 'Creature — Soldier');
  const D = [WITNESS, RAIDER, SCOUT, WALL, GUARD];
  it('is full', () => expect(full(WITNESS), JSON.stringify(WITNESS.automation)).toBe(true));
  const combat = (attackers: string[], blocks: [string, string][], p2: string[]): GameState => {
    let s = toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Silent Witness', ...attackers] }, p2: { battlefield: p2 } }));
    s = toDeclareBlockers(declareAttackers(s, attackers.map((a) => [on(s, a, 'p1')] as [ObjectId])));
    s = declareBlockers(s, blocks.map(([b, a]) => [on(s, b, 'p2'), on(s, a, 'p1')] as [ObjectId, ObjectId]));
    for (let guard = 0; guard < 40 && !s.result && s.turn.step !== 'main2'; guard++) s = resolveAll(pass(s));
    return s;
  };
  it('a creature that attacked alone and died in combat is exiled, and the controller investigates', () => {
    const s = combat(['Test Raider'], [['Test Wall', 'Test Raider']], ['Test Wall']);
    expect(inZone(s, 'exile', 'p1', 'Test Raider')).toBe(true);
    expect(inZone(s, 'graveyard', 'p1', 'Test Raider')).toBe(false);
    expect(clues(s, 'p1')).toBe(1);
  });
  it('negative: one of two attackers dies: it was not attacking alone', () => {
    const s = combat(['Test Raider', 'Test Scout'], [['Test Wall', 'Test Raider']], ['Test Wall']);
    expect(inZone(s, 'graveyard', 'p1', 'Test Raider')).toBe(true);
    expect(clues(s, 'p1')).toBe(0);
  });
  it('negative: two attackers that die in the same combat damage were not alone (the combat as it was before either left)', () => {
    const s = combat(['Test Raider', 'Test Scout'], [['Test Wall', 'Test Raider'], ['Test Guard', 'Test Scout']], ['Test Wall', 'Test Guard']);
    expect(inZone(s, 'graveyard', 'p1', 'Test Raider')).toBe(true);
    expect(inZone(s, 'graveyard', 'p1', 'Test Scout')).toBe(true);
    expect(clues(s, 'p1')).toBe(0);
  });
  it('review: two attackers sacrificed for ONE cost leave together: neither was attacking alone (CR 701.21a, 603.10a)', () => {
    const ALTAR = card('Test Altar', 'Artifact', 'Sacrifice two creatures: You gain 1 life.');
    let s = toDeclareAttackers(scenario([], { defs: [...D, ALTAR], p1: { battlefield: ['Test Silent Witness', 'Test Raider', 'Test Scout', 'Test Altar'] } }));
    s = declareAttackers(s, [[on(s, 'Test Raider', 'p1')], [on(s, 'Test Scout', 'p1')]]);
    for (let guard = 0; guard < 10 && s.pending?.kind !== 'priority'; guard++) s = settle(s);
    const src = on(s, 'Test Altar');
    s = resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key } as never), { objects: [on(s, 'Test Raider', 'p1'), on(s, 'Test Scout', 'p1')] }));
    expect(inZone(s, 'graveyard', 'p1', 'Test Raider')).toBe(true);
    expect(inZone(s, 'graveyard', 'p1', 'Test Scout')).toBe(true);
    expect(clues(s, 'p1')).toBe(0);
  });
  it('a creature that blocked alone and died is exiled too (an opponent\'s creature: "another creature")', () => {
    let s = toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Silent Witness', 'Test Guard'] }, p2: { battlefield: ['Test Raider'] } }));
    s = toDeclareBlockers(declareAttackers(s, [[on(s, 'Test Guard', 'p1')]]));
    s = declareBlockers(s, [[on(s, 'Test Raider', 'p2'), on(s, 'Test Guard', 'p1')]]);
    for (let guard = 0; guard < 40 && !s.result && s.turn.step !== 'main2'; guard++) s = resolveAll(pass(s));
    expect(inZone(s, 'exile', 'p2', 'Test Raider')).toBe(true);
    expect(clues(s, 'p1')).toBe(1);
  });
  it('negative: a creature that dies outside combat was not attacking or blocking', () => {
    const KILL = card('Test Kill', 'Instant', 'Destroy target creature.');
    let s = scenario([], { defs: [...D, KILL], p1: { battlefield: ['Test Silent Witness'], hand: ['Test Kill'] }, p2: { battlefield: ['Test Raider'] } });
    s = resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: s.zones.hand.p1!.find((id) => nameOf(s, id) === 'Test Kill')! }), { targets: [{ kind: 'object', id: on(s, 'Test Raider', 'p2') }] }));
    expect(inZone(s, 'graveyard', 'p2', 'Test Raider')).toBe(true);
    expect(clues(s, 'p1')).toBe(0);
  });
});

describe('CR 205.2a, 608.2d, 701.20a: "Choose a card type, then reveal the top four cards of your library. Put all cards of the chosen type revealed this way into your hand and the rest into your graveyard." (Vigean Intuition, made full by the round\'s "choose a card type")', () => {
  const INTUIT = card('Test Sudden Insight', 'Instant', 'Choose a card type, then reveal the top four cards of your library. Put all cards of the chosen type revealed this way into your hand and the rest into your graveyard.');
  const BEAR = vanilla('Test Bear', 2, 2);
  const RELIC = card('Test Relic', 'Artifact', '');
  it('is full', () => expect(full(INTUIT), JSON.stringify(INTUIT.automation)).toBe(true));
  const run = (type: string): GameState => {
    let s = scenario([], { defs: [INTUIT, BEAR, RELIC], p1: { hand: ['Test Sudden Insight'], library: ['Test Relic', 'Test Bear', 'Test Relic', 'Test Bear', 'Test Bear'] } });
    s = act(s, { type: 'cast', player: 'p1', card: s.zones.hand.p1!.find((id) => nameOf(s, id) === 'Test Sudden Insight')! });
    for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
      const d = s.pending!;
      if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: d.options!.find((o) => o.toLowerCase() === type)! } as never);
      else if (d.kind === 'priority') s = pass(s);
      else s = settle(s);
    }
    return s;
  };
  const names = (s: GameState, zone: 'hand' | 'graveyard'): string[] => s.zones[zone].p1!.map((id) => nameOf(s, id)).filter((n) => n.startsWith('Test B') || n.startsWith('Test R')).sort();
  it('artifact chosen: the revealed artifacts go to the hand, the other revealed cards to the graveyard; the fifth card stays in the library', () => {
    const s = run('artifact');
    const top4 = [...names(s, 'hand'), ...names(s, 'graveyard')];
    expect(top4.length).toBe(4);
    expect(names(s, 'hand').every((n) => n === 'Test Relic')).toBe(true);
    expect(names(s, 'graveyard').every((n) => n === 'Test Bear')).toBe(true);
    expect(names(s, 'hand').length).toBeGreaterThan(0);
  });
  it('negative: a type none of them has: all four go to the graveyard', () => {
    const s = run('enchantment');
    expect(names(s, 'hand')).toEqual([]);
    expect(names(s, 'graveyard').length).toBe(4);
  });
});

