/**
 * Round edh-j-17 scenarios: each new reading played through the engine with synthetic cards (invented names, design 6.10), with its negative case.
 * Rules (cites from memory: unverified):
 *   CR 106.4, 107.4h, 601.2h, 603.4  "Whenever you cast a creature spell, if {S} of any of that spell's colors was spent to cast it, that creature enters with an additional +1/+1 counter on it." (Boreal Outrider)
 *   CR 122.1, 602.5b, 603.4, 700.4  "Activate only if an oil counter was removed from a permanent you controlled this turn or a permanent with an oil counter on it was put into a graveyard this turn." (Churning Reservoir)
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, card, drive, find, full, resolveAll, scenario } from '../r3-cost/support';
import { counters, named } from '../cmd3/helpers';
import { answer, legal, pass } from '../../m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../m4/helpers';

/** A card with printed colors (the shared helper makes colorless ones). */
const colored = (name: string, type: string, text: string, cost: string, colors: string[], pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
/** The error (if any) of answering the pending decision. */
const tryAnswer = (s: GameState, a: unknown): unknown => applyAction(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer: a as never }).error;

describe('CR 106.4, 107.4h, 601.2h, 603.4: "Whenever you cast a creature spell, if {S} of any of that spell\'s colors was spent to cast it, that creature enters with an additional +1/+1 counter on it." (Boreal Outrider)', () => {
  const OUTRIDER = card('Test Frost Scout', 'Snow Creature — Elf Warrior', 'Whenever you cast a creature spell, if {S} of any of that spell\'s colors was spent to cast it, that creature enters with an additional +1/+1 counter on it.', '{0}', ['2', '2']);
  const GREEN_BEAR = colored('Test Green Bear', 'Creature — Bear', '', '{1}{G}', ['G'], ['2', '2']);
  const GOLD_BEAR = colored('Test Gold Bear', 'Creature — Bear', '', '{G}{W}', ['G', 'W'], ['2', '2']);
  const GOLEM = card('Test Plain Golem', 'Artifact Creature — Golem', '', '{2}', ['2', '2']);
  const BOLT = colored('Test Spark', 'Instant', 'You gain 1 life.', '{1}{G}', ['G']);
  const SNOW_FOREST = card('Test Snow Forest', 'Basic Snow Land — Forest', '{T}: Add {G}.');
  const SNOW_PLAINS = card('Test Snow Plains', 'Basic Snow Land — Plains', '{T}: Add {W}.');
  const DEFS = [OUTRIDER, GREEN_BEAR, GOLD_BEAR, GOLEM, BOLT, SNOW_FOREST, SNOW_PLAINS];
  const setup = (hand: string[], battlefield: string[]) => scenario(['Forest', 'Plains'], { defs: DEFS, p1: { hand, battlefield: ['Test Frost Scout', ...battlefield] } });
  const castAndResolve = (s: GameState, name: string): GameState => resolveAll(drive(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') })));
  const counterOn = (s: GameState, name: string): number => named(s, name).reduce((n, id) => n + counters(s, id, '+1/+1'), 0);
  it('is automated', () => { expect(full(OUTRIDER)).toBe(true); });
  it('a green spell paid with snow green mana enters with a +1/+1 counter', () => {
    const s = castAndResolve(setup(['Test Green Bear'], ['Test Snow Forest', 'Forest']), 'Test Green Bear');
    expect(named(s, 'Test Green Bear').length).toBe(1);
    expect(counterOn(s, 'Test Green Bear')).toBe(1);
  });
  it('negative: the same spell paid only with non-snow lands gets no counter', () => {
    const s = castAndResolve(setup(['Test Green Bear'], ['Forest', 'Plains']), 'Test Green Bear');
    expect(named(s, 'Test Green Bear').length).toBe(1);
    expect(counterOn(s, 'Test Green Bear')).toBe(0);
  });
  it('negative: snow mana of a color the spell does not have (snow white mana for the generic part of a green spell) gives no counter', () => {
    const s = castAndResolve(setup(['Test Green Bear'], ['Test Snow Plains', 'Forest']), 'Test Green Bear');
    expect(named(s, 'Test Green Bear').length).toBe(1);
    expect(counterOn(s, 'Test Green Bear')).toBe(0);
  });
  it('a green and white spell paid with snow white mana (one of its colors) gets the counter', () => {
    const s = castAndResolve(setup(['Test Gold Bear'], ['Test Snow Plains', 'Forest']), 'Test Gold Bear');
    expect(counterOn(s, 'Test Gold Bear')).toBe(1);
  });
  it('negative: a colorless creature spell has no colors, so snow mana gives no counter', () => {
    const s = castAndResolve(setup(['Test Plain Golem'], ['Test Snow Forest', 'Test Snow Plains']), 'Test Plain Golem');
    expect(named(s, 'Test Plain Golem').length).toBe(1);
    expect(counterOn(s, 'Test Plain Golem')).toBe(0);
  });
  it('negative: only creature spells trigger it: an instant paid with snow green mana does nothing', () => {
    const s = castAndResolve(setup(['Test Spark'], ['Test Snow Forest', 'Forest']), 'Test Spark');
    expect(s.zones.stack.length).toBe(0);
    expect(counterOn(s, 'Test Frost Scout')).toBe(0);
  });
});

describe('CR 122.1, 602.5b, 603.4, 700.4: "Activate only if an oil counter was removed from a permanent you controlled this turn or a permanent with an oil counter on it was put into a graveyard this turn." (Churning Reservoir)', () => {
  const CASK = card('Test Oil Cask', 'Artifact', '{T}: You gain 1 life. Activate only if an oil counter was removed from a permanent you controlled this turn or a permanent with an oil counter on it was put into a graveyard this turn.');
  const PRESS = card('Test Oil Press', 'Artifact', '{T}, Remove an oil counter from this artifact: You gain 1 life.');
  const TOLL = card('Test Toll Press', 'Artifact', '{T}, Remove a toll counter from this artifact: You gain 1 life.');
  const SACK = card('Test Oil Sack', 'Artifact', 'Sacrifice this artifact: You gain 1 life.');
  const DEFS = [CASK, PRESS, TOLL, SACK];
  const canUse = (s: GameState): boolean => legal(s, 'p1', 'activate').some((a) => a.object === find(s, 'Test Oil Cask', 'battlefield', 'p1') && a.isMana !== true);
  const use = (s: GameState, name: string): GameState => {
    const a = legal(s, 'p1', 'activate').find((x) => x.object === find(s, name, 'battlefield', 'p1'))!;
    return resolveAll(drive(act(s, a.action as never)));
  };
  const board = (...others: ({ name: string; counters?: Record<string, number> } | string)[]): GameState => scenario([], { defs: DEFS, p1: { battlefield: ['Test Oil Cask', ...others] } });
  it('is automated', () => { expect(full(CASK)).toBe(true); });
  it('negative: nothing happened this turn, so it can\'t be activated', () => {
    expect(canUse(board({ name: 'Test Oil Press', counters: { oil: 2 } }))).toBe(false);
  });
  it('an oil counter removed from a permanent you control lets it be activated (and the permanent need not still have counters)', () => {
    const s = use(board({ name: 'Test Oil Press', counters: { oil: 1 } }), 'Test Oil Press');
    expect(canUse(s)).toBe(true);
  });
  it('negative: a counter of another kind removed from your permanent does not count', () => {
    const s = use(board({ name: 'Test Toll Press', counters: { toll: 1 } }), 'Test Toll Press');
    expect(canUse(s)).toBe(false);
  });
  it('a permanent with an oil counter on it put into a graveyard lets it be activated', () => {
    const s = use(board({ name: 'Test Oil Sack', counters: { oil: 1 } }), 'Test Oil Sack');
    expect(canUse(s)).toBe(true);
  });
  it('a permanent with "a counter" of any kind put into a graveyard counts for the any-kind wording', () => {
    const ANY = card('Test Any Cask', 'Artifact', '{T}: You gain 1 life. Activate only if a permanent with a counter on it was put into a graveyard this turn.');
    const mk = (counters?: Record<string, number>) => scenario([], { defs: [...DEFS, ANY], p1: { battlefield: ['Test Any Cask', counters ? { name: 'Test Oil Sack', counters } : 'Test Oil Sack'] } });
    const can = (s: GameState) => legal(s, 'p1', 'activate').some((a) => a.object === find(s, 'Test Any Cask', 'battlefield', 'p1') && a.isMana !== true);
    const sac = (s: GameState) => resolveAll(drive(act(s, legal(s, 'p1', 'activate').find((x) => x.object === find(s, 'Test Oil Sack', 'battlefield', 'p1'))!.action as never)));
    expect(can(sac(mk({ oil: 1 })))).toBe(true);
    expect(can(sac(mk()))).toBe(false);
  });
  it('negative: a permanent with no oil counter put into a graveyard does not', () => {
    expect(canUse(use(board('Test Oil Sack'), 'Test Oil Sack'))).toBe(false);
    expect(canUse(use(board({ name: 'Test Oil Sack', counters: { toll: 2 } }), 'Test Oil Sack'))).toBe(false);
  });
});
