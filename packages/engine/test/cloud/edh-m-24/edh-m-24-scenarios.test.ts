/**
 * Commander group E, round edh-m-24: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with their negative cases. CR cites from memory (unverified).
 *
 *   CR 305.1, 601.2a, 201.2, 607.2a   "Whenever you play a card with the same name as one of the exiled cards, you may put one of those cards with that name into its owner's hand. Then if there are no cards
 *                                     exiled with ~, sacrifice it. If you do, take an extra turn after this one." (Search the City): a land played or a spell cast whose name is one of the exiled cards'
 *                                     names; one card of that name goes to its owner's hand; with none left the enchantment is sacrificed and an extra turn follows.
 *   CR 117.1, 602.2, 611.2b, 615.1a   "Until end of turn, you may pay {1} any time you could cast an instant. If you do, prevent the next 1 damage that would be dealt to that permanent or
 *                                     player this turn." (Guardian Angel): the payment is offered as many times as the player can pay until the turn ends, each time one shield of 1 on the
 *                                     first sentence's target; nothing is paid when it is not made; the offer ends with the turn (cleanup step).
 */
import { describe, expect, it } from 'vitest';
import { applyAction } from '../../../src/index';
import { activatedAbilities, type GameState, type ObjectId, type TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, find, life, pass, reject, scenario, zoneNames } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

interface Q { yes?: boolean[]; targets?: TargetChoice[][]; objects?: ObjectId[][] }
/** Answer the decisions in front of us (in the order of the queues) until a player has priority. */
function drive(s0: GameState, q: Q = {}): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 30; guard++) {
    const d = s.pending;
    if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: q.yes?.shift() ?? false });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: q.targets?.shift() ?? [] });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: q.objects?.shift() ?? (d as { options: ObjectId[] }).options.slice(0, (d as { min: number }).min) });
    else if (d.kind === 'chooseReplacement') s = answer(s, { kind: 'chooseReplacement', id: (d as { options: { id: string }[] }).options[0]!.id });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}
const resolveAll = (s0: GameState, q: Q = {}): GameState => {
  let s = drive(s0, q);
  for (let guard = 0; s.zones.stack.length > 0 && guard < 30; guard++) s = drive(pass(s), q);
  return s;
};
const cast = (s: GameState, name: string, q: Q = {}, player = 'p1'): GameState => drive(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), q);
const activate = (s: GameState, src: ObjectId, n = 0, q: Q = {}): GameState => drive(act(s, { type: 'activate', player: s.objects[src]!.controller, source: src, ability: activatedAbilities(s, s.objects[src]!)[n]!.key }), q);
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const player = (id: string): TargetChoice => ({ kind: 'player', id });
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, p: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && s.objects[id]!.controller === p)!;
const has = (s: GameState, name: string): boolean => s.zones.battlefield.some((id) => nameOf(s, id) === name);
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id)).sort();

const PLAINS = card('Plains', 'Basic Land — Plains', '{T}: Add {W}.');
const OX = card('Test Ox', 'Creature — Ox', '', ['2', '4']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const emblemsOf = (s: GameState, p: string): ObjectId[] => s.zones.command.filter((id) => s.objects[id]!.kind === 'emblem' && s.objects[id]!.controller === p);

describe('CR 117.1, 602.2, 611.2b, 615.1a: "Until end of turn, you may pay {1} any time you could cast an instant. If you do, prevent the next 1 damage ..." (Guardian Angel)', () => {
  const ANGEL = card('Test Angel', 'Instant', 'Prevent the next 2 damage that would be dealt to any target this turn. Until end of turn, you may pay {1} any time you could cast an instant. If you do, prevent the next 1 damage that would be dealt to that permanent or player this turn.', undefined, '{W}');
  const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 5 damage to any target.');
  const D = [ANGEL, BOLT, PLAINS, OX, BEAR];
  const start = (lands = 3): GameState => advanceTo(scenario([], { defs: D, p1: { hand: ['Test Angel', 'Test Bolt', 'Test Bolt'], battlefield: [...Array(lands).fill('Plains'), 'Test Ox', 'Test Bear'] } }), 1, 'main1');
  const bolt = (s: GameState, t: TargetChoice): GameState => resolveAll(cast(s, 'Test Bolt', { targets: [[t]] }));
  it('is full', () => expect(full(ANGEL), JSON.stringify(ANGEL.automation)).toBe(true));
  it('negative: when nothing is paid only the first sentence prevents (5 damage to the target player: 3 is dealt)', () => {
    let s = resolveAll(cast(start(), 'Test Angel', { targets: [[player('p1')]] }));
    expect(emblemsOf(s, 'p1').length).toBe(1);
    s = bolt(s, player('p1'));
    expect(life(s, 'p1')).toBe(17);
  });
  it('paying {1} once adds a shield of 1 on the same target (prevented 2 + 1: 5 damage deals 2)', () => {
    let s = resolveAll(cast(start(), 'Test Angel', { targets: [[player('p1')]] }));
    s = resolveAll(activate(s, emblemsOf(s, 'p1')[0]!));
    expect(s.zones.stack.length).toBe(0);
    s = bolt(s, player('p1'));
    expect(life(s, 'p1')).toBe(18);
  });
  it('the payment can be made again and again (two payments: 2 + 1 + 1 prevented, 5 damage deals 1)', () => {
    let s = resolveAll(cast(start(), 'Test Angel', { targets: [[player('p1')]] }));
    const em = emblemsOf(s, 'p1')[0]!;
    s = resolveAll(activate(s, em));
    s = resolveAll(activate(s, em));
    s = bolt(s, player('p1'));
    expect(life(s, 'p1')).toBe(19);
  });
  it('negative: damage to another player is not prevented, even after paying', () => {
    let s = resolveAll(cast(start(), 'Test Angel', { targets: [[player('p1')]] }));
    s = resolveAll(activate(s, emblemsOf(s, 'p1')[0]!));
    s = bolt(s, player('p2'));
    expect(life(s, 'p2')).toBe(15);
  });
  it('a creature target: the paid shield is on that creature (5 damage to a 2/4 after one payment: 2 prevented + 1 = 2 dealt, it survives); another creature is not shielded', () => {
    let s = resolveAll(cast(start(), 'Test Angel', { targets: [[obj(on(start(), 'Test Ox', 'p1'))]] }));
    s = resolveAll(activate(s, emblemsOf(s, 'p1')[0]!));
    const ox = on(s, 'Test Ox', 'p1');
    s = bolt(s, obj(ox));
    expect(has(s, 'Test Ox')).toBe(true);
    expect(s.objects[ox]!.damage).toBe(2);
    s = bolt(s, obj(on(s, 'Test Bear', 'p1')));
    expect(has(s, 'Test Bear')).toBe(false);
  });
  it('negative: with no mana left the payment cannot be made, and nothing changes', () => {
    const s = resolveAll(cast(start(1), 'Test Angel', { targets: [[player('p1')]] }));
    const em = emblemsOf(s, 'p1')[0]!;
    const key = activatedAbilities(s, s.objects[em]!)[0]!.key;
    const r = applyAction(s, { type: 'activate', player: 'p1', source: em, ability: key });
    expect(r.error?.message ?? '').toMatch(/pay|mana|afford/i);
  });
  it('the offer ends with the turn: no emblem is left in the command zone in the next turn', () => {
    let s = resolveAll(cast(start(), 'Test Angel', { targets: [[player('p1')]] }));
    expect(emblemsOf(s, 'p1').length).toBe(1);
    s = advanceTo(s, 2, 'main1');
    expect(emblemsOf(s, 'p1').length).toBe(0);
    expect(s.zones.command.some((id) => s.objects[id]!.kind === 'emblem')).toBe(false);
  });
});

describe('CR 305.1, 601.2a, 201.2, 607.2a: "Whenever you play a card with the same name as one of the exiled cards, ..." (Search the City)', () => {
  const CITY = card('Test City', 'Enchantment', "When ~ enters, exile the top three cards of your library.\nWhenever you play a card with the same name as one of the exiled cards, you may put one of those cards with that name into its owner's hand. Then if there are no cards exiled with ~, sacrifice it. If you do, take an extra turn after this one.");
  const FOREST = card('Test Forest', 'Basic Land — Forest', '{T}: Add {G}.');
  const HOUND = card('Test Hound', 'Creature — Dog', '', ['1', '3']);
  const D = [CITY, FOREST, BEAR, OX, HOUND, PLAINS];
  const start = (): GameState => {
    const s0 = advanceTo(scenario([], { defs: D, p1: { hand: ['Test City', 'Test Bear', 'Test Forest', 'Test Hound', 'Test Bear', 'Test Ox'], library: ['Test Bear', 'Test Ox', 'Test Forest'] } }), 1, 'main1');
    return resolveAll(cast(s0, 'Test City'));
  };
  const exiledNames = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id)).sort();
  const handCount = (s: GameState, n: string): number => (s.zones.hand['p1'] ?? []).filter((id) => nameOf(s, id) === n).length;
  it('is full', () => expect(full(CITY), JSON.stringify(CITY.automation)).toBe(true));
  it('enters: the top cards of the library are exiled', () => {
    const s = start();
    expect(exiledNames(s)).toEqual(['Test Bear', 'Test Forest', 'Test Ox']);
  });
  it('negative: playing a card whose name is not exiled does nothing', () => {
    let s = start();
    s = resolveAll(cast(s, 'Test Hound'));
    expect(exiledNames(s)).toEqual(['Test Bear', 'Test Forest', 'Test Ox']);
    expect(s.pending?.kind === 'yesNo').toBe(false);
  });
  it('casting a spell with an exiled name: the exiled card of that name goes to its owner\'s hand (the hand now has a card of that name again), the other exiled cards stay', () => {
    let s = start();
    const before = handCount(s, 'Test Bear');
    s = (() => { const q = { yes: [true] }; return resolveAll(cast(s, 'Test Bear', q), q); })();
    expect(exiledNames(s)).toEqual(['Test Forest', 'Test Ox']);
    expect(handCount(s, 'Test Bear')).toBe(before); // one cast, one came back
    expect(has(s, 'Test City')).toBe(true);
    expect(s.turn.extraTurns).toEqual([]);
  });
  it('declining ("you may"): the card stays exiled', () => {
    let s = start();
    s = (() => { const q = { yes: [false] }; return resolveAll(cast(s, 'Test Bear', q), q); })();
    expect(exiledNames(s)).toEqual(['Test Bear', 'Test Forest', 'Test Ox']);
    expect(has(s, 'Test City')).toBe(true);
  });
  it('playing a land with an exiled name counts too', () => {
    let s = start();
    s = drive(act(s, { type: 'playLand', player: 'p1', card: find(s, 'Test Forest', 'hand', 'p1') } as never), { yes: [true] });
    s = resolveAll(s, { yes: [true] });
    expect(exiledNames(s)).toEqual(['Test Bear', 'Test Ox']);
  });
  it('when the last exiled card is taken the enchantment is sacrificed and an extra turn follows; before that it is not', () => {
    let s = start();
    s = (() => { const q = { yes: [true] }; return resolveAll(cast(s, 'Test Bear', q), q); })();
    expect(has(s, 'Test City')).toBe(true);
    expect(s.turn.extraTurns).toEqual([]);
    s = drive(act(s, { type: 'playLand', player: 'p1', card: find(s, 'Test Forest', 'hand', 'p1') } as never), { yes: [true] });
    s = resolveAll(s, { yes: [true] });
    expect(has(s, 'Test City')).toBe(true);
    s = (() => { const q = { yes: [true] }; return resolveAll(cast(s, 'Test Ox', q), q); })();
    expect(exiledNames(s)).toEqual([]);
    expect(has(s, 'Test City')).toBe(false);
    expect(s.turn.extraTurns).toEqual(['p1']);
  });
});
