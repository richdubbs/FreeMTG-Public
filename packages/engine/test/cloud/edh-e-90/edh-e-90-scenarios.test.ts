/**
 * Commander group E, round edh-e-90: played scenarios with synthetic cards (invented names, design 6.10). Alice (p1) is the active player of turn 1.
 *
 *   CR 701.23a, 201.2, 110.2   "Choose target permanent an opponent controls. Search that player's library for a card with the same name and put it onto the battlefield under your control."
 *   CR 122.1, 608.2c           "Remove all charge counters from ... Create that many tokens."
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type PlayerId } from '../../../src/index';
import { answer, card, cast, drive, full, passBoth, scenario } from '../r3-cost/support';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const bf = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => nameOf(s, id));
const lib = (s: GameState, p: PlayerId): string[] => s.zones.library[p]!.map((id) => nameOf(s, id)).filter((n) => n.startsWith('Test '));

describe('"Choose target permanent an opponent controls. Search that player\'s library for a card with the same name and put it onto the battlefield under your control." (CR 701.23a, 201.2)', () => {
  const SPELL = card('Test Duplicator', 'Sorcery', "Choose target permanent an opponent controls. Search that player's library for a card with the same name and put it onto the battlefield under your control. Then that player shuffles.", '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{0}', ['3', '3']);
  const defs = [SPELL, BEAR, OGRE];
  const start = (p2lib: string[]) => scenario([], { p1: { hand: ['Test Duplicator'] }, p2: { battlefield: ['Test Bear'], library: p2lib }, defs });
  const target = (s: GameState) => ({ kind: 'object' as const, id: s.zones.battlefield.find((id) => nameOf(s, id) === 'Test Bear')! });
  it('has no manual part', () => expect(full(SPELL)).toBe(true));
  it('takes the card with the same name from the targeted permanent\'s controller\'s library, under your control; other names stay', () => {
    const s0 = start(['Test Ogre', 'Test Bear']);
    let s = cast(s0, 'Test Duplicator', { targets: [[target(s0)]] });
    s = passBoth(s);
    const pend = s.pending as unknown as { kind: string; options: string[] };
    expect(pend.kind).toBe('chooseObjects');
    expect(pend.options.map((id) => nameOf(s, id))).toEqual(['Test Bear']); // only the card with the same name is offered
    s = drive(answer(s, { kind: 'chooseObjects', ids: pend.options }));
    expect(bf(s, 'p1')).toEqual(['Test Bear']);
    expect(bf(s, 'p2')).toEqual(['Test Bear']);
    expect(lib(s, 'p2')).toEqual(['Test Ogre']);
  });
  it('the negative case: with no card of that name in the library nothing enters', () => {
    const s0 = start(['Test Ogre']);
    let s = cast(s0, 'Test Duplicator', { targets: [[target(s0)]] });
    s = drive(passBoth(s));
    expect(bf(s, 'p1')).toEqual([]);
    expect(lib(s, 'p2')).toEqual(['Test Ogre']);
  });
});

describe('"Remove all charge counters from target artifact you control. Create that many 1/1 Soldier creature tokens." (CR 122.1, 608.2c, 111.1)', () => {
  const SPELL = card('Test Discharger', 'Sorcery', 'Remove all charge counters from target artifact you control. Create that many 1/1 white Soldier creature tokens.', '{0}');
  const BATTERY = card('Test Battery', 'Artifact', '');
  const defs = [SPELL, BATTERY];
  const start = (charge: number) => scenario([], { p1: { hand: ['Test Discharger'], battlefield: [{ name: 'Test Battery', counters: charge > 0 ? { charge } : {} }] }, p2: {}, defs });
  const tokens = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.objects[id]!.kind === 'token').length;
  it('has no manual part', () => expect(full(SPELL)).toBe(true));
  it('creates one token for each counter removed, and the artifact keeps none', () => {
    const s0 = start(3);
    const battery = s0.zones.battlefield.find((id) => nameOf(s0, id) === 'Test Battery')!;
    const s = drive(passBoth(cast(s0, 'Test Discharger', { targets: [[{ kind: 'object', id: battery }]] })));
    expect(tokens(s)).toBe(3);
    expect(s.objects[battery]!.counters['charge'] ?? 0).toBe(0);
  });
  it('the negative case: an artifact with no charge counters gives no token', () => {
    const s0 = start(0);
    const battery = s0.zones.battlefield.find((id) => nameOf(s0, id) === 'Test Battery')!;
    const s = drive(passBoth(cast(s0, 'Test Discharger', { targets: [[{ kind: 'object', id: battery }]] })));
    expect(tokens(s)).toBe(0);
  });
});
