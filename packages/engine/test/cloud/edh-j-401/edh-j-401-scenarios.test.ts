/**
 * Round edh-j-401 (replacement round of group B/D): the round's reading played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler. CR cites are written from memory and are unverified.
 *
 *   CR 508.1b, 508.1c, 506.2, 500.1   "Creatures can't attack a player unless that player cast a spell or put a nontoken permanent onto the battlefield during their last turn." (Arboria)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, advanceTo, answer, find, pass, scenario } from '../../m3/scenario';
import { passUntil } from '../../m4/helpers';
import { getChars } from '../../../src/rules/characteristics';
import { attackDenial } from '../../../src/rules/combat-rules';
import { card, full, settle } from '../cmd3/helpers';

const ARBORIA = card('Test Arboria', 'Enchantment', "Creatures can't attack a player unless that player cast a spell or put a nontoken permanent onto the battlefield during their last turn.");
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const INSTANT = card('Test Instant', 'Instant', '');
const LAND = card('Test Land', 'Land', '');
const FACTORY = card('Test Factory', 'Artifact', '{0}: Create a 1/1 white Soldier creature token.');
const FLICKER = card('Test Flicker', 'Instant', "Exile target creature, then return it to the battlefield under its owner's control.");
const DEFS = [ARBORIA, BEAR, INSTANT, LAND, FACTORY, FLICKER];

describe('the synthetic cards are automated', () => {
  it('plays fully', () => {
    for (const d of DEFS) expect(full(d), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true);
  });
});

const setup = () => scenario([], { p1: { battlefield: ['Test Arboria', 'Test Bear', 'Test Factory'], hand: ['Test Instant', 'Test Land'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
/** Why the player's Bear may not attack (rule numbers), or null when it may. */
const denied = (s: GameState, who: 'p1' | 'p2'): string[] | null => {
  const id = find(s, 'Test Bear', 'battlefield', who);
  return attackDenial(s, s.objects[id]!, getChars(s, id)!)?.rules ?? null;
};
const resolveStack = (s: GameState): GameState => passUntil(s, (x) => x.zones.stack.length === 0 && x.pending?.kind === 'priority', 'the stack to empty', 20);

describe('CR 508.1b, 506.2, 500.1: "Creatures can\'t attack a player unless that player cast a spell or put a nontoken permanent onto the battlefield during their last turn."', () => {
  it('a player who has had no turn yet can not be attacked (p2 on turn 1)', () => {
    const s = advanceTo(setup(), 1, 'main1');
    expect(denied(s, 'p1')).not.toBeNull();
  });
  it('p1 cast a spell on turn 1: p2 may attack p1 on turn 2', () => {
    let s = advanceTo(setup(), 1, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Instant', 'hand', 'p1') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolveStack(s);
    s = advanceTo(s, 2, 'main1');
    expect(denied(s, 'p2')).toBeNull();
  });
  it('p1 played a land on turn 1 (a nontoken permanent): p2 may attack p1 on turn 2', () => {
    let s = advanceTo(setup(), 1, 'main1');
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Test Land', 'hand', 'p1') });
    s = advanceTo(s, 2, 'main1');
    expect(denied(s, 'p2')).toBeNull();
  });
  it('p1 did nothing on turn 1: p2 may not attack p1 on turn 2', () => {
    const s = advanceTo(setup(), 2, 'main1');
    expect(denied(s, 'p2')).not.toBeNull();
  });
  it('p1 only made a token on turn 1 (no spell cast, no nontoken permanent): p2 may not attack p1', () => {
    let s = advanceTo(setup(), 1, 'main1');
    s = act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Factory', 'battlefield', 'p1'), ability: 'p:0:0' } as never);
    s = resolveStack(s);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.kind === 'token')).toBe(true);
    s = advanceTo(s, 2, 'main1');
    expect(denied(s, 'p2')).not.toBeNull();
  });
  it('the ban is asked of the defending player: p1 who acted on turn 1 may attack nobody who did not (p2 has had no turn that cast or put a permanent)', () => {
    let s = advanceTo(setup(), 1, 'main1');
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Test Land', 'hand', 'p1') });
    s = advanceTo(s, 3, 'main1'); // p2's turn 2 passes with nothing cast or put onto the battlefield
    expect(denied(s, 'p1')).not.toBeNull();
  });
  it('p2 cast a spell on its turn 2: p1 may attack p2 on turn 3 (and the opponent\'s earlier turn does not count)', () => {
    let s = advanceTo(scenario([], { p1: { battlefield: ['Test Arboria', 'Test Bear'] }, p2: { battlefield: ['Test Bear'], hand: ['Test Instant'] }, defs: DEFS }), 2, 'main1');
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Instant', 'hand', 'p2') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolveStack(s);
    s = advanceTo(s, 3, 'main1');
    expect(denied(s, 'p1')).toBeNull();
  });
  it('who PUT the permanent there counts, not who it entered under (ruling 2022-12-08): p1 flickers p2\'s Bear on turn 2, p2 cast and played nothing, so p1 may still not attack p2 on turn 3', () => {
    let s = advanceTo(scenario([], { p1: { battlefield: ['Test Arboria', 'Test Bear'], hand: ['Test Flicker'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS }), 2, 'main1');
    s = pass(s); // p2 passes in its main phase: p1 now has priority
    expect(s.pending?.player).toBe('p1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Flicker', 'hand', 'p1') });
    s = settle(s, { targets: [{ kind: 'object', id: find(s, 'Test Bear', 'battlefield', 'p2') }] });
    s = resolveStack(s);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2').length, "p2's Bear came back under p2's control").toBe(1);
    s = advanceTo(s, 3, 'main1');
    expect(denied(s, 'p1')).not.toBeNull();
  });
  it('p2 casts a flicker on its own turn 2 (a spell cast): p1 may attack p2 on turn 3', () => {
    let s = advanceTo(scenario([], { p1: { battlefield: ['Test Arboria', 'Test Bear'] }, p2: { battlefield: ['Test Bear'], hand: ['Test Flicker'] }, defs: DEFS }), 2, 'main1');
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Flicker', 'hand', 'p2') });
    s = settle(s, { targets: [{ kind: 'object', id: find(s, 'Test Bear', 'battlefield', 'p1') }] });
    s = resolveStack(s);
    s = advanceTo(s, 3, 'main1');
    expect(denied(s, 'p1')).toBeNull();
  });
});
