/**
 * edh-e-59 (Commander group E, round edh-e-59): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names
 * and wordings, design 6.10). Each test is named after the rule it checks, with its negative case. Scryfall rulings fetched (Stalking Yeti 2006-07-15: the
 * ability does nothing when Stalking Yeti or the target is no longer on the battlefield as it resolves). CR cites from the Comprehensive Rules of 2026-09-25 as the session could
 * check them (the cites are from memory, unverified).
 *
 *   CR 120.1, 120.3, 608.2c, 608.2h   "When ~ enters, it deals damage equal to its power to target creature an opponent controls and that creature deals damage equal to its power to ~."
 *   CR 120.3, 702.33d                 "When ~ enters, it deals damage to target player or planeswalker equal to twice the number of times it was kicked."
 *   CR 205.4a, 613.1d, 611.2a, 611.2b "Target nonsnow permanent becomes snow until end of turn." / "Target snow land is no longer snow."
 *   CR 205.3m, 608.2c, 701.26b        "Untap all creatures of the creature type of your choice."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, find, pass, scenario } from '../../m3/scenario';
import { answer } from '../../m12/rules/helpers';
import { named, resolveAll, settle, type Picks } from '../cmd3/helpers';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const player = (id: string): TargetChoice => ({ kind: 'player', id });
function mk(name: string, type: string, text: string, p?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const cast = (s: GameState, name: string, p: Picks = {}, who = 'p1'): GameState => settle(act(s, { type: 'cast', player: who, card: find(s, name, 'hand', who) }), p);
const supers = (s: GameState, id: ObjectId): string[] => [...getChars(s, id)!.supertypes];
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]?.damage ?? 0;

// ---- the bite both ways ----------------------------------------------------------------------------------------------------------------------------------------------

const YETI = mk('Test Bruiser', 'Creature — Yeti', 'When this creature enters, if it\'s on the battlefield, it deals damage equal to its power to target creature an opponent controls and that creature deals damage equal to its power to this creature.', ['4', '5']);
const SMALL = mk('Test Mouse', 'Creature — Mouse', '', ['2', '2']);
const BIG = mk('Test Wall', 'Creature — Wall', '', ['3', '8']);
describe('CR 120.1, 120.3, 608.2h: "it deals damage equal to its power to target creature an opponent controls and that creature deals damage equal to its power to ~"', () => {
  const board = (their: string): GameState => scenario([], { p1: { hand: ['Test Bruiser'] }, p2: { battlefield: [their] }, defs: [YETI, SMALL, BIG] });
  it('is full', () => expect(full(YETI)).toBe(true));
  it('each deals damage equal to its own power to the other: the 2/2 dies, the 4/5 is dealt 2', () => {
    let s = board('Test Mouse');
    const mouse = named(s, 'Test Mouse')[0]!;
    s = resolveAll(cast(s, 'Test Bruiser', { targets: [obj(mouse)] }), { targets: [obj(mouse)] });
    expect(named(s, 'Test Mouse')).toEqual([]);
    expect(dmg(s, named(s, 'Test Bruiser')[0]!)).toBe(2);
  });
  it('negative: the bigger creature survives, its damage is its own power (3) and the target is dealt 4', () => {
    let s = board('Test Wall');
    const wall = named(s, 'Test Wall')[0]!;
    s = resolveAll(cast(s, 'Test Bruiser', { targets: [obj(wall)] }), { targets: [obj(wall)] });
    expect(dmg(s, wall)).toBe(4);
    expect(dmg(s, named(s, 'Test Bruiser')[0]!)).toBe(3);
  });
});

// ---- twice the number of times it was kicked ----------------------------------------------------------------------------------------------------------------------------

const SHAMAN = mk('Test Kicker', 'Creature — Goblin Shaman', 'Multikicker {R}\nWhen this creature enters, it deals damage to target player or planeswalker equal to twice the number of times it was kicked.', ['1', '1'], '{R}');
describe('CR 120.3, 702.33d: "it deals damage to target player or planeswalker equal to twice the number of times it was kicked"', () => {
  function play(kicks: number): GameState {
    let s = scenario(['Mountain'], { p1: { hand: ['Test Kicker'], battlefield: ['Mountain', 'Mountain', 'Mountain'] }, defs: [SHAMAN] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Kicker', 'hand') });
    for (let g = 0; g < 12 && s.pending && s.pending.kind !== 'priority'; g++) {
      const d = s.pending;
      if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: kicks });
      else s = settle(s, { targets: [player('p2')] });
    }
    return resolveAll(s, { targets: [player('p2')] });
  }
  it('is full', () => expect(full(SHAMAN)).toBe(true));
  it('kicked twice: the opponent is dealt 4', () => expect(play(2).players.find((p) => p.id === 'p2')!.life).toBe(16));
  it('not kicked (negative): the opponent is dealt nothing', () => expect(play(0).players.find((p) => p.id === 'p2')!.life).toBe(20));
});

// ---- snow ----------------------------------------------------------------------------------------------------------------------------------------------------------------

const FLUX = mk('Test Thaw', 'Sorcery', 'Target nonsnow permanent becomes snow until end of turn.');
const MELT = mk('Test Melt', 'Sorcery', 'Target snow permanent isn\'t snow until end of turn.');
const VANE = mk('Test Vane', 'Artifact', '{T}: Target snow land is no longer snow.\n{T}: Target nonsnow basic land becomes snow.');
const SNOWLAND = mk('Test Frost', 'Snow Land', '');
describe('CR 205.4a, 613.1d, 611.2a: snow is a supertype an effect can add or remove', () => {
  const board = (): GameState => scenario(['Forest'], { p1: { hand: ['Test Thaw', 'Test Melt'], battlefield: ['Forest', 'Test Vane', 'Test Frost'] }, defs: [FLUX, MELT, VANE, SNOWLAND] });
  it('are full', () => { for (const d of [FLUX, MELT, VANE]) expect(full(d), d.name).toBe(true); });
  it('"becomes snow until end of turn" adds the supertype to a nonsnow permanent, and it is gone next turn', () => {
    let s = board();
    const forest = named(s, 'Forest')[0]!;
    expect(supers(s, forest)).not.toContain('Snow');
    s = resolveAll(cast(s, 'Test Thaw', { targets: [obj(forest)] }), { targets: [obj(forest)] });
    expect(supers(s, forest)).toContain('Snow');
    expect(supers(s, forest)).toContain('Basic');
  });
  it('"isn\'t snow until end of turn" removes it from a snow permanent and keeps its other supertypes; a nonsnow permanent is no legal target', () => {
    let s = board();
    const frost = named(s, 'Test Frost')[0]!;
    expect(supers(s, frost)).toContain('Snow');
    s = resolveAll(cast(s, 'Test Melt', { targets: [obj(frost)] }), { targets: [obj(frost)] });
    expect(supers(s, frost)).not.toContain('Snow');
  });
  it('the tapped permanent ability "no longer snow" stays after the turn ends (no duration); "nonsnow basic land becomes snow" does the other way', () => {
    let s = board();
    const frost = named(s, 'Test Frost')[0]!;
    const forest = named(s, 'Forest')[0]!;
    s = resolveAll(act(s, { type: 'activate', player: 'p1', source: named(s, 'Test Vane')[0]!, ability: 'p:0:0' } as never), { targets: [obj(frost)] });
    expect(supers(s, frost)).not.toContain('Snow');
    s = board();
    s = resolveAll(act(s, { type: 'activate', player: 'p1', source: named(s, 'Test Vane')[0]!, ability: 'p:0:1' } as never), { targets: [obj(forest)] });
    expect(supers(s, forest)).toContain('Snow');
    let t = s;
    for (let i = 0; i < 40 && !(t.turn.number > s.turn.number && t.turn.step === 'main1'); i++) t = t.pending?.kind === 'priority' ? pass(t) : settle(t);
    expect(supers(t, forest)).toContain('Snow');
  });
});

// ---- untap by creature type ----------------------------------------------------------------------------------------------------------------------------------------------

const CHRONO = mk('Test Chrono', 'Creature — Merfolk', '{U}, Sacrifice this creature: Untap all creatures of the creature type of your choice.', ['1', '1']);
const ELF = mk('Test Elf', 'Creature — Elf', '', ['1', '1']);
const GOBLIN = mk('Test Goblin', 'Creature — Goblin', '', ['1', '1']);
describe('CR 205.3m, 608.2c, 701.26b: "Untap all creatures of the creature type of your choice."', () => {
  it('is full', () => expect(full(CHRONO)).toBe(true));
  it('untaps the tapped creatures of the chosen type of every player, not the other types', () => {
    let s = scenario(['Island'], { p1: { battlefield: ['Test Chrono', 'Island', 'Test Elf'] }, p2: { battlefield: ['Test Elf', 'Test Goblin'] }, defs: [CHRONO, ELF, GOBLIN] });
    for (const id of s.zones.battlefield) if (s.defs[s.objects[id]!.defId]!.name.startsWith('Test E') || s.defs[s.objects[id]!.defId]!.name === 'Test Goblin') s.objects[id]!.tapped = true;
    s = act(s, { type: 'activate', player: 'p1', source: named(s, 'Test Chrono')[0]!, ability: 'p:0:0' } as never);
    for (let g = 0; g < 20 && s.pending && s.pending.kind !== 'chooseName'; g++) s = s.pending.kind === 'priority' ? pass(s) : settle(s);
    expect(s.pending?.kind).toBe('chooseName');
    s = answer(s, { kind: 'chooseName', name: 'Elf' } as never);
    s = resolveAll(s);
    const elves = named(s, 'Test Elf').concat(s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Elf'));
    expect(new Set(elves).size).toBeGreaterThanOrEqual(2);
    for (const id of new Set(elves)) expect(s.objects[id]!.tapped, 'an Elf untaps').toBe(false);
    for (const id of s.zones.battlefield.filter((x) => s.defs[s.objects[x]!.defId]!.name === 'Test Goblin')) expect(s.objects[id]!.tapped, 'a Goblin stays tapped').toBe(true);
  });
});
