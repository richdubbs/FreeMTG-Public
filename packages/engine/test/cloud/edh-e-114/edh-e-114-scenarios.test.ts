/**
 * Commander group E, round edh-e-114 (reveal-until puts): the round's reading played through the engine with synthetic cards (invented names, design 6.10), compiled by the
 * game's default compiler. Alice (p1) is the active player of turn 1. Each test is named after the rule it checks, with its negative case. CR cites from memory (the rules text
 * was not re-read in this round; listed as unverified in the record).
 *
 *   CR 701.20a-b, 303.4f, 301.5c, 401.4   "Reveal cards from the top of your library until you reveal an Equipment card. Put that card onto the battlefield attached to target creature
 *                                          you control, then put the rest on the bottom of your library in a random order."
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type PlayerId } from '../../../src/index';
import { card, cast, full, obj, resolveAll, scenario } from '../r3-cost/support';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const names = (s: GameState, zone: 'hand' | 'graveyard' | 'library', p: PlayerId): string[] => s.zones[zone][p]!.map((id) => nameOf(s, id));
/** The library's own test cards (the scenario fills the rest of each library with basic lands). */
const lib = (s: GameState, p: PlayerId): string[] => names(s, 'library', p).filter((n) => n.startsWith('Test '));
const bf = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => nameOf(s, id));
const byName = (s: GameState, n: string): string => s.zones.battlefield.find((id) => nameOf(s, id) === n)!;

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const WOLF = card('Test Wolf', 'Creature — Wolf', '', '{0}', ['2', '2']);
const BLADE = card('Test Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+0.\nEquip {1}');
const SPEAR = card('Test Spear', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {2}');
const IDOL = card('Test Idol', 'Artifact', '');
const SEEK = card('Test Seeking', 'Sorcery', 'Reveal cards from the top of your library until you reveal an Equipment card. Put that card onto the battlefield attached to target creature you control, then put the rest on the bottom of your library in a random order.');
const defs = [SEEK, BEAR, WOLF, BLADE, SPEAR, IDOL];

describe('"Reveal cards from the top of your library until you reveal an Equipment card. Put that card onto the battlefield attached to target creature you control, then put the rest on the bottom of your library in a random order."', () => {
  const start = (library: string[]) => scenario([], { p1: { hand: ['Test Seeking'], battlefield: ['Test Bear', 'Test Wolf'], library }, p2: { battlefield: ['Test Wolf'] }, defs });
  it('has no manual part', () => expect(full(SEEK)).toBe(true));
  it('the first Equipment card of your library enters under your control attached to the target; the cards revealed before it and the Equipment cards after it stay in the library (the rest go to the bottom)', () => {
    const s0 = start(['Test Idol', 'Test Blade', 'Test Spear', 'Test Wolf']);
    const bear = byName(s0, 'Test Bear');
    let s = cast(s0, 'Test Seeking', { targets: [[obj(bear)]] });
    s = resolveAll(s);
    const blade = byName(s, 'Test Blade');
    expect(bf(s, 'p1').sort()).toEqual(['Test Bear', 'Test Blade', 'Test Wolf']);
    expect(s.objects[blade]!.attachedTo).toBe(bear);
    expect(s.objects[blade]!.controller).toBe('p1');
    // the rest: the Idol (revealed before the hit) goes to the bottom with the cards not revealed staying above it; the second Equipment was never revealed
    expect(lib(s, 'p1').sort()).toEqual(['Test Idol', 'Test Spear', 'Test Wolf']);
    expect(names(s, 'library', 'p1')[0]).not.toBe('Test Idol');
    expect(names(s, 'library', 'p1').slice(-1)[0]).toBe('Test Idol');
  });
  it('the negative case: with no Equipment card in the library every card is revealed, nothing enters, and all the revealed cards are put back (on the bottom)', () => {
    const s0 = start(['Test Idol', 'Test Wolf']);
    const before = names(s0, 'library', 'p1').length;
    let s = cast(s0, 'Test Seeking', { targets: [[obj(byName(s0, 'Test Bear'))]] });
    s = resolveAll(s);
    expect(bf(s, 'p1').sort()).toEqual(['Test Bear', 'Test Wolf']);
    expect(names(s, 'library', 'p1').length).toBe(before);
    expect(lib(s, 'p1').sort()).toEqual(['Test Idol', 'Test Wolf']);
  });
  it("CR 608.2b/303.4f (Scryfall ruling 2023-11-03): the negative case: if the target is gone when the spell resolves, the spell does nothing (no card is revealed)", () => {
    const ZAP = card('Test Zap', 'Instant', 'Destroy target creature.');
    const s0 = scenario([], { p1: { hand: ['Test Seeking', 'Test Zap'], battlefield: ['Test Bear'], library: ['Test Idol', 'Test Blade'] }, p2: {}, defs: [...defs, ZAP] });
    const bear = byName(s0, 'Test Bear');
    let s = cast(s0, 'Test Seeking', { targets: [[obj(bear)]] });
    s = cast(s, 'Test Zap', { targets: [[obj(bear)]] });
    s = resolveAll(s);
    expect(bf(s, 'p1')).toEqual([]);
    expect(lib(s, 'p1')).toEqual(['Test Idol', 'Test Blade']); // order kept: nothing was revealed
  });
  it("CR 303.4f/301.5e (Scryfall ruling 2023-11-03): the negative case: if the target creature left the battlefield before the Equipment would enter, the Equipment enters unattached instead", () => {
    // the spell's own target is checked first (it fizzles when gone), so the creature leaves AFTER the target check: a creature with protection from artifacts cannot be attached to
    const WARD = card('Test Ward', 'Creature — Spirit', 'Protection from artifacts', '{0}', ['2', '2']);
    const s0 = scenario([], { p1: { hand: ['Test Seeking'], battlefield: ['Test Ward'], library: ['Test Idol', 'Test Blade'] }, p2: {}, defs: [...defs, WARD] });
    const ward = byName(s0, 'Test Ward');
    let s = cast(s0, 'Test Seeking', { targets: [[obj(ward)]] });
    s = resolveAll(s);
    const blade = byName(s, 'Test Blade');
    expect(blade).toBeDefined();
    expect(s.objects[blade]!.attachedTo ?? null).toBeNull(); // it entered, unattached (a creature with protection from artifacts can't be equipped)
  });
});
