/**
 * edh-j-722: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings). Each test is named after the rule it checks, with its
 * negative case. CR cites are from memory (unverified).
 *
 *   CR 506.4, 509.1h, 509.1a-b, 509.3a   "Cast this spell only during the declare blockers step. Remove target creature defending player controls from combat. Creatures it was blocking that had become
 *                                          blocked by only that creature this combat become unblocked. You may have it block an attacking creature of your choice." (False Orders)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { find, scenario, legal } from '../../m3/scenario';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { card, cast, full, resolveAll } from '../cmd3/helpers';
import { act, answer } from '../../m3/scenario';

const ORDERS = card('Test Mixed Orders', 'Instant', 'Cast this spell only during the declare blockers step.\nRemove target creature defending player controls from combat. Creatures it was blocking that had become blocked by only that creature this combat become unblocked. You may have it block an attacking creature of your choice.', undefined, '{0}');
const RAIDER = card('Test Raider', 'Creature — Goblin', '', ['2', '2']);
const KNIGHT = card('Test Knight', 'Creature — Human', '', ['2', '3']);
const WALL = card('Test Wall', 'Creature — Wall', '', ['0', '4']);
const GUARD = card('Test Guard', 'Creature — Human', '', ['1', '3']);
const BIRD = card('Test Skyraider', 'Creature — Bird', 'Flying', ['1', '1']);

/** p1 attacks with `attackers`; p2 blocks as `blocks` says; returns the state with p1 holding priority in the declare blockers step. */
function setup(attackers: string[], blockers: string[], blocks: [string, string][]): { s: GameState; id: (n: string) => ObjectId } {
  let s = scenario(['Plains'], { p1: { hand: ['Test Mixed Orders'], battlefield: attackers }, p2: { battlefield: blockers }, defs: [ORDERS, RAIDER, KNIGHT, WALL, BIRD, GUARD] });
  const id = (n: string): ObjectId => find(s, n, 'battlefield', blockers.includes(n) ? 'p2' : 'p1');
  s = declareAttackers(toDeclareAttackers(s), attackers.map((a) => [id(a)] as [ObjectId]));
  s = toDeclareBlockers(s);
  s = declareBlockers(s, blocks.map(([b, a]) => [id(b), id(a)] as [ObjectId, ObjectId]));
  s = passUntil(s, (x) => x.pending?.kind === 'priority' && x.pending.player === 'p1', 'p1 priority');
  return { s, id };
}
const play = (s0: GameState, target: ObjectId, pick?: ObjectId, yes = true): GameState =>
  resolveAll(cast(s0, 'Test Mixed Orders', { targets: [{ kind: 'object', id: target }], ...(pick ? { objects: [pick] } : {}), yes }), { ...(pick ? { objects: [pick] } : {}), yes });
const blockedBy = (s: GameState, a: ObjectId): ObjectId[] => s.combat!.attackers.find((x) => x.id === a)!.blockedBy;
const isBlocked = (s: GameState, a: ObjectId): boolean => s.combat!.attackers.find((x) => x.id === a)!.blocked;

describe('CR 506.4, 509.1h, 509.3a: False Orders removes a blocker, frees what only it blocked, and may have it block again', () => {
  it('is fully automated', () => expect(full(ORDERS)).toBe(true));
  it('the attacker only that creature blocked becomes unblocked and the creature blocks the attacker the caster chooses', () => {
    const { s: s0, id } = setup(['Test Raider', 'Test Knight'], ['Test Wall'], [['Test Wall', 'Test Raider']]);
    expect(isBlocked(s0, id('Test Raider'))).toBe(true);
    const s = play(s0, id('Test Wall'), id('Test Knight'));
    expect(isBlocked(s, id('Test Raider'))).toBe(false);
    expect(blockedBy(s, id('Test Raider'))).toEqual([]);
    expect(blockedBy(s, id('Test Knight'))).toEqual([id('Test Wall')]);
    expect(isBlocked(s, id('Test Knight'))).toBe(true);
  });
  it('declining the "may" leaves the creature out of combat and the attacker unblocked', () => {
    const { s: s0, id } = setup(['Test Raider', 'Test Knight'], ['Test Wall'], [['Test Wall', 'Test Raider']]);
    const s = play(s0, id('Test Wall'), undefined, false);
    expect(isBlocked(s, id('Test Raider'))).toBe(false);
    expect(s.combat!.blockers.some((b) => b.id === id('Test Wall'))).toBe(false);
    expect(blockedBy(s, id('Test Knight'))).toEqual([]);
  });
  it('an attacker another creature also blocked stays blocked (it had not become blocked by only that creature)', () => {
    const { s: s0, id } = setup(['Test Raider', 'Test Knight'], ['Test Wall', 'Test Guard'], [['Test Wall', 'Test Raider'], ['Test Guard', 'Test Raider']]);
    const s = play(s0, id('Test Wall'), id('Test Knight'));
    expect(isBlocked(s, id('Test Raider'))).toBe(true);
    expect(blockedBy(s, id('Test Raider'))).toEqual([id('Test Guard')]);
    expect(blockedBy(s, id('Test Knight'))).toEqual([id('Test Wall')]);
  });
  it('it can block only an attacker it could legally block (a flier is not offered to a creature without reach)', () => {
    const { s: s0, id } = setup(['Test Raider', 'Test Skyraider'], ['Test Wall'], [['Test Wall', 'Test Raider']]);
    const s = play(s0, id('Test Wall'));
    expect(blockedBy(s, id('Test Skyraider'))).toEqual([]);
    expect(blockedBy(s, id('Test Raider'))).toEqual([id('Test Wall')]);
  });
  it('a creature that is not blocking can be removed and then blocks as an effect too; it frees nothing', () => {
    const { s: s0, id } = setup(['Test Raider', 'Test Knight'], ['Test Wall', 'Test Guard'], [['Test Wall', 'Test Raider']]);
    const s = play(s0, id('Test Guard'), id('Test Knight'));
    expect(blockedBy(s, id('Test Raider'))).toEqual([id('Test Wall')]);
    expect(blockedBy(s, id('Test Knight'))).toEqual([id('Test Guard')]);
  });
  it('cast only during the declare blockers step: not offered in the declare attackers step', () => {
    let s = scenario(['Plains'], { p1: { hand: ['Test Mixed Orders'], battlefield: ['Test Raider'] }, p2: { battlefield: ['Test Wall'] }, defs: [ORDERS, RAIDER, WALL] });
    s = toDeclareAttackers(s);
    expect(legal(s, 'p1', 'cast').some((a) => a.object === find(s, 'Test Mixed Orders', 'hand', 'p1'))).toBe(false);
  });
});

const GLYPH = card('Test Glyph of Fog', 'Instant', 'Put X glyph counters on target creature that target Wall blocked this turn, where X is the power of that blocked creature. The creature gains "This creature doesn\'t untap during your untap step if it has a glyph counter on it" and "At the beginning of your upkeep, remove a glyph counter from this creature."', undefined, '{0}');
const BRUTE = card('Test Brute', 'Creature — Ogre', '', ['3', '3']);
/** Cast the glyph announcing the two targets one after the other (the Wall first, then the creature it blocked), then resolve it. */
const castGlyph = (s0: GameState, wall: ObjectId, creature: ObjectId): GameState => {
  let s = act(s0, { type: 'cast', player: 'p2', card: find(s0, 'Test Glyph of Fog', 'hand', 'p2') });
  const picks = [wall, creature];
  for (let i = 0; i < 6 && s.pending?.kind === 'chooseTargets'; i++) s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: picks.shift()! }] });
  return resolveAll(s);
};
const glyphs = (s: GameState, id: ObjectId): number => s.objects[id]!.counters['glyph'] ?? 0;

/** p1 attacks with the listed creatures into p2's Wall; the Wall blocks `blocked`; p2 (the defender, the glyph's caster) has priority after blockers. */
function glyphSetup(attackers: string[], blocks: [string, string][], extraBlockers: string[] = []): { s: GameState; id: (n: string) => ObjectId } {
  let s = scenario(['Plains'], { p1: { battlefield: attackers }, p2: { hand: ['Test Glyph of Fog'], battlefield: ['Test Wall', ...extraBlockers] }, defs: [GLYPH, BRUTE, RAIDER, KNIGHT, WALL, GUARD] });
  const id = (n: string): ObjectId => find(s, n, 'battlefield', n === 'Test Wall' || extraBlockers.includes(n) ? 'p2' : 'p1');
  s = declareAttackers(toDeclareAttackers(s), attackers.map((a) => [id(a)] as [ObjectId]));
  s = toDeclareBlockers(s);
  s = declareBlockers(s, blocks.map(([b, a]) => [id(b), id(a)] as [ObjectId, ObjectId]));
  s = passUntil(s, (x) => x.pending?.kind === 'priority' && x.pending.player === 'p2', 'p2 priority');
  return { s, id };
}

describe('CR 509.1h, 122.1: Glyph of Delusion puts glyph counters equal to the blocked creature\'s power on a creature the Wall blocked', () => {
  it('is fully automated', () => expect(full(GLYPH)).toBe(true));
  it('X glyph counters, X the power of the creature the targeted Wall blocked', () => {
    const { s: s0, id } = glyphSetup(['Test Brute', 'Test Raider'], [['Test Wall', 'Test Brute']]);
    const s = castGlyph(s0, id('Test Wall'), id('Test Brute'));
    expect(glyphs(s, id('Test Brute'))).toBe(3);
    expect(glyphs(s, id('Test Raider'))).toBe(0);
  });
  it('the negative case: only a creature the chosen Wall blocked is offered as the second target', () => {
    const { s: s0, id } = glyphSetup(['Test Brute', 'Test Raider'], [['Test Wall', 'Test Brute']]);
    let s = act(s0, { type: 'cast', player: 'p2', card: find(s0, 'Test Glyph of Fog', 'hand', 'p2') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: id('Test Wall') }] });
    expect(s.pending?.kind).toBe('chooseTargets');
    const offered = JSON.stringify(s.pending);
    expect(offered).toContain(id('Test Brute'));
    expect(offered).not.toContain(id('Test Raider'));
  });
  it('the creature does not untap while it has a glyph counter and loses one at its controller\'s upkeep', () => {
    const { s: s0, id } = glyphSetup(['Test Brute'], [['Test Wall', 'Test Brute']]);
    let s = castGlyph(s0, id('Test Wall'), id('Test Brute'));
    expect(glyphs(s, id('Test Brute'))).toBe(3);
    // run to p1's next turn: it untaps nothing while glyph counters remain, and loses one counter at each of its upkeeps
    const n0 = s.turn.number;
    for (let i = 0; i < 600 && !(s.turn.number > n0 && s.turn.activePlayer === 'p1' && s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) {
      if (s.pending?.kind === 'priority') s = act(s, { type: 'pass', player: (s.pending as { player: string }).player });
      else if (s.pending?.kind === 'declareAttackers') s = declareAttackers(s, []);
      else break;
    }
    expect(s.turn.activePlayer).toBe('p1');
    expect(glyphs(s, id('Test Brute'))).toBe(2);
    expect(s.objects[id('Test Brute')]!.tapped).toBe(true);
  });
});
