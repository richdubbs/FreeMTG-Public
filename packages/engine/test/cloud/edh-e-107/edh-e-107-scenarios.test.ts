/**
 * Commander group E, round edh-e-107: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default
 * compiler. Alice (p1) is the active player of turn 1. Each test is named after the rule it checks, with its negative case. CR cites from memory (checked against the rules text
 * where the record says so).
 *
 *   CR 701.20a, 400.3, 109.4, 110.2a      "Each player reveals a number of cards from the top of their library equal to the number of nonland permanents they control, puts all permanent cards they revealed this way onto
 *                                          the battlefield, and puts the rest into their graveyard."
 *   CR 102.3, 120.2a, 510.2, 121.1, 119.3  "At the beginning of your second main phase, you draw X cards and lose X life, where X is the number of your opponents who were dealt combat damage by ~ or a Dragon this turn."
 *   CR 701.20a-b, 400.3, 110.2a, 608.2c   "Target opponent reveals cards from the top of their library until they reveal a creature card. That player puts all noncreature cards revealed
 *                                          this way into their graveyard, then you put the creature card onto the battlefield under your control."
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type PlayerId } from '../../../src/index';
import { card, cast, full, obj, resolveAll, scenario } from '../r3-cost/support';
import { answer, find, pass } from '../../m3/scenario';
import { life } from '../../m3/scenario';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const names = (s: GameState, zone: 'hand' | 'graveyard' | 'library', p: PlayerId): string[] => s.zones[zone][p]!.map((id) => nameOf(s, id));
const lib = (s: GameState, p: PlayerId): string[] => names(s, 'library', p).filter((n) => n.startsWith('Test '));
const bf = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => nameOf(s, id));

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const RELIC = card('Test Relic', 'Artifact', '');
const SHRUB = card('Test Shrub', 'Enchantment', '');

describe('"Target opponent reveals cards from the top of their library until they reveal a creature card. That player puts all noncreature cards revealed this way into their graveyard, then you put the creature card onto the battlefield under your control." (CR 701.20a-b, 400.3, 110.2a)', () => {
  const SPELL = card('Test Plundering', 'Sorcery', 'Target opponent reveals cards from the top of their library until they reveal a creature card. That player puts all noncreature cards revealed this way into their graveyard, then you put the creature card onto the battlefield under your control.');
  const defs = [SPELL, BEAR, RELIC, SHRUB];
  const start = (library: string[]) => scenario([], { p1: { hand: ['Test Plundering'] }, p2: { library }, defs });
  const onOpp = (s: GameState) => [[{ kind: 'player' as const, id: 'p2' as const }]];
  it('has no manual part', () => expect(full(SPELL)).toBe(true));
  it("the noncreature cards above the first creature go to their owner's graveyard and the creature enters under the caster's control; the cards below stay in the library", () => {
    const s0 = start(['Test Relic', 'Test Shrub', 'Test Bear', 'Test Relic']);
    let s = cast(s0, 'Test Plundering', { targets: onOpp(s0) });
    s = resolveAll(s);
    expect(names(s, 'graveyard', 'p2').sort()).toEqual(['Test Relic', 'Test Shrub']);
    expect(bf(s, 'p1')).toEqual(['Test Bear']);
    expect(bf(s, 'p2')).toEqual([]);
    expect(lib(s, 'p2')).toEqual(['Test Relic']);
  });
  it('the negative case: with no creature card the whole library goes to the graveyard and nothing enters (ruling 2009-02-01)', () => {
    const s0 = start(['Test Relic', 'Test Shrub']);
    let s = cast(s0, 'Test Plundering', { targets: onOpp(s0) });
    s = resolveAll(s);
    expect(names(s, 'graveyard', 'p2').filter((n) => n.startsWith('Test ')).sort()).toEqual(['Test Relic', 'Test Shrub']);
    expect(bf(s, 'p1')).toEqual([]);
    expect(lib(s, 'p2')).toEqual([]);
  });
  it('the negative case: a creature on top stops the reveal at once, so no card goes to the graveyard', () => {
    const s0 = start(['Test Bear', 'Test Relic']);
    let s = cast(s0, 'Test Plundering', { targets: onOpp(s0) });
    s = resolveAll(s);
    expect(names(s, 'graveyard', 'p2')).toEqual([]);
    expect(bf(s, 'p1')).toEqual(['Test Bear']);
    expect(lib(s, 'p2')).toEqual(['Test Relic']);
  });
  it("the caster's own library is untouched", () => {
    const s0 = start(['Test Bear']);
    let s = cast(s0, 'Test Plundering', { targets: onOpp(s0) });
    s = resolveAll(s);
    expect(names(s, 'graveyard', 'p1')).toEqual(['Test Plundering']);
  });
});

describe('"Each player reveals a number of cards ... equal to the number of nonland permanents they control, puts all permanent cards they revealed this way onto the battlefield, and puts the rest into their graveyard." (CR 701.20a, 400.3, 109.4, 110.2a)', () => {
  const BOLT = card('Test Bolt', 'Instant', '');
  const SPELL = card('Test Upheaval', 'Sorcery', 'Each player reveals a number of cards from the top of their library equal to the number of nonland permanents they control, puts all permanent cards they revealed this way onto the battlefield, and puts the rest into their graveyard.');
  const defs = [SPELL, BEAR, RELIC, SHRUB, BOLT];
  it('has no manual part', () => expect(full(SPELL)).toBe(true));
  it("each player reveals as many cards as nonland permanents THEY control; permanent cards enter under their owner's control, the rest go to the graveyard, unrevealed cards stay", () => {
    const s0 = scenario([], { p1: { hand: ['Test Upheaval'], battlefield: ['Test Relic', 'Test Shrub'], library: ['Test Bolt', 'Test Bear', 'Test Relic'] }, p2: { battlefield: ['Test Relic'], library: ['Test Shrub', 'Test Bolt'] }, defs });
    let s = cast(s0, 'Test Upheaval');
    s = resolveAll(s);
    expect(names(s, 'graveyard', 'p1').filter((n) => n === 'Test Bolt')).toEqual(['Test Bolt']);
    expect(bf(s, 'p1').sort()).toEqual(['Test Bear', 'Test Relic', 'Test Shrub']);
    expect(lib(s, 'p1')).toEqual(['Test Relic']);
    expect(bf(s, 'p2').sort()).toEqual(['Test Relic', 'Test Shrub']);
    expect(names(s, 'graveyard', 'p2')).toEqual([]); // revealed 1 only: the Shrub (the permanent count was taken before anything entered)
    expect(lib(s, 'p2')).toEqual(['Test Bolt']);
  });
  it('the negative case: a player with no nonland permanents reveals nothing', () => {
    const s0 = scenario([], { p1: { hand: ['Test Upheaval'], library: ['Test Bear'] }, p2: { library: ['Test Bear'] }, defs });
    let s = cast(s0, 'Test Upheaval');
    s = resolveAll(s);
    expect(bf(s, 'p1')).toEqual([]);
    expect(lib(s, 'p1')).toEqual(['Test Bear']);
    expect(lib(s, 'p2')).toEqual(['Test Bear']);
  });
});

describe('"... you draw X cards and lose X life, where X is the number of your opponents who were dealt combat damage by ~ or a Dragon this turn." (CR 102.3, 120.2a, 510.2, 121.1, 119.3)', () => {
  const STINGER = card('Test Stinger', 'Creature — Wizard', 'At the beginning of your second main phase, you draw X cards and lose X life, where X is the number of your opponents who were dealt combat damage by this creature or a Dragon this turn.', '{0}', ['2', '2']);
  const DRAKE = card('Test Drake', 'Creature — Dragon', '', '{0}', ['3', '3']);
  const defs = [STINGER, DRAKE, BEAR];
  const handSize = (s: GameState): number => s.zones.hand['p1']!.length;
  /** The attackers (by name) attack p2, nothing blocks; play on to p1's second main phase and let its trigger resolve. */
  const play = (attackers: string[]): { before: { hand: number; life: number }; after: GameState } => {
    let s = scenario([], { p1: { battlefield: ['Test Stinger', 'Test Drake', 'Test Bear'] }, defs });
    for (let guard = 0; s.pending?.kind !== 'declareAttackers'; guard++) {
      if (guard > 20) throw new Error('no declare attackers');
      s = pass(s);
    }
    const before = { hand: handSize(s), life: life(s, 'p1') };
    s = answer(s, { kind: 'declareAttackers', attacks: attackers.map((n) => ({ attacker: find(s, n, 'battlefield', 'p1'), defender: 'p2' as const })) });
    for (let guard = 0; !(s.turn.step === 'main2' && s.zones.stack.length === 0 && s.pending?.kind === 'priority'); guard++) {
      if (guard > 60) throw new Error('no second main phase');
      const d = s.pending;
      if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    return { before, after: s };
  };
  it('has no manual part', () => expect(full(STINGER)).toBe(true));
  it('the source itself dealt combat damage: X is 1 (one opponent)', () => {
    const { before, after } = play(['Test Stinger']);
    expect(handSize(after) - before.hand).toBe(1);
    expect(life(after, 'p1')).toBe(before.life - 1);
  });
  it('a Dragon dealt combat damage: X is 1', () => {
    const { before, after } = play(['Test Drake']);
    expect(handSize(after) - before.hand).toBe(1);
    expect(life(after, 'p1')).toBe(before.life - 1);
  });
  it('the negative case: damage by another creature that is not a Dragon counts nothing (X is 0)', () => {
    const { before, after } = play(['Test Bear']);
    expect(handSize(after) - before.hand).toBe(0);
    expect(life(after, 'p1')).toBe(before.life);
  });
  it('the negative case: nobody attacked (X is 0)', () => {
    const { before, after } = play([]);
    expect(handSize(after) - before.hand).toBe(0);
    expect(life(after, 'p1')).toBe(before.life);
  });
});
