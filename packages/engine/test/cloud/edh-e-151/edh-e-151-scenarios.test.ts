/**
 * Commander group E, round edh-e-151: the round's mechanisms played through the engine with synthetic cards (invented names, design 6.10), compiled by
 * the game's default compiler. Alice (p1) is the active player of turn 3 (advanceTo). Each test is named after the rule it checks, with its negative case.
 * CR cites from memory: listed as unverified in the round's record.
 *
 *   CR 205.1b, 608.2h, 611.2a, 613.1d, 613.4b  "0: Until end of turn, ~ becomes a Human Soldier creature with power and toughness each equal to the number of loyalty counters on ~ and gains indestructible. ~ is still a planeswalker."
 *   CR 201.2, 205.4, 613.1d  "It becomes a legendary 0/0 Elemental creature with haste named X. It's still a land." (a land with +1/+1 counters)
 *   CR 608.2h, 611.2d, 613.4b  "It becomes a Treefolk creature with haste and base power and toughness equal to this creature's power and toughness. It's still a land."
 *   CR 205.1b, 608.2c  "If it isn't a creature, it becomes a 0/0 creature in addition to its other types."
 *   CR 205.1a, 611.2a, 613.1d  "Target creature becomes an enchantment and loses all abilities until a player casts a creature spell."
 *   CR 205.1b, 608.2c, 613.1d  "you may have this Equipment become a 2/1 Construct artifact creature with flying. If you do, it isn't an Equipment."
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId } from '../../../src/index';
import { act, activations, advanceTo, card, cast, drive, find, full, obj, passBoth, resolveAll, scenario } from '../r3-cost/support';

const ptOf = (s: GameState, id: ObjectId): string => `${getChars(s, id).power}/${getChars(s, id).toughness}`;
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);

describe('Gideon, Champion of Justice: "0: Until end of turn, ~ becomes a Human Soldier creature with power and toughness each equal to the number of loyalty counters on ~ and gains indestructible. ~ is still a planeswalker." (CR 205.1b, 608.2h, 611.2a, 613.4b)', () => {
  const TEXT = '0: Until end of turn, ~ becomes a Human Soldier creature with power and toughness each equal to the number of loyalty counters on ~ and gains indestructible. ~ is still a planeswalker. Prevent all damage that would be dealt to ~ this turn.';
  const WALKER = card('Test Walker', 'Legendary Planeswalker — Gideon', `+1: Draw a card.\n${TEXT}`);
  const start = () => scenario(['Plains'], { p1: { battlefield: [{ name: 'Test Walker', counters: { loyalty: 5 } } as never] }, p2: {}, defs: [WALKER] });
  const go = () => {
    let s = advanceTo(start(), 3, 'main1');
    const g = find(s, 'Test Walker', 'battlefield', 'p1');
    s = resolveAll(drive(act(s, { type: 'activate', player: 'p1', source: g, ability: 'p:0:1' } as never), {}));
    return { s, g };
  };
  it('is automated', () => expect(full(WALKER)).toBe(true));
  it('it is a creature with power and toughness equal to its loyalty (5/5), still a planeswalker, indestructible, Human Soldier', () => {
    const { s, g } = go();
    const c = getChars(s, g);
    expect(ptOf(s, g)).toBe('5/5');
    expect(c.types).toEqual(expect.arrayContaining(['Creature', 'Planeswalker']));
    expect(c.subtypes).toEqual(expect.arrayContaining(['Human', 'Soldier', 'Gideon']));
    expect(JSON.stringify(c.keywords ?? c.abilities ?? c)).toContain('indestructible');
  });
  it('the number is fixed when the ability resolves: more loyalty counters later do not change the size (ruling 2013-01-24, CR 608.2h)', () => {
    const { s, g } = go();
    const more = { ...s, objects: { ...s.objects, [g]: { ...s.objects[g]!, counters: { ...s.objects[g]!.counters, loyalty: 8 } } } } as GameState;
    expect(ptOf(more, g)).toBe('5/5');
  });
  it('negative: at the next turn it is a plain planeswalker again', () => {
    const { s, g } = go();
    const next = advanceTo(s, 4, 'main1');
    expect(getChars(next, g).types).not.toContain('Creature');
    expect(getChars(next, g).types).toContain('Planeswalker');
  });
});

describe('Awakening of Vitu-Ghazi: "Put nine +1/+1 counters on target land you control. It becomes a legendary 0/0 Elemental creature with haste named Sprout. It\'s still a land." (CR 201.2, 205.4, 613.1d)', () => {
  const AWAKE = card('Test Awakening', 'Instant', "Put nine +1/+1 counters on target land you control. It becomes a legendary 0/0 Elemental creature with haste named Sprout. It's still a land.");
  const start = () => advanceTo(scenario(['Plains', 'Island', 'Forest'], { p1: { hand: ['Test Awakening'], battlefield: ['Plains'] }, p2: { battlefield: ['Forest'] }, defs: [AWAKE] }), 3, 'main1');
  it('is automated', () => expect(full(AWAKE)).toBe(true));
  it('the land is a 9/9 legendary Elemental creature named Sprout with haste, and it is still a land, for good (also next turn)', () => {
    let s = start();
    const land = find(s, 'Plains', 'battlefield', 'p1');
    s = resolveAll(cast(s, 'Test Awakening', { targets: [[obj(land)]] }));
    const check = (st: GameState): void => {
      const c = getChars(st, land);
      expect(ptOf(st, land)).toBe('9/9');
      expect(c.types).toEqual(expect.arrayContaining(['Creature', 'Land']));
      expect(c.subtypes).toEqual(expect.arrayContaining(['Elemental']));
      expect(c.supertypes).toContain('Legendary');
      expect(c.names).toEqual(['Sprout']); // the layer-4 name replaces the object's names (statics/mods.ts#layer4, CR 201.2)
      expect(JSON.stringify(c.keywords ?? c.abilities ?? c)).toContain('haste');
    };
    check(s);
    check(advanceTo(s, 4, 'main1'));
  });
  it('negative: an opponent\'s land is not a legal target, and the other land of yours stays an ordinary land', () => {
    const s0 = advanceTo(scenario(['Plains', 'Island', 'Forest'], { p1: { hand: ['Test Awakening'], battlefield: ['Plains', 'Island'] }, p2: { battlefield: ['Forest'] }, defs: [AWAKE] }), 3, 'main1');
    const plains = find(s0, 'Plains', 'battlefield', 'p1');
    const island = find(s0, 'Island', 'battlefield', 'p1');
    const s = resolveAll(cast(s0, 'Test Awakening', { targets: [[obj(plains)]] }));
    expect(getChars(s, island).types).not.toContain('Creature');
    expect(getChars(s, plains).types).toContain('Creature');
  });
});

describe('Woodcaller Automaton: "When this creature enters, if you cast it, untap target land you control. It becomes a Treefolk creature with haste and base power and toughness equal to this creature\'s power and toughness. It\'s still a land." (CR 608.2h, 611.2d, 613.4b)', () => {
  const AUTO = card('Test Automaton', 'Artifact Creature — Construct', "When this creature enters, if you cast it, untap target land you control. It becomes a Treefolk creature with haste and base power and toughness equal to this creature's power and toughness. It's still a land.", '{0}', ['3', '3']);
  const PUMP = card('Test Pump', 'Instant', 'Put a +1/+1 counter on target creature.');
  const defs = [AUTO, PUMP];
  it('is automated', () => expect(full(AUTO)).toBe(true));
  it('cast: the land becomes a 3/3 Treefolk creature land with haste; a counter put on the Automaton later does not change it (the numbers are fixed, CR 611.2d)', () => {
    let s = advanceTo(scenario(['Forest'], { p1: { hand: ['Test Automaton', 'Test Pump'], battlefield: ['Forest'] }, p2: {}, defs }), 3, 'main1');
    const land = find(s, 'Forest', 'battlefield', 'p1');
    s = resolveAll(cast(s, 'Test Automaton', { targets: [[obj(land)]] }), { targets: [[obj(land)]] });
    expect(ptOf(s, land)).toBe('3/3');
    expect(getChars(s, land).types).toEqual(expect.arrayContaining(['Creature', 'Land']));
    expect(getChars(s, land).subtypes).toContain('Treefolk');
    const auto = find(s, 'Test Automaton', 'battlefield', 'p1');
    s = resolveAll(cast(s, 'Test Pump', { targets: [[obj(auto)]] }));
    expect(ptOf(s, auto)).toBe('4/4');
    expect(ptOf(s, land)).toBe('3/3');
  });
  it('last known information: the Automaton destroyed in response to its trigger, the land still takes the 3/3 it had (ruling 2022-10-14, CR 608.2h)', () => {
    const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
    let s = advanceTo(scenario(['Forest'], { p1: { hand: ['Test Automaton', 'Test Smite'], battlefield: ['Forest'] }, p2: {}, defs: [...defs, SMITE] }), 3, 'main1');
    const land = find(s, 'Forest', 'battlefield', 'p1');
    s = cast(s, 'Test Automaton');
    s = drive(passBoth(s), { targets: [[obj(land)]] }); // the spell resolves, its trigger waits on the stack with the land as its target
    const auto = find(s, 'Test Automaton', 'battlefield', 'p1');
    s = resolveAll(cast(s, 'Test Smite', { targets: [[obj(auto)]] }), { targets: [[obj(land)]] });
    expect(s.zones.battlefield.includes(auto)).toBe(false);
    expect(ptOf(s, land)).toBe('3/3');
  });
  it('negative: not cast (it was put onto the battlefield some other way) the trigger does not happen: the land is no creature', () => {
    const s = advanceTo(scenario(['Forest'], { p1: { battlefield: ['Test Automaton', 'Forest'] }, p2: {}, defs }), 3, 'main1');
    expect(getChars(s, find(s, 'Forest', 'battlefield', 'p1')).types).not.toContain('Creature');
  });
});

describe('Tawnos\'s Tinkering: "Put two +1/+1 counters on target artifact, creature, or land you control. Untap that permanent. If it isn\'t a creature, it becomes a 0/0 creature in addition to its other types." (CR 205.1b, 608.2c)', () => {
  const TINK = card('Test Tinkering', 'Instant', "Put two +1/+1 counters on target artifact, creature, or land you control. Untap that permanent. If it isn't a creature, it becomes a 0/0 creature in addition to its other types.");
  const defs = [TINK, BEAR];
  it('is automated', () => expect(full(TINK)).toBe(true));
  it('a land becomes a 2/2 creature (0/0 with two counters), still a land', () => {
    let s = advanceTo(scenario(['Plains'], { p1: { hand: ['Test Tinkering'], battlefield: ['Plains'] }, p2: {}, defs }), 3, 'main1');
    const land = find(s, 'Plains', 'battlefield', 'p1');
    s = resolveAll(cast(s, 'Test Tinkering', { targets: [[obj(land)]] }));
    expect(ptOf(s, land)).toBe('2/2');
    expect(getChars(s, land).types).toEqual(expect.arrayContaining(['Creature', 'Land']));
  });
  it('negative: a creature just gets the counters (4/4), it does not become a 0/0 creature again', () => {
    let s = advanceTo(scenario([], { p1: { hand: ['Test Tinkering'], battlefield: ['Test Bear'] }, p2: {}, defs }), 3, 'main1');
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    s = resolveAll(cast(s, 'Test Tinkering', { targets: [[obj(bear)]] }));
    expect(ptOf(s, bear)).toBe('4/4');
    expect(getChars(s, bear).subtypes).toContain('Bear');
  });
});

describe('Soul Sculptor: "{1}{W}, {T}: Target creature becomes an enchantment and loses all abilities until a player casts a creature spell." (CR 205.1a, 611.2a, 613.1d, 613.1f)', () => {
  const SCULPT = card('Test Sculptor', 'Creature — Human', '{T}: Target creature becomes an enchantment and loses all abilities until a player casts a creature spell.', '{0}', ['1', '1']);
  const FLYER = card('Test Flyer', 'Creature — Bird', 'Flying', '{0}', ['2', '2']);
  const SPELL = card('Test Spell', 'Instant', 'Draw a card.');
  const defs = [SCULPT, FLYER, SPELL, BEAR];
  const go = () => {
    let s = advanceTo(scenario([], { p1: { hand: ['Test Bear', 'Test Spell'], battlefield: ['Test Sculptor'] }, p2: { battlefield: ['Test Flyer'] }, defs }), 3, 'main1');
    const flyer = find(s, 'Test Flyer', 'battlefield', 'p2');
    const sculpt = find(s, 'Test Sculptor', 'battlefield', 'p1');
    s = resolveAll(drive(act(s, activations(s, 'Test Sculptor')[0]!.action), { targets: [[obj(flyer)]] }));
    return { s, flyer };
  };
  it('is automated', () => expect(full(SCULPT)).toBe(true));
  it('the creature is just an enchantment with no abilities (no Creature type, no flying)', () => {
    const { s, flyer } = go();
    expect(getChars(s, flyer).types).toEqual(['Enchantment']);
    expect(JSON.stringify(getChars(s, flyer).keywords ?? [])).not.toContain('flying');
  });
  it('negative: a noncreature spell does not end it; a creature spell does (it is a creature with its abilities again)', () => {
    const { s, flyer } = go();
    const afterInstant = resolveAll(cast(s, 'Test Spell'));
    expect(getChars(afterInstant, flyer).types).toEqual(['Enchantment']);
    const afterCreature = resolveAll(cast(s, 'Test Bear'));
    expect(getChars(afterCreature, flyer).types).toContain('Creature');
  });
});

describe('Dancing Sword: "When equipped creature dies, you may have this Equipment become a 2/1 Construct artifact creature with flying. If you do, it isn\'t an Equipment." (CR 205.1b, 205.3, 608.2c, 613.1d)', () => {
  const BLADE = card('Test Blade', 'Artifact — Equipment', "Equipped creature gets +2/+1.\nWhen equipped creature dies, you may have this Equipment become a 2/1 Construct artifact creature with flying and ward {1}. If you do, it isn't an Equipment.\nEquip {0}");
  const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
  const defs = [BLADE, SMITE, BEAR];
  const go = (yes: boolean) => {
    let s = advanceTo(scenario([], { p1: { hand: ['Test Smite'], battlefield: ['Test Blade', 'Test Bear'] }, p2: {}, defs }), 3, 'main1');
    const blade = find(s, 'Test Blade', 'battlefield', 'p1');
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    s = resolveAll(drive(act(s, activations(s, 'Test Blade')[0]!.action), { targets: [[obj(bear)]] }));
    expect(s.objects[blade]!.attachedTo).toBe(bear);
    s = resolveAll(cast(s, 'Test Smite', { targets: [[obj(bear)]] }), { yes: [yes] });
    return { s, blade };
  };
  it('is automated', () => expect(full(BLADE)).toBe(true));
  it('chosen: it is a 2/1 Construct artifact creature that is no longer an Equipment', () => {
    const { s, blade } = go(true);
    const c = getChars(s, blade);
    expect(c.types).toEqual(expect.arrayContaining(['Artifact', 'Creature']));
    expect(c.subtypes).toContain('Construct');
    expect(c.subtypes).not.toContain('Equipment');
    expect(ptOf(s, blade)).toBe('2/1');
  });
  it('negative: not chosen, it stays an Equipment and is no creature', () => {
    const { s, blade } = go(false);
    const c = getChars(s, blade);
    expect(c.types).not.toContain('Creature');
    expect(c.subtypes).toContain('Equipment');
  });
});
