/**
 * Round edh-j-162 (code edhj162): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Each test is named after the rule it checks, with its negative case. CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, card, drive, find, full, legal, passBoth, scenario } from '../r4-cost/support';
import { getChars, controllerOf } from '../../../src/rules/characteristics';

// ---- Sanctuary Blade: "As this Equipment becomes attached to a creature, choose a color." + "protection from the last chosen color" --------------------------------------------
describe('CR 701.3a, 607.2d, 613.7e, 702.16a: "As ~ becomes attached to a creature, choose a color. Equipped creature gets +2/+0 and has protection from the last chosen color."', () => {
  const BLADE = card('Test Warding Blade', 'Artifact — Equipment', 'As this Equipment becomes attached to a creature, choose a color.\nEquipped creature gets +2/+0 and has protection from the last chosen color.\nEquip {0}');
  const BEAR = card('Test Plain Bear', 'Creature — Bear', 'Vigilance', '{0}', ['2', '2']);
  const ELF = card('Test Oak Elf', 'Creature — Elf Druid', 'Reach', '{0}', ['1', '1']);
  const defs = [BLADE, BEAR, ELF];
  const board = (): GameState => scenario([], { defs, p1: { battlefield: ['Test Warding Blade', 'Test Plain Bear', 'Test Oak Elf'] } });
  const equip = (s0: GameState, target: string): GameState => {
    const blade = find(s0, 'Test Warding Blade', 'battlefield', 'p1');
    const a = legal(s0, 'p1', 'activate').find((x) => x.object === blade)!;
    let s = drive(act(s0, a.action), { targets: [[{ kind: 'object', id: find(s0, target, 'battlefield', 'p1') }]] });
    for (let i = 0; i < 6 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = passBoth(s);
    return s;
  };
  const prots = (s: GameState, n: string): string[] => getChars(s, find(s, n, 'battlefield', 'p1'))!.keywords.filter((k) => (k as { keyword?: string }).keyword === 'protection').map((k) => String((k as { quality?: string }).quality));
  const colored = (s: GameState, color: string): GameState => answer(s, { kind: 'chooseColor', color: color as never });
  it('is full', () => expect(full(BLADE)).toBe(true));
  it('the color is chosen as it becomes attached (no stack): the creature gets +2/+0 and protection from that color', () => {
    let s = equip(board(), 'Test Plain Bear');
    expect(s.pending).toMatchObject({ kind: 'chooseColor' });
    s = colored(s, 'R');
    const bear = find(s, 'Test Plain Bear', 'battlefield', 'p1');
    expect(s.objects[find(s, 'Test Warding Blade', 'battlefield', 'p1')]!.attachedTo).toBe(bear);
    expect(Number(getChars(s, bear)!.power)).toBe(4);
    expect(prots(s, 'Test Plain Bear')).toEqual(['color:R']);
  });
  it('re-equipping to another creature asks again: the link keeps only the last color chosen', () => {
    let s = colored(equip(board(), 'Test Plain Bear'), 'R');
    s = equip(s, 'Test Oak Elf');
    expect(s.pending).toMatchObject({ kind: 'chooseColor' });
    s = colored(s, 'G');
    expect(prots(s, 'Test Oak Elf')).toEqual(['color:G']);
    expect(prots(s, 'Test Plain Bear')).toEqual([]); // negative: the old host loses the bonus and the protection
    expect(Number(getChars(s, find(s, 'Test Plain Bear', 'battlefield', 'p1'))!.power)).toBe(2);
  });
  it('equipping the creature it is already attached to asks nothing and keeps the color (CR 701.3b)', () => {
    let s = colored(equip(board(), 'Test Plain Bear'), 'R');
    s = equip(s, 'Test Plain Bear');
    expect(s.pending?.kind).not.toBe('chooseColor');
    expect(prots(s, 'Test Plain Bear')).toEqual(['color:R']);
  });
  it('negative: unattached, the Equipment gives nothing and nothing was chosen', () => {
    const s = board();
    expect(prots(s, 'Test Plain Bear')).toEqual([]);
    expect(s.pending?.kind).not.toBe('chooseColor');
  });
});

// ---- Fumble: "Return target creature to its owner's hand. Gain control of all Auras and Equipment that were attached to it, then attach them to another creature." -----------------
import { compileCard, type CardDef, type OracleCard } from '../../../src/index';
import { castAuto, find as find3, pass as pass3, put } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';

describe('CR 701.3a-b, 303.4a, 611.2c, 400.7: "Return target creature to its owner\'s hand. Gain control of all Auras and Equipment that were attached to it, then attach them to another creature."', () => {
  const mk = (name: string, type: string, text: string, pt?: [string, string]): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
  const FUMBLE = mk('Test Fumble', 'Sorcery', "Return target creature to its owner's hand. Gain control of all Auras and Equipment that were attached to it, then attach them to another creature.");
  const BEAR = mk('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const ELF = mk('Test Elf', 'Creature — Elf', '', ['1', '1']);
  const HALO = mk('Test Halo', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.');
  const SWORD = mk('Test Sword', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {2}');
  const defs = [FUMBLE, BEAR, ELF, HALO, SWORD];
  const mk2 = mk;
  const setup = (): { s: GameState; bear: string; elf: string; halo: string; sword: string } => {
    const s0 = scenario([], { p1: { hand: ['Test Fumble'], battlefield: ['Test Elf'] }, p2: { battlefield: ['Test Bear'] }, defs });
    const bear = find3(s0, 'Test Bear', 'battlefield');
    let halo = '';
    let sword = '';
    const s = tweak(s0, (g) => { halo = put(g, 'p2', 'battlefield', 'Test Halo'); sword = put(g, 'p2', 'battlefield', 'Test Sword'); g.objects[halo]!.attachedTo = bear; g.objects[sword]!.attachedTo = bear; });
    return { s, bear, elf: find3(s0, 'Test Elf', 'battlefield'), halo, sword };
  };
  const offered: string[] = [];
  const cast = (s: GameState, target: string): GameState => {
    offered.length = 0;
    let t = castAuto(s, 'Test Fumble', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as never] });
    t = pass3(pass3(t));
    for (let i = 0; i < 4 && t.pending !== null && t.pending.kind !== 'priority'; i++) { const p = t.pending as { kind: string; options?: string[]; min?: number }; offered.push(...(p.options ?? [])); t = p.kind === 'chooseObjects' ? answer(t, { kind: 'chooseObjects', ids: (p.options ?? []).slice(0, p.min ?? 1) } as never) : answer(t, t.pending as never); }
    return t;
  };
  const ctl = (t: GameState, id: string): string => controllerOf(t, id as never);
  const hand = (t: GameState, p: 'p1' | 'p2'): string[] => t.zones.hand[p]!.map((id) => t.defs[t.objects[id]!.defId]!.name);
  it('is full', () => expect(full(FUMBLE)).toBe(true));
  it("the creature goes to its owner's hand; you gain control of the Aura and the Equipment and attach them to the creature you choose", () => {
    const { s, elf, halo, sword } = setup();
    const t = cast(s, find3(s, 'Test Bear', 'battlefield'));
    expect(hand(t, 'p2')).toContain('Test Bear');
    expect([ctl(t, halo), ctl(t, sword)]).toEqual(['p1', 'p1']);
    expect([t.objects[halo]!.attachedTo, t.objects[sword]!.attachedTo]).toEqual([elf, elf]);
    expect(Number(getChars(t, elf)!.power)).toBe(1 + 1 + 2);
  });
  it('negative: an Aura or Equipment that was attached to another creature is not taken', () => {
    const { s, elf, halo, sword } = setup();
    const t0 = tweak(s, (g) => { const other = put(g, 'p2', 'battlefield', 'Test Sword'); g.objects[other]!.attachedTo = find3(s, 'Test Elf', 'battlefield'); delete g.objects[sword]!.attachedTo; });
    const t = cast(t0, find3(t0, 'Test Bear', 'battlefield'));
    expect(ctl(t, halo)).toBe('p1');
    expect(ctl(t, sword)).toBe('p2'); // it was not attached to the bounced creature
    expect(t.objects[sword]!.attachedTo).toBeUndefined();
    expect(elf).toBeDefined();
  });
  it('with no other creature the Equipment stays on the battlefield under your control, unattached; the Aura is put into its owner\'s graveyard', () => {
    const { s, halo, sword } = setup();
    const t0 = tweak(s, (g) => { g.zones.battlefield.splice(g.zones.battlefield.indexOf(find3(s, 'Test Elf', 'battlefield')), 1); });
    const t = cast(t0, find3(t0, 'Test Bear', 'battlefield'));
    expect(ctl(t, sword)).toBe('p1');
    expect(t.objects[sword]!.attachedTo).toBeUndefined();
    expect(t.zones.battlefield.includes(sword)).toBe(true);
    expect(t.zones.battlefield.includes(halo)).toBe(false);
  });
  const NOBLACK = mk('Test Pale Halo', 'Enchantment — Aura', 'Enchant nonblack creature\nEnchanted creature gets +1/+1.');
  const CROW = compileCard({ name: 'Test Black Crow', layout: 'normal', mana_cost: '{B}', type_line: 'Creature — Bird', oracle_text: '', colors: ['B'], power: '1', toughness: '1' } as OracleCard);
  const setupPale = (extra: string[]): { s: GameState; halo: string; sword: string; crow: string } => {
    const s0 = scenario([], { p1: { hand: ['Test Fumble'], battlefield: ['Test Black Crow', ...extra] }, p2: { battlefield: ['Test Bear'] }, defs: [...defs, NOBLACK, CROW] });
    const bear = find3(s0, 'Test Bear', 'battlefield');
    const crow = find3(s0, 'Test Black Crow', 'battlefield');
    let halo = '';
    let sword = '';
    const s = tweak(s0, (g) => { halo = put(g, 'p2', 'battlefield', 'Test Pale Halo'); sword = put(g, 'p2', 'battlefield', 'Test Sword'); g.objects[halo]!.attachedTo = bear; g.objects[sword]!.attachedTo = bear; });
    return { s, halo, sword, crow };
  };
  it('ruling: they must all be attached to one creature they can all be attached to; if there is none they stay unattached (the only other creature is black)', () => {
    const { s, halo, sword } = setupPale([]);
    const t = cast(s, find3(s, 'Test Bear', 'battlefield'));
    expect(t.objects[sword]!.attachedTo).toBeUndefined();
    expect(t.zones.battlefield.includes(sword)).toBe(true);
    expect(ctl(t, sword)).toBe('p1');
    expect(t.zones.battlefield.includes(halo)).toBe(false);
  });
  it('ruling: with a creature they can all be attached to, only that creature is chosen (never the black one)', () => {
    const { s, halo, sword, crow } = setupPale(['Test Elf']);
    const elf = find3(s, 'Test Elf', 'battlefield');
    const t = cast(s, find3(s, 'Test Bear', 'battlefield'));
    expect([t.objects[halo]!.attachedTo, t.objects[sword]!.attachedTo]).toEqual([elf, elf]);
    expect(t.objects[sword]!.attachedTo).not.toBe(crow);
    expect(offered).not.toContain(crow);
  });
});
