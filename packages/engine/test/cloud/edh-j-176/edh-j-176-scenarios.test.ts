/**
 * Commander round edh-j-176: the readings played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
 * design 6.10). CR cites from memory, unverified.
 *
 *   CR 201.2, 601.2i, 118.9, 305.9   "You may cast a spell from your hand without paying its mana cost if it has the same name as a spell that was cast this turn."
 *                                    (eff.edhj176.cast.fromHand.free.sameNameAsSpellCast, filter sameNameAsSpellCastThisTurn)
 *   CR 500.1, 302.6                  "At the beginning of your upkeep, if Rasputin started the turn untapped, put a dream counter on it." (filter startedTurnUntapped, turnStats.untappedAtTurnStart)
 *   CR 122.1, 614.17                 "Rasputin can't have more than seven dream counters on it." (sta.edhj176.self.cantHaveMoreCounters: a cant haveCountersPut with a max)
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type Action, type GameState } from '../../../src/index';
import { act, advanceTo, find, life, scenario } from '../../m3/scenario';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const GLASS = card('Test Mirror', 'Artifact', '{T}: You may cast a spell from your hand without paying its mana cost if it has the same name as a spell that was cast this turn.');
const GEM = card('Test Gem', 'Instant', 'You gain 3 life.', undefined, '{2}');
const OTHER = card('Test Other', 'Instant', 'You gain 5 life.', undefined, '{2}');
const DREAMER = card('Test Dreamer', 'Legendary Creature — Human Wizard', "Test Dreamer enters with seven dream counters on it.\nRemove a dream counter from Test Dreamer: Add {C}.\nAt the beginning of your upkeep, if Test Dreamer started the turn untapped, put a dream counter on it.\nTest Dreamer can't have more than seven dream counters on it.", ['1', '1']);
const SEEDER = card('Test Seeder', 'Artifact', '{T}: Put two dream counters on target creature.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS = [GLASS, GEM, OTHER, DREAMER, SEEDER, BEAR];

describe('the synthetic cards are automated', () => {
  it('every synthetic card plays fully', () => {
    for (const d of DEFS) expect(full(d), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true);
  });
});

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const castAction = (s: GameState, name: string): Action | undefined =>
  legalActions(s, 'p1').find((a) => a.kind === 'cast' && a.object !== undefined && nameOf(s, a.object) === name)?.action;
const mirror = (s: GameState): Action => legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object !== undefined && nameOf(s, a.object) === 'Test Mirror')!.action;

describe('CR 201.2, 601.2i: a card in hand with the name of a spell cast this turn is cast free', () => {
  it('after Test Gem is cast and resolved, the second Test Gem is cast without mana; the card of another name is not offered', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Mirror', 'Plains', 'Plains'], hand: ['Test Gem', 'Test Gem', 'Test Other'] } });
    s = resolveAll(settle(act(s, castAction(s, 'Test Gem')!)));
    expect(life(s, 'p1')).toBe(23);
    expect(s.zones.battlefield.filter((id) => nameOf(s, id) === 'Plains').every((id) => s.objects[id]!.tapped === true)).toBe(true);
    const gem = find(s, 'Test Gem', 'hand', 'p1');
    const other = find(s, 'Test Other', 'hand', 'p1');
    s = resolveAll(act(s, mirror(s)), { objects: [gem] });
    expect(life(s, 'p1')).toBe(26); // the second Gem was cast with no mana left to pay
    expect(s.zones.hand['p1']!.map((id) => nameOf(s, id))).toEqual(['Test Other']);
    expect(s.zones.hand['p1']!).toContain(other);
  });
  it('the name of the spell is what counts: with only Test Other cast this turn, a Test Gem is refused as a choice and the second Test Other is cast free', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Mirror', 'Plains', 'Plains'], hand: ['Test Gem', 'Test Other', 'Test Other'] } });
    s = resolveAll(settle(act(s, castAction(s, 'Test Other')!)));
    expect(life(s, 'p1')).toBe(25);
    const gem = find(s, 'Test Gem', 'hand', 'p1');
    expect(() => resolveAll(act(s, mirror(s)), { objects: [gem] })).toThrow(/not a legal choice/);
    const other = find(s, 'Test Other', 'hand', 'p1');
    const after = resolveAll(act(s, mirror(s)), { objects: [other] });
    expect(life(after, 'p1')).toBe(30);
    expect(after.zones.hand['p1']!.map((id) => nameOf(after, id))).toEqual(['Test Gem']);
  });
  it('with no spell cast this turn nothing in hand matches: nothing is cast', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Mirror'], hand: ['Test Gem', 'Test Gem'] } });
    s = resolveAll(act(s, mirror(s))); // the choice offers no card: none is chosen
    expect(life(s, 'p1')).toBe(20);
    expect(s.zones.hand['p1']!.length).toBe(2);
  });
});

const dream = (s: GameState): number => s.objects[find(s, 'Test Dreamer', 'battlefield')]!.counters['dream'] ?? 0;
const upkeep = (s: GameState): GameState => resolveAll(settle(advanceTo(s, 3, 'upkeep')));

describe('CR 500.1, 302.6: "if ~ started the turn untapped" is judged as the turn began, before the untap step', () => {
  it('a creature untapped as the turn began gets a counter at the upkeep', () => {
    expect(dream(upkeep(scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Dreamer', counters: { dream: 3 } }] } })))).toBe(4);
  });
  it('a creature that was tapped as the turn began (it untaps in the untap step) gets none', () => {
    expect(dream(upkeep(scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Dreamer', counters: { dream: 3 }, tapped: true }] } })))).toBe(3);
  });
});

describe('CR 122.1, 614.17: "~ can\'t have more than seven dream counters on it"', () => {
  it('the upkeep counter is not put on a creature that has seven', () => {
    expect(dream(upkeep(scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Dreamer', counters: { dream: 7 } }] } })))).toBe(7);
  });
  it('two counters put on a creature with six give seven, not eight; with five they give seven; with three, five', () => {
    for (const [have, want] of [[6, 7], [5, 7], [3, 5], [7, 7]] as const) {
      let s = scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Dreamer', counters: { dream: have } }, 'Test Seeder'] } });
      const seeder = legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object !== undefined && nameOf(s, a.object) === 'Test Seeder')!.action;
      s = resolveAll(act(s, seeder), { targets: [{ kind: 'object', id: find(s, 'Test Dreamer', 'battlefield') }] });
      expect(dream(s), `${have} counters`).toBe(want);
    }
  });
  it('another creature is not limited by it (the negative case)', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Dreamer', counters: { dream: 7 } }, 'Test Seeder', { name: 'Test Bear', counters: { dream: 6 } }] } });
    const other = find(s, 'Test Bear', 'battlefield');
    const seeder = legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object !== undefined && nameOf(s, a.object) === 'Test Seeder')!.action;
    s = resolveAll(act(s, seeder), { targets: [{ kind: 'object', id: other }] });
    expect(s.objects[other]!.counters['dream']).toBe(8); // the limit is the Dreamer's own
  });
});
