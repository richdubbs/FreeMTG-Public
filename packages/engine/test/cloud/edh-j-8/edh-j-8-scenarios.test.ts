/**
 * Commander worker H8, round edh-j-8: the round's cards played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Alice (p1) is the active player of turn 1, Bob (p2) the other. Each test is named after the rule it checks, with its negative case. CR cites are from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '../../../src/index';
import { act, activations, legal, answer, card, cast, drive, full, lifeOf, named, obj, passBoth, resolveAll, scenario } from '../r3-cost/support';
import { advanceTo, find } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';

const offered = (s: GameState): string[] => (s.pending?.kind === 'chooseTargets' ? JSON.stringify(s.pending).match(/"o\d+"/g) ?? [] : []);

describe('Argentum Masticore: "At the beginning of your upkeep, sacrifice this creature unless you discard a card. When you discard a card this way, destroy target nonland permanent an opponent controls with mana value less than or equal to the mana value of the discarded card." (CR 118.12, 603.12, 603.3d, 400.7j, 608.2h)', () => {
  const MASTICORE = card('Test Steelbeast', 'Artifact Creature — Phyrexian', 'At the beginning of your upkeep, sacrifice this creature unless you discard a card. When you discard a card this way, destroy target nonland permanent an opponent controls with mana value less than or equal to the mana value of the discarded card.', '{0}', ['4', '4']);
  const BIG = card('Test Titan', 'Creature — Giant', '', '{4}{R}', ['5', '5']);
  const SMALL = card('Test Imp', 'Creature — Imp', '', '{1}', ['1', '1']);
  const MID = card('Test Golem', 'Artifact Creature — Golem', '', '{3}', ['3', '3']);
  const FREE = card('Test Spark', 'Artifact', '', '{0}');
  const SPELL = card('Test Idea', 'Sorcery', 'You gain 1 life.', '{2}');
  const PURGE = card('Test Purge', 'Instant', 'Exile target card from a graveyard.', '{0}');
  const defs = [MASTICORE, BIG, SMALL, MID, FREE, SPELL, PURGE];
  const start = (hand: string[], p2: string[]) => scenario([], { defs, p1: { hand, battlefield: ['Test Steelbeast'] }, p2: { battlefield: p2 } } as never);
  /** To the beginning of Alice's second upkeep: the trigger is on the stack, nothing answered yet. */
  const upkeep = (s0: GameState) => advanceTo(s0, 3, 'upkeep');
  it('has no manual part', () => expect(full(MASTICORE)).toBe(true));
  it('discarding a card of mana value 3 keeps the creature and lets the reflexive trigger destroy a permanent of mana value 3 or less (not the 5, and not an own permanent)', () => {
    let s = upkeep(start(['Test Golem'], ['Test Titan', 'Test Imp', 'Test Golem', 'Test Spark']));
    s = answer(passBoth(s), { kind: 'yesNo', yes: true });
    // the discard was paid; the reflexive trigger now asks for its target
    expect(s.pending?.kind).toBe('chooseTargets');
    const o = offered(s);
    expect(o).toContain(`"${find(s, 'Test Imp', 'battlefield', 'p2')}"`);
    expect(o).toContain(`"${find(s, 'Test Spark', 'battlefield', 'p2')}"`);
    expect(o).not.toContain(`"${find(s, 'Test Titan', 'battlefield', 'p2')}"`); // mana value 5 > 3
    expect(o).not.toContain(`"${find(s, 'Test Steelbeast', 'battlefield', 'p1')}"`);
    s = resolveAll(drive(s, { targets: [[obj(find(s, 'Test Golem', 'battlefield', 'p2'))]] }));
    expect(named(s, 'Test Steelbeast')).toHaveLength(1);
    expect(named(s, 'Test Golem')).toHaveLength(0);
    expect(named(s, 'Test Titan')).toHaveLength(1);
  });
  it('the discarded card leaving the graveyard in response does not make the reflexive trigger fizzle: its mana value is read once (CR 608.2h)', () => {
    let s = upkeep(start(['Test Golem', 'Test Purge'], ['Test Golem', 'Test Titan']));
    s = answer(passBoth(s), { kind: 'yesNo', yes: true });
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Test Golem', 'hand', 'p1')] } as never);
    const target = find(s, 'Test Golem', 'battlefield', 'p2');
    s = answer(s, { kind: 'chooseTargets', targets: [obj(target)] });
    // in response, exile the discarded Golem from the graveyard
    s = cast(s, 'Test Purge', { targets: [[obj(find(s, 'Test Golem', 'graveyard', 'p1'))]] });
    s = resolveAll(s);
    expect(named(s, 'Test Golem', 'exile')).toHaveLength(1);
    expect(named(s, 'Test Golem')).toHaveLength(0);
  });
  it('a land (mana value 0) discarded: only a permanent of mana value 0 may be destroyed; a nonland one of mana value 1 may not', () => {
    let s = upkeep(start(['Plains'], ['Test Imp', 'Test Spark']));
    s = answer(passBoth(s), { kind: 'yesNo', yes: true });
    expect(s.pending?.kind).toBe('chooseTargets');
    const o = offered(s);
    expect(o).toContain(`"${find(s, 'Test Spark', 'battlefield', 'p2')}"`);
    expect(o).not.toContain(`"${find(s, 'Test Imp', 'battlefield', 'p2')}"`);
  });
  it('declining the discard (or having no card) sacrifices the creature and no reflexive trigger happens', () => {
    let s = upkeep(start(['Test Golem'], ['Test Imp']));
    s = resolveAll(drive(passBoth(s), { yes: [false] }));
    expect(named(s, 'Test Steelbeast')).toHaveLength(0);
    expect(named(s, 'Test Imp')).toHaveLength(1);
    let t = upkeep(start([], ['Test Imp']));
    t = resolveAll(drive(passBoth(t), { yes: [true] }));
    expect(named(t, 'Test Steelbeast')).toHaveLength(0);
    expect(named(t, 'Test Imp')).toHaveLength(1);
  });
});

describe('Chandra, Heart of Fire: "Search your graveyard and library for any number of red instant and/or sorcery cards, exile them, then shuffle. You may cast them this turn. Add six {R}." (CR 701.23a-b, 406.1, 611.2a)', () => {
  const WALKER = compileCard({ name: 'Test Pyre', layout: 'normal', mana_cost: '{3}{R}{R}', type_line: 'Legendary Planeswalker — Testy', oracle_text: '-1: Search your graveyard and library for any number of red instant and/or sorcery cards, exile them, then shuffle. You may cast them this turn. Add six {R}.', colors: ['R'], keywords: [], loyalty: '5' } as OracleCard);
  const BOLT = card('Test Bolt', 'Instant', 'You gain 1 life.', '{R}', undefined, ['R']);
  const BURN = card('Test Burn', 'Sorcery', 'You gain 2 life.', '{R}', undefined, ['R']);
  const FOG = card('Test Fog', 'Instant', 'You gain 4 life.', '{U}', undefined, ['U']);
  const BEAR = card('Test Cub', 'Creature — Bear', '', '{R}', ['2', '2'], ['R']);
  const defs = [WALKER, BOLT, BURN, FOG, BEAR];
  const start = () => scenario([], { defs, p1: { battlefield: [{ name: 'Test Pyre', counters: { loyalty: 5 } }], graveyard: ['Test Burn', 'Test Fog'], library: ['Test Bolt', 'Test Cub', 'Test Fog'] }, p2: { library: ['Test Bolt'] } } as never);
  it('has no manual part', () => expect(full(WALKER)).toBe(true));
  it('exiles every red instant or sorcery card from your graveyard AND library, no other card, nothing of the opponent\'s', () => {
    let s = start();
    const act0 = activations(s, 'Test Pyre')[0]!;
    s = resolveAll(act(s, act0.action), { objects: [[find(s, 'Test Bolt', 'library', 'p1'), find(s, 'Test Burn', 'graveyard', 'p1')]] });
    const exiled = s.zones.exile.map((id) => s.objects[id]!.defId).sort();
    expect(exiled).toEqual(['Test Bolt', 'Test Burn']);
    expect(s.zones.graveyard.p1!.map((id) => s.objects[id]!.defId)).toEqual(['Test Fog']); // a blue instant stays
    expect(named(s, 'Test Cub', 'exile')).toHaveLength(0); // a red creature is no instant or sorcery
    expect(s.zones.library.p2!.map((id) => s.objects[id]!.defId)).toContain('Test Bolt'); // the opponent\'s library is untouched
  });
  it('the exiled cards may be cast this turn (from exile), a card left in the graveyard or the library may not', () => {
    let s = start();
    const act0 = activations(s, 'Test Pyre')[0]!;
    s = resolveAll(act(s, act0.action), { objects: [[find(s, 'Test Bolt', 'library', 'p1'), find(s, 'Test Burn', 'graveyard', 'p1')]] });
    const castable = legal(s, 'p1', 'cast').map((a) => s.objects[a.object ?? '']?.defId);
    expect(castable).toContain('Test Bolt');
    expect(castable).toContain('Test Burn');
    expect(castable).not.toContain('Test Fog');
  });
  it('adds six red mana', () => {
    let s = start();
    const act0 = activations(s, 'Test Pyre')[0]!;
    s = resolveAll(act(s, act0.action));
    expect(s.players.find((p) => p.id === 'p1')!.manaPool.filter((m) => m.type === 'R').length).toBeGreaterThanOrEqual(6);
    expect(lifeOf(s)).toBe(20);
  });
});

describe('Mercurial Transformation: "Until end of turn, target nonland permanent loses all abilities and becomes your choice of a blue Frog creature with base power and toughness 1/1 or a blue Octopus creature with base power and toughness 4/4." (CR 608.2d, 613.1d-f, 613.4b, 611.2a)', () => {
  const SPELL = card('Test Shift', 'Sorcery', 'Until end of turn, target nonland permanent loses all abilities and becomes your choice of a blue Frog creature with base power and toughness 1/1 or a blue Octopus creature with base power and toughness 4/4.', '{0}');
  const GEM = card('Test Gem', 'Artifact', '{T}: You gain 1 life.', '{0}');
  const defs = [SPELL, GEM];
  const start = () => scenario([], { defs, p1: { hand: ['Test Shift'] }, p2: { battlefield: ['Test Gem', 'Plains'] } } as never);
  const charsOf = (s: GameState, id: string) => getChars(s, id)!;
  it('has no manual part', () => expect(full(SPELL)).toBe(true));
  it('the choice is made as it resolves: Octopus makes the artifact a blue 4/4 Octopus creature with no abilities; its artifact type is gone (CR 205.1a)', () => {
    let s = start();
    const gem = find(s, 'Test Gem', 'battlefield', 'p2');
    s = cast(s, 'Test Shift', { targets: [[obj(gem)]] });
    expect(s.pending?.kind).toBe('priority'); // nothing chosen yet
    s = resolveAll(s, { options: [['1']] });
    const c = charsOf(s, gem);
    expect(c.types).toEqual(['Creature']);
    expect(c.subtypes).toEqual(['Octopus']);
    expect([Number(c.power), Number(c.toughness)]).toEqual([4, 4]);
    expect(c.colors).toEqual(['U']);
    expect(c.abilities?.length ?? 0).toBe(0);
  });
  it('Frog makes it a 1/1; a land is no legal target; at the next turn it is an artifact again (until end of turn)', () => {
    let s = start();
    const gem = find(s, 'Test Gem', 'battlefield', 'p2');
    s = castToTargets2(s);
    expect(offered(s)).toContain(`"${gem}"`);
    expect(offered(s)).not.toContain(`"${find(s, 'Plains', 'battlefield', 'p2')}"`);
    s = resolveAll(drive(s, { targets: [[obj(gem)]] }), { options: [['0']] });
    expect([Number(charsOf(s, gem).power), Number(charsOf(s, gem).toughness)]).toEqual([1, 1]);
    s = advanceTo(s, 2, 'upkeep');
    expect(charsOf(s, gem).types).toEqual(['Artifact']);
  });
});
function castToTargets2(s0: GameState): GameState {
  return act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shift', 'hand', 'p1') });
}
