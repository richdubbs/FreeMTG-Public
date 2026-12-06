/**
 * Commander group B/D, round edh-j-13: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default
 * compiler. Alice (p1) is the active player of turn 1, Bob (p2) the opponent. Each test is named after the rule it checks, with its negative case. CR cites are from memory of the
 * Comprehensive Rules: unverified.
 *
 *   CR 701.14a, 701.14b, 608.2b, 205.3m, 115.1  "Choose two target creatures that share no creature types. Those creatures fight each other." (Rivals' Duel; rulings 2008-04-01)
 *   CR 509.1, 509.1a, 724.1       "The attacking player chooses how each creature blocks each combat." (Invasion Plans)
 *   CR 603.7, 400.7, 406.1        "exile it and choose target creature an opponent controls. When that creature leaves the battlefield, return this card from exile ..." (Lucius the Eternal)
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, pass } from '../../m3/scenario';
import { activatedAbilities } from '../../../src/index';
import { card, cast, drive, find, full, obj, passBoth, resolveAll, scenario } from '../r5-cost/support';

const ptOf = (s: GameState, id: ObjectId): [number, number] => { const c = getChars(s, id)!; return [Number(c.power), Number(c.toughness)]; };
const BASICS = ['Island', 'Swamp', 'Mountain', 'Forest', 'Plains'];

describe('CR 701.14a, 608.2b, 205.3m: "Choose two target creatures that share no creature types. Those creatures fight each other." (Rivals\' Duel)', () => {
  const DUEL = card('Test Rival Clash', 'Sorcery', 'Choose two target creatures that share no creature types. Those creatures fight each other.', '{0}');
  const ELF = card('Test Elf Wizard', 'Creature — Elf Wizard', '', '{0}', ['3', '3']);
  const DWARF = card('Test Dwarf Cleric', 'Creature — Dwarf Cleric', '', '{0}', ['2', '2']);
  const KIN = card('Test Elf Cleric', 'Creature — Elf Cleric', '', '{0}', ['1', '1']);
  const SHAPE = card('Test Shifting Form', 'Creature — Shapeshifter', 'Changeling', '{0}', ['2', '4']);
  const TANK = card('Test Typeless Wall', 'Artifact Creature', '', '{0}', ['0', '5']);
  const defs = [DUEL, ELF, DWARF, KIN, SHAPE, TANK];
  const board = (): GameState => scenario(BASICS, { defs, p1: { hand: ['Test Rival Clash'], battlefield: ['Test Elf Wizard', 'Test Elf Cleric'] }, p2: { battlefield: ['Test Dwarf Cleric', 'Test Shifting Form', 'Test Typeless Wall'] } });
  const z = (s: GameState, id: ObjectId): string | undefined => s.objects[id]?.zone;
  it('is fully automated', () => expect(full(DUEL)).toBe(true));
  it('an Elf Wizard (3/3) and a Dwarf Cleric (2/2) share no type: they fight, the Dwarf dies, the Elf keeps 2 damage', () => {
    const s0 = board();
    const elf = find(s0, 'Test Elf Wizard', 'battlefield', 'p1');
    const dwarf = find(s0, 'Test Dwarf Cleric', 'battlefield', 'p2');
    const s = resolveAll(cast(s0, 'Test Rival Clash', { targets: [[obj(elf), obj(dwarf)]] }));
    expect(z(s, dwarf)).toBeUndefined();
    expect(z(s, elf)).toBe('battlefield');
    expect(s.objects[elf]!.damage).toBe(2);
  });
  it('two creatures controlled by the same player may be chosen (ruling 2008-04-01)', () => {
    const s0 = board();
    const typeless = find(s0, 'Test Typeless Wall', 'battlefield', 'p2');
    const dwarf = find(s0, 'Test Dwarf Cleric', 'battlefield', 'p2');
    const s = resolveAll(cast(s0, 'Test Rival Clash', { targets: [[obj(typeless), obj(dwarf)]] }));
    expect(s.objects[typeless]!.damage).toBe(2);
    expect(s.objects[dwarf]!.damage).toBe(0);
  });
  it('negative (CR 601.2c): two Clerics share a creature type, so the pair is refused as the spell is cast', () => {
    const s0 = board();
    const kin = find(s0, 'Test Elf Cleric', 'battlefield', 'p1');
    const dwarf = find(s0, 'Test Dwarf Cleric', 'battlefield', 'p2');
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Rival Clash', 'hand', 'p1') });
    expect(s.pending?.kind).toBe('chooseTargets');
    expect(() => answer(s, { kind: 'chooseTargets', targets: [obj(kin), obj(dwarf)] })).toThrow(/must share no creature type/);
  });
  it('negative (CR 702.73a): a changeling has every creature type, so it shares one with any creature that has one; with a typeless creature it shares none', () => {
    const s0 = board();
    const shape = find(s0, 'Test Shifting Form', 'battlefield', 'p2');
    const elf = find(s0, 'Test Elf Wizard', 'battlefield', 'p1');
    const typeless = find(s0, 'Test Typeless Wall', 'battlefield', 'p2');
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Rival Clash', 'hand', 'p1') });
    expect(() => answer(s, { kind: 'chooseTargets', targets: [obj(shape), obj(elf)] })).toThrow(/must share no creature type/);
    const ok = resolveAll(cast(s0, 'Test Rival Clash', { targets: [[obj(shape), obj(typeless)]] }));
    expect(ok.objects[shape]!.damage).toBe(0);
    expect(ok.objects[typeless]!.damage).toBe(2);
  });
  it('ruling 2008-04-01: if an effect makes the two targets share a creature type before it resolves, the spell does not resolve', () => {
    const GIFT = card('Test Shape Gift', 'Enchantment', 'Flash\nAll creatures are Elves in addition to their other creature types.', '{0}');
    const s0 = scenario(BASICS, { defs: [...defs, GIFT], p1: { hand: ['Test Rival Clash', 'Test Shape Gift'], battlefield: ['Test Elf Wizard', 'Test Elf Cleric'] }, p2: { battlefield: ['Test Dwarf Cleric', 'Test Shifting Form', 'Test Typeless Wall'] } });
    const elf = find(s0, 'Test Elf Wizard', 'battlefield', 'p1');
    const dwarf = find(s0, 'Test Dwarf Cleric', 'battlefield', 'p2');
    const s1 = cast(s0, 'Test Rival Clash', { targets: [[obj(elf), obj(dwarf)]] });
    const s2 = cast(s1, 'Test Shape Gift'); // in response: every creature is an Elf too
    const s = resolveAll(s2);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Shape Gift'), 'the enchantment resolved first').toBe(true);
    expect(z(s, dwarf)).toBe('battlefield');
    expect(s.objects[elf]!.damage).toBe(0);
    expect(s.objects[dwarf]!.damage).toBe(0);
  });
  it('ruling 2008-04-01: if one of the creatures leaves before it resolves, the other deals and takes no damage', () => {
    const s0 = board();
    const elf = find(s0, 'Test Elf Wizard', 'battlefield', 'p1');
    const dwarf = find(s0, 'Test Dwarf Cleric', 'battlefield', 'p2');
    const s1 = cast(s0, 'Test Rival Clash', { targets: [[obj(elf), obj(dwarf)]] });
    // the Dwarf leaves the battlefield in response (test setup: removed like a destroy)
    s1.zones.battlefield = s1.zones.battlefield.filter((id) => id !== dwarf);
    delete s1.objects[dwarf];
    const s = resolveAll(s1);
    expect(s.objects[elf]!.damage).toBe(0);
  });
});

describe('CR 509.1, 509.1a, 724.1: "The attacking player chooses how each creature blocks each combat." (Invasion Plans)', () => {
  const PLANS = card('Test Forced March', 'Enchantment', 'The attacking player chooses how each creature blocks each combat.', '{0}');
  const RAIDER = card('Test Raid Leader', 'Creature — Human', '', '{0}', ['2', '2']);
  const WALL = card('Test Border Wall', 'Creature — Wall', '', '{0}', ['0', '4']);
  const defs = [PLANS, RAIDER, WALL];
  /** Alice attacks with the raider; returns the state at Bob's declare blockers decision. */
  function atBlocks(withPlans: boolean): GameState {
    const s0 = scenario(BASICS, { defs, p1: { battlefield: ['Test Raid Leader', ...(withPlans ? ['Test Forced March'] : [])] }, p2: { battlefield: ['Test Border Wall'] } });
    let s = s0;
    for (let i = 0; i < 40 && s.pending?.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Test Raid Leader', 'battlefield', 'p1'), defender: 'p2' }] });
    for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
    return s;
  }
  it('is fully automated', () => expect(full(PLANS)).toBe(true));
  it('with the enchantment, the blockers of the defending player are declared by the attacking player (Alice), and her declaration is the one that counts', () => {
    const s = atBlocks(true);
    const d = s.pending as unknown as { kind: string; player: string; decidedBy?: string };
    expect(d.kind).toBe('declareBlockers');
    expect(d.player).toBe('p2');
    expect(d.decidedBy).toBe('p1');
    const wall = find(s, 'Test Border Wall', 'battlefield', 'p2');
    const raider = find(s, 'Test Raid Leader', 'battlefield', 'p1');
    const after = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: wall, attacker: raider }] });
    expect(after.combat!.blockers.some((b) => b.id === wall && b.blocking.includes(raider))).toBe(true);
  });
  it('negative: without it, the defending player declares their own blockers (no other chooser)', () => {
    const s = atBlocks(false);
    const d = s.pending as unknown as { kind: string; player: string; decidedBy?: string };
    expect(d.kind).toBe('declareBlockers');
    expect(d.player).toBe('p2');
    expect(d.decidedBy).toBeUndefined();
  });
  it('negative: a reading of "this combat" or of the defending player is not this rule', () => {
    expect(full(card('Test Forced Once', 'Enchantment', 'The attacking player chooses how each creature blocks this combat.', '{0}'))).toBe(false);
    expect(full(card('Test Forced Defender', 'Enchantment', 'The defending player chooses how each creature blocks each combat.', '{0}'))).toBe(false);
  });
});
