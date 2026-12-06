/**
 * Round edh-j-315: the round's readings played through the engine with synthetic cards (invented names, design 6.10), each test named after the rule it checks, with its negative case.
 * CR 404.1, 401.4, 118.3, 702.24a cited from memory (unverified). Scryfall ruling of Jötun Grunt (2004-10-04): the two cards come from one graveyard, they may be another player's.
 *
 *   Jötun Grunt: "Cumulative upkeep--Put two cards from a single graveyard on the bottom of their owner's library."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { answer, findAll, pass } from '../../m3/scenario';
import { advanceTo } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const noManual = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
function drive(s0: GameState, picks: ObjectId[][] = [], yes: boolean[] = []): GameState {
  let s = s0;
  const queue = [...picks];
  const ys = [...yes];
  for (let g = 0; g < 120 && s.pending && s.pending.kind !== 'priority'; g++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: queue.length > 0 ? queue.shift()! : p.options.slice(0, p.min) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: ys.length > 0 ? ys.shift()! : true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function resolveAll(s0: GameState, picks: ObjectId[][] = [], yes: boolean[] = []): GameState {
  let s = drive(s0, picks, yes);
  for (let g = 0; s.zones.stack.length > 0 && g < 60; g++) s = drive(pass(s), picks, yes);
  return s;
}
const GRUNT = card('Test Frost Grunt', 'Creature — Giant', 'Cumulative upkeep--Put two cards from a single graveyard on the bottom of their owner\'s library.', { pt: ['4', '4'] });
const FOO = card('Test Grave Foo', 'Creature — Bear', '', { pt: ['1', '1'] });
const BAR = card('Test Grave Bar', 'Creature — Elk', '', { pt: ['1', '1'] });
const ids = (s: GameState, name: string, zone: 'graveyard', p: 'p1' | 'p2' | 'p3' | 'p4'): ObjectId[] => findAll(s, name, zone, p);
const gy = (s: GameState, p: 'p1' | 'p2' | 'p3' | 'p4'): number => s.zones.graveyard[p]!.length;
const lib = (s: GameState, p: 'p1' | 'p2' | 'p3' | 'p4'): number => s.zones.library[p]!.length;
const board = (g: Partial<Record<'p1' | 'p2' | 'p3' | 'p4', string[]>>): GameState =>
  mpScenario({ defs: [GRUNT, FOO, BAR], zones: { p1: { battlefield: ['Test Frost Grunt'], graveyard: g.p1 ?? [] }, p2: { graveyard: g.p2 ?? [] }, p3: { graveyard: g.p3 ?? [] }, p4: { graveyard: g.p4 ?? [] } } });
const grunts = (s: GameState): ObjectId[] => findAll(s, 'Test Frost Grunt', 'battlefield', 'p1');

describe('CR 702.24a, 404.1, 401.4, 118.3: "Cumulative upkeep--Put two cards from a single graveyard on the bottom of their owner\'s library." (Jötun Grunt)', () => {
  it('is automated', () => expect(noManual(GRUNT), JSON.stringify(GRUNT.automation)).toBe(true));
  it('pays with two cards of an opponent\'s graveyard: each goes to the bottom of ITS OWNER\'s library; the permanent stays with an age counter', () => {
    const s0 = board({ p2: ['Test Grave Foo', 'Test Grave Bar', 'Test Grave Foo'] });
    const up = advanceTo(s0, 5, 'upkeep');
    const l2 = lib(up, 'p2');
    const s = resolveAll(up);
    expect(grunts(s)).toHaveLength(1);
    expect(s.objects[grunts(s)[0]!]!.counters['age']).toBe(1);
    expect(gy(s, 'p2')).toBe(1);
    expect(lib(s, 'p2')).toBe(l2 + 2);
    expect(lib(s, 'p1')).toBe(lib(up, 'p1'));
  });
  it('the payer picks which graveyard: two of their own go to their own library', () => {
    const s0 = board({ p1: ['Test Grave Foo', 'Test Grave Bar'], p2: ['Test Grave Foo', 'Test Grave Bar'] });
    const mine = ids(s0, 'Test Grave Foo', 'graveyard', 'p1').concat(ids(s0, 'Test Grave Bar', 'graveyard', 'p1'));
    const up = advanceTo(s0, 5, 'upkeep');
    const s = resolveAll(up, [mine]);
    expect(gy(s, 'p1')).toBe(0);
    expect(gy(s, 'p2')).toBe(2);
    expect(lib(s, 'p1')).toBe(lib(up, 'p1') + 2);
    expect(grunts(s)).toHaveLength(1);
  });
  it('negative: one card in each of two graveyards can\'t pay it (no single graveyard holds two): the permanent is sacrificed, nothing moves', () => {
    const s0 = board({ p1: ['Test Grave Foo'], p2: ['Test Grave Bar'] });
    const up = advanceTo(s0, 5, 'upkeep');
    const s = resolveAll(up);
    expect(grunts(s)).toHaveLength(0);
    expect(lib(s, 'p2')).toBe(lib(up, 'p2'));
    expect(gy(s, 'p2')).toBe(1);
  });
  it('negative: declining the payment sacrifices it and moves no card', () => {
    const s0 = board({ p2: ['Test Grave Foo', 'Test Grave Bar'] });
    const s = resolveAll(advanceTo(s0, 5, 'upkeep'), [], [false]);
    expect(grunts(s)).toHaveLength(0);
    expect(gy(s, 'p2')).toBe(2);
  });
  it('negative: an opponent\'s upkeep does not trigger it', () => {
    const s0 = board({ p2: ['Test Grave Foo', 'Test Grave Bar'] });
    const s = resolveAll(advanceTo(s0, 2, 'upkeep'));
    expect(grunts(s)).toHaveLength(1);
    expect(gy(s, 'p2')).toBe(2);
  });
  it('as an activated ability\'s cost the same wording is read (three cards form)', () => {
    const d = card('Test Frost Tomb', 'Artifact', '{T}, Put three cards from a single graveyard on the bottom of their owner\'s library: Draw a card.');
    expect(noManual(d), JSON.stringify(d.automation)).toBe(true);
  });
});
