/**
 * Commander lane E, round edh-e-156 (code edhe156), concept "epic" (CR 702.50a): "For the rest of the game, you can't cast spells. At the beginning of each of your upkeeps, copy this
 * spell except for its epic ability. You may choose a new target for the copy.", played with synthetic cards (invented names, the printed wordings) in four-player games.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act as mact, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full, settle } from '../cmd3/helpers';
import { run } from './helpers';

const REMINDER = '(For the rest of the game, you can\'t cast spells. At the beginning of each of your upkeeps, copy this spell except for its epic ability. You may choose a new target for the copy.)';
const SWARM = card('Test Endless Brood', 'Sorcery', `Create a 1/1 green Snake creature token for each card in your hand.\nEpic ${REMINDER}`);
const BOLT = card('Test Epic Spark', 'Sorcery', `Test Epic Spark deals 2 damage to any target.\nEpic ${REMINDER}`);
const PLAIN = card('Test Plain Snake', 'Sorcery', 'Create a 1/1 green Snake creature token.');
const ELF = card('Test Idle Elf', 'Creature — Elf', '', ['1', '1'], '{0}');
const COUNTER = card('Test Hush', 'Instant', 'Counter target spell.', undefined, '{0}');
const FLAMES = card('Test Undying Blaze', 'Sorcery', `Exile cards from the top of your library until you exile a nonland card. Test Undying Blaze deals damage to any target equal to that card's mana value.\nEpic ${REMINDER}`);
const BEAR = card('Test Gold Bear', 'Creature — Bear', '', ['3', '3'], '{2}{G}');
const FORK = card('Test Twin Echo', 'Instant', 'Copy target instant or sorcery spell. You may choose new targets for the copy.', undefined, '{0}');
const defs = [SWARM, BOLT, PLAIN, ELF, COUNTER, FLAMES, BEAR, FORK];

const snakes = (s: GameState, p: PlayerId): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === p).length;
const idIn = (s: GameState, name: string, zone: 'hand' | 'graveyard', p: PlayerId = 'p1'): ObjectId => s.zones[zone][p]!.find((i) => s.objects[i]!.defId === name)!;
const cast = (s: GameState, name: string, p: PlayerId = 'p1'): GameState => run(mact(s, { type: 'cast', player: p, card: idIn(s, name, 'hand', p) }), { targets: ['p3'] });
const rejected = (s: GameState, name: string, p: PlayerId = 'p1'): boolean => {
  const r = applyAction(s, { type: 'cast', player: p, card: idIn(s, name, 'hand', p) });
  return r.error !== undefined;
};
const toUpkeepsEnd = (s: GameState, p: PlayerId, minTurn: number): GameState => run(s, { until: (x) => x.turn.activePlayer === p && x.turn.number >= minTurn && x.turn.step === 'main1', targets: ['p3', 'p3', 'p3'] });
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;

const mainOf = (s: GameState, p: PlayerId, minTurn: number, targets: string[] = []): GameState => run(s, { until: (x) => x.turn.activePlayer === p && x.turn.number >= minTurn && x.turn.step === 'main1', targets });

describe('edh-e-156: epic (CR 702.50a)', () => {
  it('compiles full', () => { for (const d of [SWARM, BOLT]) expect(full(d), d.name).toBe(true); });

  it('the spell does its text, then for the rest of the game its controller can\'t cast spells; a plain spell does not ban casting', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Endless Brood', 'Test Idle Elf', 'Test Plain Snake'] } } });
    const handAfter = s0.zones.hand['p1']!.length - 1;
    const s = cast(s0, 'Test Endless Brood');
    expect(snakes(s, 'p1')).toBe(handAfter); // one for each card left in hand
    expect(rejected(s, 'Test Idle Elf')).toBe(true);
    expect(rejected(s, 'Test Plain Snake')).toBe(true);
    const plain = cast(s0, 'Test Plain Snake');
    expect(rejected(plain, 'Test Idle Elf')).toBe(false);
  });

  it('only its controller: another player still casts spells on their own turn', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Endless Brood'] }, p2: { hand: ['Test Plain Snake'] } } });
    const s1 = mainOf(cast(s0, 'Test Endless Brood'), 'p2', 2);
    expect(rejected(s1, 'Test Plain Snake', 'p2')).toBe(false);
    const s2 = cast(s1, 'Test Plain Snake', 'p2');
    expect(snakes(s2, 'p2')).toBe(1);
  });

  it('at the beginning of each of YOUR upkeeps (only) a copy resolves without epic: 2 damage each upkeep, never more, and none on the others\' upkeeps', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Epic Spark'] } } });
    const life0 = lifeOf(s0, 'p3');
    const s1 = cast(s0, 'Test Epic Spark');
    expect(lifeOf(s1, 'p3')).toBe(life0 - 2);
    const s2 = mainOf(s1, 'p4', 4, ['p3', 'p3', 'p3']); // p2's, p3's and p4's upkeeps: nothing
    expect(lifeOf(s2, 'p3')).toBe(life0 - 2);
    const s3 = mainOf(s2, 'p1', 5, ['p3', 'p3', 'p3']);
    expect(lifeOf(s3, 'p3')).toBe(life0 - 4); // one copy
    const s4 = mainOf(s3, 'p1', 9, ['p3', 'p3', 'p3']);
    expect(lifeOf(s4, 'p3')).toBe(life0 - 6); // one copy again: the copy has no epic ability, so copies are not multiplied (CR 702.50a)
    expect(s4.zones.stack.length).toBe(0);
  });

  it('the copy of a spell with a target may choose a new target (CR 702.50a, 707.10c)', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Epic Spark'] } } });
    const p2 = lifeOf(s0, 'p2');
    const p3 = lifeOf(s0, 'p3');
    const s1 = cast(s0, 'Test Epic Spark'); // p3 is hit by the spell
    const s2 = mainOf(s1, 'p1', 5, ['p2']);
    expect(lifeOf(s2, 'p3')).toBe(p3 - 2);
    expect(lifeOf(s2, 'p2')).toBe(p2 - 2); // the copy hit the new target
  });

  it('negative: an epic spell that does not resolve (still on the stack) has not banned casting and made no copy', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Endless Brood', 'Test Idle Elf'] } } });
    const s1 = mact(s0, { type: 'cast', player: 'p1', card: idIn(s0, 'Test Endless Brood', 'hand') });
    expect(s1.zones.stack.length).toBe(1);
    expect(snakes(s1, 'p1')).toBe(0);
  });

  it('negative (CR 702.50a: epic is a spell ability): a countered epic spell never resolves: no ban, no copies at the next upkeep', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Endless Brood', 'Test Idle Elf'] }, p2: { hand: ['Test Hush'] } } });
    const s1 = mact(s0, { type: 'cast', player: 'p1', card: idIn(s0, 'Test Endless Brood', 'hand') });
    const brood = s1.zones.stack[0]!;
    const s2 = run(mact(mpass(s1), { type: 'cast', player: 'p2', card: idIn(s1, 'Test Hush', 'hand', 'p2') }), { targets: [brood] });
    expect(s2.zones.stack.length).toBe(0);
    expect(snakes(s2, 'p1')).toBe(0); // countered: nothing happened
    expect(rejected(s2, 'Test Idle Elf')).toBe(false); // no ban
    const s3 = mainOf(s2, 'p1', 5);
    expect(snakes(s3, 'p1')).toBe(0); // no copy at the upkeep
  });

  it('Undying Flames\' shape: the damage is the mana value of the NONLAND card that ended the exiling (lands before it count 0), again for the copy at each upkeep', () => {
    const s0 = mpScenario({ defs, cards: ['Island'], zones: { p1: { hand: ['Test Undying Blaze'], library: ['Island', 'Island', 'Test Gold Bear', 'Test Gold Bear'] } } });
    const life0 = lifeOf(s0, 'p3');
    const s1 = cast(s0, 'Test Undying Blaze');
    expect(lifeOf(s1, 'p3')).toBe(life0 - 3);
    const exiled = s1.zones.exile.filter((i) => s1.objects[i]!.owner === 'p1').map((i) => s1.objects[i]!.defId);
    expect(exiled).toEqual(['Island', 'Test Gold Bear']); // (the first Island was drawn for the turn): exiling stops at the first nonland card
    const s2 = mainOf(s1, 'p1', 5, ['p3', 'p3']);
    expect(lifeOf(s2, 'p3')).toBe(life0 - 6); // the copy exiles again from the top: the last Bear (mana value 3)
  });

  it('a copy of an epic spell (made by another player) has the epic ability: ITS controller can\'t cast spells and gets the upkeep copies; the original\'s controller is bound by their own epic', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Epic Spark'] }, p2: { hand: ['Test Twin Echo', 'Test Plain Snake'] } } });
    const life0 = lifeOf(s0, 'p3');
    const s1 = settle(mact(s0, { type: 'cast', player: 'p1', card: idIn(s0, 'Test Epic Spark', 'hand') }), { targets: [{ kind: 'player', id: 'p3' }] });
    const spark = s1.zones.stack[0]!;
    const s2 = run(mact(mpass(s1), { type: 'cast', player: 'p2', card: idIn(s1, 'Test Twin Echo', 'hand', 'p2') }), { targets: [spark, 'p3', 'p3'] });
    expect(lifeOf(s2, 'p3')).toBe(life0 - 4); // the copy and the original each dealt 2
    expect(rejected(s2, 'Test Plain Snake', 'p2')).toBe(true); // p2's copy resolved: p2 can't cast spells either (CR 702.50b: "once a spell with epic they control resolves")
    const s3 = mainOf(s2, 'p2', 2, ['p3', 'p3', 'p3']); // p2's next upkeep: a copy of the copy's spell, without epic
    expect(lifeOf(s3, 'p3')).toBe(life0 - 6);
    const s4 = mainOf(s3, 'p1', 5, ['p3', 'p3', 'p3']); // p1's upkeep: the original's copy
    expect(lifeOf(s4, 'p3')).toBe(life0 - 8);
    const s5 = mainOf(s4, 'p2', 6, ['p3', 'p3', 'p3']); // p2's again
    expect(lifeOf(s5, 'p3')).toBe(life0 - 10);
  });
});
