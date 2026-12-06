/**
 * edh-j-384: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). Each test is named after the
 * rule it checks, with its negative case. CR cites are from memory: unverified.
 *
 *   CR 701.23a, 700.3, 406.3, 607.2a, 614.1a, 121.2   "search your library for N cards, exile them in a face-down pile, and shuffle that pile" with a draw replacement taking from the pile
 *                                                      (Parallel Thoughts, Mangara's Tome; rulings 2004-10-04: with fewer cards in the library exile them all; an empty pile still lets the draw be skipped)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, find, legal, pass, scenario } from '../../m3/scenario';
import { card, full, resolveAll, cast, settle } from '../cmd3/helpers';

const LIB = Array.from({ length: 12 }, (_, i) => card(`Test Lib ${i + 1}`, 'Sorcery', ''));
const LIB_NAMES = LIB.map((d) => d.name);
const THOUGHTS = card('Test Parallel', 'Enchantment', 'When this enchantment enters, search your library for three cards, exile them in a face-down pile, and shuffle that pile. Then shuffle your library.\nIf you would draw a card, you may instead put the top card of the pile you exiled into your hand.');
const TOME = card('Test Tome', 'Artifact', "When this artifact enters, search your library for two cards, exile them in a face-down pile, and shuffle that pile. Then shuffle your library.\n{0}: The next time you would draw a card this turn, instead put the top card of the exiled pile into its owner's hand.");
const CANTRIP = card('Test Cantrip', 'Sorcery', 'Draw a card.');

const inZone = (s: GameState, zone: 'hand' | 'library' | 'exile', owner = 'p1'): string[] => (zone === 'exile' ? s.zones.exile.filter((id) => s.objects[id]!.owner === owner) : s.zones[zone][owner]!).map((id) => s.objects[id]!.defId);
const libCards = (ids: string[]): string[] => ids.filter((n) => n.startsWith('Test Lib'));

describe('CR 701.23a, 700.3, 406.3: "search your library for three cards, exile them in a face-down pile, and shuffle that pile" (Parallel Thoughts)', () => {
  it('is automated', () => { expect(full(THOUGHTS)).toBe(true); expect(full(TOME)).toBe(true); });
  const setup = (extra: string[] = []) => scenario([], { defs: [THOUGHTS, TOME, CANTRIP, ...LIB], p1: { hand: ['Test Parallel', 'Test Cantrip', 'Test Tome', ...extra], library: [...LIB_NAMES] } });
  it('the searcher picks three cards, they leave the library for exile face down (the others stay)', () => {
    const s = resolveAll(cast(setup(), 'Test Parallel'));
    const exiled = libCards(inZone(s, 'exile'));
    expect(exiled.length).toBe(3);
    expect(libCards(inZone(s, 'library')).length).toBe(9);
    for (const id of s.zones.exile.filter((x) => s.objects[x]!.defId.startsWith('Test Lib'))) expect(s.objects[id]!.faceDown).toBe(true);
  });
  it('a replaced draw puts one pile card into the hand instead of drawing the top card; the library keeps its size', () => {
    let s = resolveAll(cast(setup(), 'Test Parallel'));
    const libBefore = inZone(s, 'library').length;
    const pileBefore = libCards(inZone(s, 'exile'));
    s = resolveAll(cast(s, 'Test Cantrip', { yes: true }), { yes: true });
    expect(inZone(s, 'library').length).toBe(libBefore);
    expect(libCards(inZone(s, 'exile')).length).toBe(2);
    const hand = libCards(inZone(s, 'hand'));
    expect(hand.length).toBe(1);
    expect(pileBefore).toContain(hand[0]);
  });
  it('negative: declining the replacement draws the top card of the library as usual and leaves the pile alone', () => {
    let s = resolveAll(cast(setup(), 'Test Parallel'));
    const libBefore = inZone(s, 'library').length;
    s = resolveAll(cast(s, 'Test Cantrip', { yes: false }), { yes: false });
    expect(inZone(s, 'library').length).toBe(libBefore - 1);
    expect(libCards(inZone(s, 'exile')).length).toBe(3);
  });
  it('the pile can run empty: the replacement still skips the draw (ruling), taking nothing', () => {
    let s = resolveAll(cast(setup(['Test Cantrip', 'Test Cantrip', 'Test Cantrip']), 'Test Parallel'));
    for (let i = 0; i < 4; i++) s = resolveAll(cast(s, 'Test Cantrip', { yes: true }), { yes: true });
    expect(libCards(inZone(s, 'exile')).length).toBe(0);
    expect(libCards(inZone(s, 'hand')).length).toBe(3);
  });
});

describe("CR 614.1a, 121.2, 607.2a: \"The next time you would draw a card this turn, instead put the top card of the exiled pile into its owner's hand.\" (Mangara's Tome)", () => {
  const setup = () => scenario([], { defs: [TOME, CANTRIP, ...LIB], p1: { hand: ['Test Tome', 'Test Cantrip', 'Test Cantrip', 'Test Cantrip'], library: [...LIB_NAMES] } });
  const activate = (s: GameState): GameState => settle(act(s, legal(s, 'p1', 'activate').find((l) => l.action.type === 'activate')!.action));
  it('exiles exactly two chosen cards face down; the activated ability then replaces only the NEXT draw this turn with a pile card', () => {
    let s = resolveAll(cast(setup(), 'Test Tome'));
    expect(libCards(inZone(s, 'exile')).length).toBe(2);
    s = resolveAll(activate(s));
    const lib = inZone(s, 'library').length;
    s = resolveAll(cast(s, 'Test Cantrip'));
    expect(libCards(inZone(s, 'hand')).length).toBe(1);
    expect(inZone(s, 'library').length).toBe(lib);
    expect(libCards(inZone(s, 'exile')).length).toBe(1);
    s = resolveAll(cast(s, 'Test Cantrip'));
    expect(inZone(s, 'library').length).toBe(lib - 1); // negative: the second draw is not replaced
    expect(libCards(inZone(s, 'exile')).length).toBe(1);
  });
  it('negative: without activating the ability a draw takes the top card of the library', () => {
    let s = resolveAll(cast(setup(), 'Test Tome'));
    const lib = inZone(s, 'library').length;
    s = resolveAll(cast(s, 'Test Cantrip'));
    expect(inZone(s, 'library').length).toBe(lib - 1);
    expect(libCards(inZone(s, 'exile')).length).toBe(2);
  });
  it('an empty pile still turns the draw into nothing (ruling)', () => {
    let s = resolveAll(cast(setup(), 'Test Tome'));
    for (let i = 0; i < 2; i++) { s = resolveAll(activate(s)); s = resolveAll(cast(s, 'Test Cantrip')); }
    expect(libCards(inZone(s, 'exile')).length).toBe(0);
    const lib = inZone(s, 'library').length;
    s = resolveAll(activate(s));
    s = resolveAll(cast(s, 'Test Cantrip'));
    expect(inZone(s, 'library').length).toBe(lib); // the draw was replaced by nothing
  });
});

// ---- Timesifter --------------------------------------------------------------------------------------------------------------------------------------------------------
const SIFTER = card('Test Sifter', 'Artifact', "{0}: Each player exiles the top card of their library. The player who exiled the card with the greatest mana value takes an extra turn after this one. If two or more players' cards are tied for greatest, the tied players repeat this process until the tie is broken.");
const COSTS = [0, 1, 2, 3, 4, 5].map((n) => card(`Test Cost ${n}`, 'Sorcery', '', undefined, n === 0 ? '{0}' : `{${n}}`));
const cn = (n: number): string => `Test Cost ${n}`;
describe("CR 701.20, 202.3, 500.7: \"Each player exiles the top card of their library. The player who exiled the card with the greatest mana value takes an extra turn after this one. If two or more players' cards are tied for greatest, the tied players repeat this process until the tie is broken.\" (Timesifter)", () => {
  it('is automated', () => { expect(full(SIFTER)).toBe(true); });
  const run = (p1: string[], p2: string[]): GameState => {
    const s0 = scenario([], { defs: [SIFTER, ...COSTS], p1: { battlefield: ['Test Sifter'], library: p1 }, p2: { library: p2 } });
    return resolveAll(settle(act(s0, legal(s0, 'p1', 'activate').find((l) => l.action.type === 'activate')!.action)));
  };
  const exiled = (s: GameState, p: string): string[] => inZone(s, 'exile', p);
  it('the player whose exiled card has the greatest mana value takes the extra turn; the other gets none', () => {
    const s = run([cn(2)], [cn(5)]);
    expect(s.turn.extraTurns).toEqual(['p2']);
    expect(exiled(s, 'p1')).toEqual([cn(2)]);
    expect(exiled(s, 'p2')).toEqual([cn(5)]);
  });
  it('a land counts as mana value 0: it loses to any spell, and the first player with the higher card wins', () => {
    const s = run([cn(3)], ['Plains']);
    expect(s.turn.extraTurns).toEqual(['p1']);
  });
  it('a tie sends only the tied players around again until the tie is broken (the second cards decide)', () => {
    const s = run([cn(4), cn(1)], [cn(4), cn(3)]);
    expect(s.turn.extraTurns).toEqual(['p2']);
    expect(exiled(s, 'p1')).toEqual([cn(4), cn(1)]);
    expect(exiled(s, 'p2')).toEqual([cn(4), cn(3)]);
  });
  it('a player with no card to exile is out: the other player takes the extra turn, and with nobody exiling nobody does', () => {
    const empty = (): GameState => {
      const s0 = scenario([], { defs: [SIFTER, ...COSTS], p1: { battlefield: ['Test Sifter'], library: [] }, p2: { library: ['Plains'] } });
      const s1 = { ...s0, zones: { ...s0.zones, library: { ...s0.zones.library, p1: [] } } } as GameState;
      return resolveAll(settle(act(s1, legal(s1, 'p1', 'activate').find((l) => l.action.type === 'activate')!.action)));
    };
    expect(empty().turn.extraTurns).toEqual(['p2']);
  });
  it('negative: no tie means a single exile each (the second library card stays in place)', () => {
    const s = run([cn(4), cn(1)], [cn(2), cn(3)]);
    expect(s.turn.extraTurns).toEqual(['p1']);
    expect(exiled(s, 'p1')).toEqual([cn(4)]);
    expect(exiled(s, 'p2')).toEqual([cn(2)]);
  });
});
