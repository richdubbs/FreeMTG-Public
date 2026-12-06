/**
 * Commander group E, round edh-e-105: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default
 * compiler. Alice (p1) is the active player of turn 1. Each test is named after the rule it checks, with its negative case. CR cites from memory (the rules text was not re-read in
 * this round; listed as unverified in the record).
 *
 *   CR 613.1d, 205.1a, 611.2a, 608.2h   "When an opponent casts a spell, if this permanent is an enchantment, it becomes an Illusion creature with power and toughness each equal to
 *                                        that spell's mana value." (Veiled Sentry; ruling 2004-10-04: it is no longer an enchantment, the value is remembered)
 *   CR 303.4f, 301.5c, 603.2            "Whenever equipped creature deals combat damage, you may put an Aura card from your hand onto the battlefield attached to it." (Holy Avenger)
 *   CR 120.3, 608.2c                    "~ deals 2 damage to target tapped creature for each card you've drawn this turn." (Niko Aris)
 *   CR 701.9a, 205.3i, 107.1            "Target player discards a card for each basic land type among lands you control." (Voices from the Void)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { card, cast, full, obj, resolveAll, scenario } from '../r3-cost/support';
import { find, pass } from '../../m3/scenario';
import { answer, declareAttackers, passUntil, toDeclareAttackers, tweak } from '../../m4/helpers';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const bfNamed = (s: GameState, name: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name && (p === undefined || s.objects[id]!.controller === p));
const handOf = (s: GameState, p: PlayerId): string[] => s.zones.hand[p]!.map((id) => nameOf(s, id));
const gyOf = (s: GameState, p: PlayerId): string[] => s.zones.graveyard[p]!.map((id) => nameOf(s, id));
const damageOn = (s: GameState, id: ObjectId): number => s.objects[id]!.damage;

describe('"When an opponent casts a spell, if this permanent is an enchantment, it becomes an Illusion creature with power and toughness each equal to that spell\'s mana value." (CR 613.1d, 611.2a)', () => {
  const SENTINEL = card('Test Sentinel', 'Enchantment', "When an opponent casts a spell, if this permanent is an enchantment, it becomes an Illusion creature with power and toughness each equal to that spell's mana value.");
  const ZORB = card('Test Zorb', 'Instant', 'You gain 1 life.', '{3}');
  const GLINT = card('Test Glint', 'Instant', 'You gain 1 life.', '{5}');
  const defs = [SENTINEL, ZORB, GLINT];
  const start = (p1hand: string[] = [], p2hand: string[] = ['Test Zorb']) => scenario([], { p1: { hand: p1hand, battlefield: ['Test Sentinel', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'] }, p2: { hand: p2hand, battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'] }, defs });
  const sentinel = (s: GameState) => getChars(s, find(s, 'Test Sentinel', 'battlefield', 'p1'));
  it('has no manual part', () => expect(full(SENTINEL)).toBe(true));
  it("an opponent's spell of mana value 3 turns it into a 3/3 Illusion creature that is no longer an enchantment, and it stays so after the spell has resolved (the value is remembered)", () => {
    let s = pass(start());
    s = resolveAll(cast(s, 'Test Zorb', {}, 'p2'));
    const c = sentinel(s);
    expect(c.types).toEqual(['Creature']);
    expect(c.subtypes).toEqual(['Illusion']);
    expect([c.power, c.toughness]).toEqual(['3', '3']);
  });
  it("the negative case: your own spell does not trigger it (an opponent's does)", () => {
    const s0 = start(['Test Zorb'], []);
    const s = resolveAll(cast(s0, 'Test Zorb', {}, 'p1'));
    expect(sentinel(s).types).toEqual(['Enchantment']);
  });
  it("the negative case: once it is a creature, a second spell does not change it (the intervening \"if this permanent is an enchantment\" is false: still 3/3, not 5/5)", () => {
    let s = pass(start([], ['Test Zorb', 'Test Glint']));
    s = resolveAll(cast(s, 'Test Zorb', {}, 'p2'));
    s = resolveAll(cast(pass(s), 'Test Glint', {}, 'p2'));
    const c = sentinel(s);
    expect([c.power, c.toughness]).toEqual(['3', '3']);
  });
});

describe('"Whenever equipped creature deals combat damage, you may put an Aura card from your hand onto the battlefield attached to it." (CR 303.4f, 301.5c)', () => {
  const AVENGER = card('Test Avenger', 'Artifact — Equipment', 'Equipped creature has double strike.\nWhenever equipped creature deals combat damage, you may put an Aura card from your hand onto the battlefield attached to it.\nEquip {2}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const BOON = card('Test Boon', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.');
  const MIRE = card('Test Mire', 'Enchantment — Aura', 'Enchant land\nEnchanted land has "{T}: Add {B}."');
  const defs = [AVENGER, BEAR, BOON, MIRE];
  const start = (hand: string[]) => {
    const s0 = scenario([], { p1: { hand, battlefield: ['Test Avenger', 'Test Bear'] }, defs });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    return { s: tweak(s0, (g) => { g.objects[find(g, 'Test Avenger', 'battlefield', 'p1')]!.attachedTo = bear; }), bear };
  };
  const toChoice = (s: GameState, bear: ObjectId): GameState => passUntil(declareAttackers(toDeclareAttackers(s), [[bear]]), (x) => x.pending?.kind === 'chooseObjects', 'the choice', 30);
  it('has no manual part', () => expect(full(AVENGER)).toBe(true));
  it('the Aura chosen from your hand enters attached to the creature that dealt the damage (not to the Aura itself or the Equipment)', () => {
    const { s: s0, bear } = start(['Test Boon']);
    let s = toChoice(s0, bear);
    const p = s.pending as { options: ObjectId[]; min: number; max: number };
    expect([p.min, p.max]).toEqual([0, 1]); // "you may"
    s = answer(s, { kind: 'chooseObjects', ids: [p.options[0]!] });
    const boon = bfNamed(s, 'Test Boon', 'p1')[0]!;
    expect(boon).toBeDefined();
    expect(s.objects[boon]!.attachedTo).toBe(bear);
    expect(handOf(s, 'p1')).toEqual([]);
  });
  it('the negative case: "you may" - choosing nothing leaves the Aura in your hand', () => {
    const { s: s0, bear } = start(['Test Boon']);
    let s = toChoice(s0, bear);
    s = answer(s, { kind: 'chooseObjects', ids: [] });
    expect(bfNamed(s, 'Test Boon')).toEqual([]);
    expect(handOf(s, 'p1')).toEqual(['Test Boon']);
  });
  it("the negative case (ruling 2021-07-23): an Aura that could not legally be attached to the creature (enchant land) is not put onto the battlefield and stays in your hand", () => {
    const { s: s0, bear } = start(['Test Mire', 'Test Boon']);
    let s = toChoice(s0, bear);
    const mire = (s.pending as { options: ObjectId[] }).options.find((id) => nameOf(s, id) === 'Test Mire');
    s = answer(s, { kind: 'chooseObjects', ids: mire === undefined ? [] : [mire] });
    expect(bfNamed(s, 'Test Mire')).toEqual([]);
    expect(handOf(s, 'p1')).toContain('Test Mire');
  });
  it('the negative case: a creature without the Equipment attached does not trigger it', () => {
    const s0 = scenario([], { p1: { hand: ['Test Boon'], battlefield: ['Test Avenger', 'Test Bear'] }, defs });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[bear]]);
    s = passUntil(s, (x) => x.turn.step === 'endCombat', 'the end of combat', 40);
    expect(bfNamed(s, 'Test Boon')).toEqual([]);
  });
});

describe('"~ deals 2 damage to target tapped creature for each card you\'ve drawn this turn." (CR 120.3, 608.2c)', () => {
  const SPARK = card('Test Spark', 'Instant', "Test Spark deals 2 damage to target tapped creature for each card you've drawn this turn.", '{0}');
  const STUDY = card('Test Study', 'Instant', 'Draw two cards.', '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['9', '9']);
  const defs = [SPARK, STUDY, BEAR];
  const start = (tapped = true) => scenario([], { p1: { hand: ['Test Spark', 'Test Study'], library: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: [{ name: 'Test Bear', tapped }] }, defs });
  it('has no manual part', () => expect(full(SPARK)).toBe(true));
  it('after drawing two cards this turn it deals 2 x 2 = 4 damage at once to the tapped creature', () => {
    let s = resolveAll(cast(start(), 'Test Study'));
    expect(handOf(s, 'p1').length).toBe(3);
    const bear = bfNamed(s, 'Test Bear')[0]!;
    s = resolveAll(cast(s, 'Test Spark', { targets: [[obj(bear)]] }));
    expect(damageOn(s, bear)).toBe(4);
  });
  it('the negative case: with no card drawn this turn it deals no damage', () => {
    let s = start();
    const bear = bfNamed(s, 'Test Bear')[0]!;
    s = resolveAll(cast(s, 'Test Spark', { targets: [[obj(bear)]] }));
    expect(damageOn(s, bear)).toBe(0);
  });
  it('the negative case: an untapped creature is not a legal target', () => {
    const s = start(false);
    const bear = bfNamed(s, 'Test Bear')[0]!;
    expect(() => cast(s, 'Test Spark', { targets: [[obj(bear)]] })).toThrow();
  });
});

describe('"Target player discards a card for each basic land type among lands you control." (CR 701.9a, 205.3i)', () => {
  const VOICE = card('Test Voice', 'Sorcery', 'Target player discards a card for each basic land type among lands you control.', '{0}');
  const DUNE = card('Test Dune', 'Land — Desert', '');
  const defs = [VOICE, DUNE];
  const start = (lands: string[]) => scenario(['Island', 'Swamp', 'Forest'], { p1: { hand: ['Test Voice'], battlefield: lands }, p2: { hand: ['Plains', 'Island', 'Swamp', 'Forest'] }, defs });
  const run = (lands: string[]): GameState => {
    const s0 = start(lands);
    return resolveAll(cast(s0, 'Test Voice', { targets: [[{ kind: 'player', id: 'p2' }]] }));
  };
  it('has no manual part', () => expect(full(VOICE)).toBe(true));
  it('two basic land types among your lands (Plains, Island and a second Plains count as two) make the target discard two cards', () => {
    const s = run(['Plains', 'Plains', 'Island']);
    expect(handOf(s, 'p2').length).toBe(2);
    expect(gyOf(s, 'p2').length).toBe(2);
  });
  it('the negative case: a land type that is not basic (Desert) and a land of a type you do not control do not count', () => {
    const s = run(['Test Dune', 'Plains']);
    expect(handOf(s, 'p2').length).toBe(3);
  });
  it('the negative case: no basic land type, no discard', () => {
    const s = run(['Test Dune']);
    expect(handOf(s, 'p2').length).toBe(4);
  });
});
