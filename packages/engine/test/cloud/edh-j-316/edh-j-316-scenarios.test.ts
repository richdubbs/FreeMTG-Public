/**
 * edh-j-316 (Commander replacement worker): the round's readings played through applyAction with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * CR cites from memory, unverified.
 *
 *   CR 601.3, 609.4b, 107.4h, 122.1, 400.7   "You may cast spells from among cards in exile your opponents own with <kind> counters on them, and you may spend mana from snow sources as though it
 *                                              were mana of any color to cast those spells." (Draugr Necromancer)
 */
import { describe, expect, it } from 'vitest';
import { act, automated, card, castable, castFrom, cast, drain, exiled, find, obj, onBattlefield, pass, scenario, settle } from '../edh-next-73/support';
import type { GameState, ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';

const WARDEN = card('Test Frost Warden', 'Snow Creature — Zombie', 'You may cast spells from among cards in exile your opponents own with frost counters on them, and you may spend mana from snow sources as though it were mana of any color to cast those spells.', ['2', '2']);
const SPRITE = card('Test Blue Sprite', 'Creature — Faerie', '', ['1', '1'], '{U}{U}');
const GOLEM = card('Test Grey Golem', 'Artifact Creature — Golem', '', ['2', '2'], '{2}');
const WISP = card('Test Hybrid Wisp', 'Creature — Faerie', '', ['1', '1'], '{1}{U}');
const SNOW = card('Test Snow Hills', 'Snow Land', '{T}: Add {R}.');
const PLAIN = card('Test Plain Hills', 'Land', '{T}: Add {R}.');
const DEFS = [WARDEN, SPRITE, GOLEM, WISP, SNOW, PLAIN];

const board = (lands: string[], exile: { p1?: Parameters<typeof scenario>[1] extends infer _ ? unknown[] : never; p2?: unknown[] } = {}): GameState =>
  scenario([], { defs: DEFS, p1: { battlefield: ['Test Frost Warden', ...lands], ...(exile.p1 ? { exile: exile.p1 as never } : {}) }, p2: { ...(exile.p2 ? { exile: exile.p2 as never } : {}) } });
const FROZEN = { name: 'Test Blue Sprite', counters: { frost: 1 } };

describe('CR 601.3, 609.4b, 107.4h: "you may spend mana from snow sources as though it were mana of any color to cast those spells"', () => {
  it('is automated', () => { expect(automated(WARDEN)).toBe(true); });
  it('two snow lands (red mana) pay {U}{U} of an opponent\'s exiled card that has a frost counter', () => {
    let s = board(['Test Snow Hills', 'Test Snow Hills'], { p2: [FROZEN] });
    const sprite = exiled(s, 'Test Blue Sprite')[0]!;
    expect(castable(s)).toContain(sprite);
    s = castFrom(s, sprite);
    expect(onBattlefield(s, 'Test Blue Sprite')).toBeDefined();
  });
  it('negative: non-snow lands cannot pay colored mana of another color for it', () => {
    const s = board(['Test Plain Hills', 'Test Plain Hills'], { p2: [FROZEN] });
    expect(castable(s)).not.toContain(exiled(s, 'Test Blue Sprite')[0]!);
  });
  it('negative: one snow land and one plain land are not enough for {U}{U}', () => {
    const s = board(['Test Snow Hills', 'Test Plain Hills'], { p2: [FROZEN] });
    expect(castable(s)).not.toContain(exiled(s, 'Test Blue Sprite')[0]!);
  });
  it('a plain land pays the generic part while the snow land pays the colored part of {1}{U}', () => {
    let s = board(['Test Snow Hills', 'Test Plain Hills'], { p2: [{ name: 'Test Hybrid Wisp', counters: { frost: 1 } }] });
    const wisp = exiled(s, 'Test Hybrid Wisp')[0]!;
    expect(castable(s)).toContain(wisp);
    s = castFrom(s, wisp);
    expect(onBattlefield(s, 'Test Hybrid Wisp')).toBeDefined();
  });
  it('negative: an opponent\'s exiled card with no frost counter, or with another kind of counter, cannot be cast', () => {
    const s = board(['Test Snow Hills', 'Test Snow Hills'], { p2: [{ name: 'Test Blue Sprite' }, { name: 'Test Grey Golem', counters: { ice: 1 } }] });
    expect(castable(s)).not.toContain(exiled(s, 'Test Blue Sprite')[0]!);
    expect(castable(s)).not.toContain(exiled(s, 'Test Grey Golem')[0]!);
  });
  it('negative: a card the caster owns in exile with a frost counter is not covered ("your opponents own")', () => {
    const s = board(['Test Snow Hills', 'Test Snow Hills'], { p1: [FROZEN] });
    expect(castable(s)).not.toContain(exiled(s, 'Test Blue Sprite')[0]!);
  });
  it('negative: the opponent does not get the permission', () => {
    const s = board(['Test Snow Hills', 'Test Snow Hills'], { p2: [FROZEN] });
    expect(castable(s, 'p2')).not.toContain(exiled(s, 'Test Blue Sprite')[0]!);
  });
  it('the snow rider is only for spells cast this way: a spell from the hand is still paid with the colors it asks for', () => {
    const s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Frost Warden', 'Test Snow Hills', 'Test Snow Hills'], hand: ['Test Blue Sprite'] } });
    expect(castable(s)).not.toContain(s.zones.hand['p1']!.find((id) => s.objects[id]!.defId === 'Test Blue Sprite')!);
  });
});

describe('CR 701.12h, 612.5, 613.1c, 611.2b: "When this enchantment enters, choose two target creatures. For as long as this enchantment remains on the battlefield, exchange the text boxes of those creatures."', () => {
  const SWAP = card('Test Word Swap', 'Enchantment', 'When this enchantment enters, choose two target creatures. For as long as this enchantment remains on the battlefield, exchange the text boxes of those creatures.', undefined, '{0}');
  const SMASH = card('Test Smash', 'Instant', 'Destroy target enchantment.', undefined, '{0}');
  const HAWK = card('Test Hawk', 'Creature — Bird', 'Flying', ['3', '1']);
  const BOAR = card('Test Boar', 'Creature — Boar', 'Trample', ['4', '4']);
  const MULE = card('Test Mule', 'Creature — Horse', 'Vigilance', ['2', '2']);
  const SDEFS = [SWAP, SMASH, HAWK, BOAR, MULE];
  const kw = (s: GameState, id: ObjectId): string[] => getChars(s, id).keywords.map((k) => k.keyword);
  const setup = (): GameState => scenario([], { defs: SDEFS, p1: { hand: ['Test Word Swap', 'Test Smash'], battlefield: ['Test Hawk', 'Test Mule'] }, p2: { battlefield: ['Test Boar'] } });
  const swapped = (): GameState => {
    const s = setup();
    return cast(s, 'Test Word Swap', { targets: [[obj(find(s, 'Test Hawk', 'battlefield', 'p1')), obj(find(s, 'Test Boar', 'battlefield', 'p2'))]] });
  };
  it('is automated', () => { expect(automated(SWAP)).toBe(true); });
  it('the two chosen creatures trade rules text: the Hawk tramples and no longer flies, the Boar flies; power and toughness stay', () => {
    const s = swapped();
    const hawk = find(s, 'Test Hawk', 'battlefield', 'p1');
    const boar = find(s, 'Test Boar', 'battlefield', 'p2');
    expect(kw(s, hawk)).toContain('trample');
    expect(kw(s, hawk)).not.toContain('flying');
    expect(kw(s, boar)).toContain('flying');
    expect(kw(s, boar)).not.toContain('trample');
    expect([getChars(s, hawk).power, getChars(s, boar).power]).toEqual(['3', '4']);
  });
  it('negative: a creature that was not chosen keeps its text', () => {
    const s = swapped();
    expect(kw(s, find(s, 'Test Mule', 'battlefield', 'p1'))).toEqual(['vigilance']);
  });
  it('for as long as the enchantment remains on the battlefield: destroying it gives both creatures their own text back', () => {
    let s = swapped();
    s = cast(s, 'Test Smash', { targets: [[obj(find(s, 'Test Word Swap', 'battlefield', 'p1'))]] });
    expect(onBattlefield(s, 'Test Word Swap')).toBeUndefined();
    const hawk = find(s, 'Test Hawk', 'battlefield', 'p1');
    const boar = find(s, 'Test Boar', 'battlefield', 'p2');
    expect(kw(s, hawk)).toEqual(['flying']);
    expect(kw(s, boar)).toEqual(['trample']);
  });
});

describe('CR 611.2b, 608.2b: Exchange of Words leaving before its trigger resolves, or a target gone', () => {
  const SWAP = card('Test Word Swap', 'Enchantment', 'When this enchantment enters, choose two target creatures. For as long as this enchantment remains on the battlefield, exchange the text boxes of those creatures.', undefined, '{0}');
  const SMASH = card('Test Smash', 'Instant', 'Destroy target enchantment.', undefined, '{0}');
  const HAWK = card('Test Hawk', 'Creature — Bird', 'Flying', ['3', '1']);
  const BOAR = card('Test Boar', 'Creature — Boar', 'Trample', ['4', '4']);
  const kw = (s: GameState, id: ObjectId): string[] => getChars(s, id).keywords.map((k) => k.keyword);
  it('negative: destroyed in response to its own trigger, nothing is ever exchanged', () => {
    let s = scenario([], { defs: [SWAP, SMASH, HAWK, BOAR], p1: { hand: ['Test Word Swap', 'Test Smash'], battlefield: ['Test Hawk'] }, p2: { battlefield: ['Test Boar'] } });
    const hawk = find(s, 'Test Hawk', 'battlefield', 'p1');
    const boar = find(s, 'Test Boar', 'battlefield', 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Word Swap', 'hand', 'p1') });
    s = settle(pass(pass(s)), { targets: [[obj(hawk), obj(boar)]] }); // the enchantment resolves, its trigger is put on the stack with the two targets
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Smash', 'hand', 'p1') }), { targets: [[obj(find(s, 'Test Word Swap', 'battlefield', 'p1'))]] });
    s = drain(s);
    expect(onBattlefield(s, 'Test Word Swap')).toBeUndefined();
    expect(kw(s, hawk)).toEqual(['flying']);
    expect(kw(s, boar)).toEqual(['trample']);
  });
});
