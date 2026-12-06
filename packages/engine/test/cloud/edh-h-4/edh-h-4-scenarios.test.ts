/**
 * Commander group F, round edh-h-4: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with their negative cases. CR cites from memory (unverified).
 *
 *   CR 607.2a, 400.3, 603.10a       "When ~ leaves the battlefield, put all cards exiled with it into their owner's graveyard." (Knowledge Vault): the cards its own ability exiled,
 *                                   still in exile, go to their owners' graveyards; a card another effect exiled stays.
 *   CR 701.20e, 608.2c, 406.1       "Look at the top N cards of your library, put one of them into your hand, and exile the rest." (Browse): one card of your choice to your
 *                                   hand, every other card looked at exiled, the rest of the library untouched.
 *   CR 702.33a, 115.3, 601.2c       "If this spell was kicked, it deals 3 damage to another target." (Magma Burst): the spell is the source; the second target is chosen only
 *                                   when the spell was kicked and is never the first target.
 *   CR 615.1a, 615.7, 702.33a       "If this spell was kicked, prevent the next 4 damage that would be dealt to that permanent or player this turn instead." (Orim's Touch): one
 *                                   shield on the one target, of the kicked amount or the first sentence's, never both.
 *   CR 107.1b, 608.2h               "damage ... equal to the number of creatures you control in excess of the number of creatures target opponent controls" (Superior Numbers):
 *                                   the difference, 0 when you do not control more.
 */
import { describe, expect, it } from 'vitest';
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

const MOUNTAIN = card('Mountain', 'Basic Land — Mountain', '{T}: Add {R}.');
const PLAINS = card('Plains', 'Basic Land — Plains', '{T}: Add {W}.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OX = card('Test Ox', 'Creature — Ox', '', ['2', '4']);
const HOUND = card('Test Hound', 'Creature — Dog', '', ['1', '3']);

describe('CR 607.2a, 400.3, 603.10a: "When ~ leaves the battlefield, put all cards exiled with it into their owner\'s graveyard." (Knowledge Vault)', () => {
  const VAULT = card('Test Strongbox', 'Artifact', "{T}: Exile the top card of your library face down.\nWhen Test Strongbox leaves the battlefield, put all cards exiled with it into their owner's graveyard.");
  const SMASH = card('Test Smash', 'Sorcery', 'Destroy target artifact.');
  const BANISH = card('Test Banish', 'Sorcery', 'Exile target creature.');
  const D = [VAULT, SMASH, BANISH, BEAR, OX, HOUND];
  const start = (): GameState => advanceTo(scenario([], { defs: D, p1: { battlefield: ['Test Strongbox'], hand: ['Test Smash', 'Test Banish'], library: ['Test Ox', 'Test Hound'] }, p2: { battlefield: ['Test Bear'] } }), 1, 'main1');
  it('is full', () => expect(full(VAULT), JSON.stringify(VAULT.automation)).toBe(true));
  it('the card it exiled goes to its owner\'s graveyard when it is destroyed; a card another spell exiled stays in exile', () => {
    let s = start();
    const top = nameOf(s, s.zones.library['p1']!.at(-1)!) === 'Test Ox' || nameOf(s, s.zones.library['p1']![0]!) === 'Test Ox';
    expect(top).toBe(true);
    s = resolveAll(activate(s, on(s, 'Test Strongbox', 'p1')));
    expect(s.zones.exile.length).toBe(1);
    const boxed = nameOf(s, s.zones.exile[0]!);
    s = resolveAll(cast(s, 'Test Banish', { targets: [[obj(on(s, 'Test Bear', 'p2'))]] }));
    expect(exiled(s)).toEqual(['Test Bear', boxed].sort());
    s = resolveAll(cast(s, 'Test Smash', { targets: [[obj(on(s, 'Test Strongbox', 'p1'))]] }));
    expect(has(s, 'Test Strongbox')).toBe(false);
    expect(exiled(s)).toEqual(['Test Bear']);
    expect(zoneNames(s, 'graveyard', 'p1')).toContain(s.zones.graveyard['p1']!.map((id) => s.objects[id]!.defId).find((d) => s.defs[d]!.name === boxed));
    expect(zoneNames(s, 'graveyard', 'p2').length).toBe(0);
  });
  it('negative: with nothing exiled with it, its leaving moves nothing', () => {
    let s = start();
    const lib0 = s.zones.library['p1']!.length;
    s = resolveAll(cast(s, 'Test Banish', { targets: [[obj(on(s, 'Test Bear', 'p2'))]] }));
    s = resolveAll(cast(s, 'Test Smash', { targets: [[obj(on(s, 'Test Strongbox', 'p1'))]] }));
    expect(has(s, 'Test Strongbox')).toBe(false);
    expect(exiled(s)).toEqual(['Test Bear']);
    expect(s.zones.library['p1']!.length).toBe(lib0);
    expect(zoneNames(s, 'graveyard', 'p2').length).toBe(0);
  });
});

describe('CR 701.20e, 608.2c, 406.1: "Look at the top N cards of your library, put one of them into your hand, and exile the rest." (Browse)', () => {
  const PEEK = card('Test Peek', 'Enchantment', '{0}: Look at the top three cards of your library, put one of them into your hand, and exile the rest.');
  const D = [PEEK, BEAR, OX, HOUND, PLAINS];
  const start = (lib: string[]): GameState => advanceTo(scenario([], { defs: D, p1: { battlefield: ['Test Peek'], library: lib } }), 1, 'main1');
  it('is full', () => expect(full(PEEK), JSON.stringify(PEEK.automation)).toBe(true));
  it('one card of your choice goes to your hand, the other two looked at are exiled, the fourth card stays in the library', () => {
    let s = start(['Test Bear', 'Test Ox', 'Test Hound', 'Plains', 'Plains', 'Plains', 'Plains']);
    const lib0 = s.zones.library['p1']!.length;
    const hand0 = s.zones.hand['p1']!.length;
    s = activate(s, on(s, 'Test Peek', 'p1'));
    s = pass(pass(s));
    expect(s.pending?.kind).toBe('chooseObjects');
    const opts = (s.pending as unknown as { options: ObjectId[]; min: number; max: number });
    expect(opts.options.length).toBe(3);
    expect([opts.min, opts.max]).toEqual([1, 1]);
    const pick = opts.options[1]!;
    const picked = nameOf(s, pick);
    const others = opts.options.filter((o) => o !== pick).map((o) => nameOf(s, o)).sort();
    s = drive(s, { objects: [[pick]] });
    expect(s.zones.hand['p1']!.length).toBe(hand0 + 1);
    expect(s.zones.hand['p1']!.map((id) => nameOf(s, id))).toContain(picked);
    expect(exiled(s)).toEqual(others);
    expect(s.zones.library['p1']!.length).toBe(lib0 - 3);
    expect(zoneNames(s, 'graveyard', 'p1').length).toBe(0);
  });
  it('negative: with two cards left in the library, one goes to your hand and only the other is exiled; with none, nothing happens', () => {
    let s = start(['Test Bear', 'Test Ox']);
    s = { ...s, zones: { ...s.zones, library: { ...s.zones.library, p1: s.zones.library['p1']!.slice(-2) } } };
    const hand0 = s.zones.hand['p1']!.length;
    s = resolveAll(activate(s, on(s, 'Test Peek', 'p1')));
    expect(s.zones.hand['p1']!.length).toBe(hand0 + 1);
    expect(s.zones.exile.length).toBe(1);
    expect(s.zones.library['p1']!.length).toBe(0);
    s = resolveAll(activate(s, on(s, 'Test Peek', 'p1')));
    expect(s.zones.hand['p1']!.length).toBe(hand0 + 1);
    expect(s.zones.exile.length).toBe(1);
    expect(s.players.find((p) => p.id === 'p1')!.hasLost).toBe(false);
  });
});

describe('CR 702.33a, 115.3, 601.2c, 120.3: "If this spell was kicked, it deals 3 damage to another target." (Magma Burst)', () => {
  const BURST = card('Test Burst', 'Instant', 'Kicker {R}\nTest Burst deals 3 damage to any target. If this spell was kicked, it deals 3 damage to another target.');
  const D = [BURST, MOUNTAIN, BEAR, OX];
  const start = (): GameState => advanceTo(scenario([], { defs: D, p1: { hand: ['Test Burst'], battlefield: ['Mountain'] }, p2: { battlefield: ['Test Bear', 'Test Ox'] } }), 1, 'main1');
  it('is full', () => expect(full(BURST), JSON.stringify(BURST.automation)).toBe(true));
  it('kicked: 3 damage to each of two different targets, from the spell', () => {
    let s = start();
    s = resolveAll(cast(s, 'Test Burst', { yes: [true], targets: [[obj(on(s, 'Test Bear', 'p2'))], [player('p2')]] }));
    expect(has(s, 'Test Bear')).toBe(false);
    expect(life(s, 'p2')).toBe(17);
    expect(has(s, 'Test Ox')).toBe(true);
  });
  it('not kicked: one target only, 3 damage to it and nothing else', () => {
    let s = start();
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Burst', 'hand', 'p1') });
    s = answer(s, { kind: 'yesNo', yes: false });
    expect(s.pending?.kind).toBe('chooseTargets');
    s = answer(s, { kind: 'chooseTargets', targets: [player('p2')] });
    expect(s.pending?.kind).not.toBe('chooseTargets'); // no second target is asked for
    s = resolveAll(s);
    expect(life(s, 'p2')).toBe(17);
    expect(has(s, 'Test Bear')).toBe(true);
    expect(has(s, 'Test Ox')).toBe(true);
  });
  it('negative (CR 115.3): kicked, the same object or player cannot be both targets', () => {
    let s = start();
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Burst', 'hand', 'p1') });
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(s.pending?.kind).toBe('chooseTargets');
    const ox = on(s, 'Test Ox', 'p2');
    s = answer(s, { kind: 'chooseTargets', targets: [obj(ox)] });
    expect(s.pending?.kind).toBe('chooseTargets'); // the second target
    expect(reject(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'chooseTargets', targets: [obj(ox)] } }).message).toMatch(/target/i);
    s = resolveAll(drive(s, { targets: [[obj(on(s, 'Test Bear', 'p2'))]] }));
    expect(s.objects[ox]!.damage).toBe(3);
    expect(has(s, 'Test Bear')).toBe(false);
  });
});

describe('CR 615.1a, 615.7, 702.33a: "If this spell was kicked, prevent the next 4 damage that would be dealt to that permanent or player this turn instead." (Orim\'s Touch)', () => {
  const TOUCH = card('Test Touch', 'Instant', 'Kicker {W}\nPrevent the next 2 damage that would be dealt to any target this turn. If this spell was kicked, prevent the next 4 damage that would be dealt to that permanent or player this turn instead.');
  const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 5 damage to any target.');
  const D = [TOUCH, BOLT, PLAINS, OX, BEAR];
  const start = (): GameState => advanceTo(scenario([], { defs: D, p1: { hand: ['Test Touch', 'Test Bolt', 'Test Bolt'], battlefield: ['Plains', 'Test Ox', 'Test Bear'] } }), 1, 'main1');
  it('is full', () => expect(full(TOUCH), JSON.stringify(TOUCH.automation)).toBe(true));
  it('not kicked: the next 2 damage to the target player is prevented (5 damage: 3 is dealt)', () => {
    let s = start();
    s = resolveAll(cast(s, 'Test Touch', { yes: [false], targets: [[player('p1')]] }));
    s = resolveAll(cast(s, 'Test Bolt', { targets: [[player('p1')]] }));
    expect(life(s, 'p1')).toBe(17);
  });
  it('kicked: the next 4 damage is prevented instead, not 6 (5 damage: 1 is dealt), and the shield is used up (the next 5 damage is dealt in full)', () => {
    let s = start();
    s = resolveAll(cast(s, 'Test Touch', { yes: [true], targets: [[player('p1')]] }));
    s = resolveAll(cast(s, 'Test Bolt', { targets: [[player('p1')]] }));
    expect(life(s, 'p1')).toBe(19);
    s = resolveAll(cast(s, 'Test Bolt', { targets: [[player('p1')]] }));
    expect(life(s, 'p1')).toBe(14);
  });
  it('kicked, a creature target: "that permanent" is the target creature (5 damage to a 2/4: 1 is dealt, it survives); damage to another creature is not prevented', () => {
    let s = start();
    s = resolveAll(cast(s, 'Test Touch', { yes: [true], targets: [[obj(on(s, 'Test Ox', 'p1'))]] }));
    s = resolveAll(cast(s, 'Test Bolt', { targets: [[obj(on(s, 'Test Ox', 'p1'))]] }));
    expect(has(s, 'Test Ox')).toBe(true);
    expect(s.objects[on(s, 'Test Ox', 'p1')]!.damage).toBe(1);
    s = resolveAll(cast(s, 'Test Bolt', { targets: [[obj(on(s, 'Test Bear', 'p1'))]] }));
    expect(has(s, 'Test Bear')).toBe(false);
  });
  it('negative: damage to a player who is not the target is not prevented', () => {
    let s = start();
    s = resolveAll(cast(s, 'Test Touch', { yes: [true], targets: [[player('p1')]] }));
    s = resolveAll(cast(s, 'Test Bolt', { targets: [[player('p2')]] }));
    expect(life(s, 'p2')).toBe(15);
  });
});

describe('CR 107.1b, 608.2h: "~ deals damage to target creature equal to the number of creatures you control in excess of the number of creatures target opponent controls." (Superior Numbers)', () => {
  const NUMBERS = card('Test Outnumber', 'Sorcery', 'Test Outnumber deals damage to target creature equal to the number of creatures you control in excess of the number of creatures target opponent controls.');
  const D = [NUMBERS, BEAR, OX, HOUND];
  const start = (mine: string[], theirs: string[]): GameState => advanceTo(scenario([], { defs: D, p1: { hand: ['Test Outnumber'], battlefield: mine }, p2: { battlefield: theirs } }), 1, 'main1');
  it('is full', () => expect(full(NUMBERS), JSON.stringify(NUMBERS.automation)).toBe(true));
  it('four creatures against two: 2 damage (a 2/2 dies)', () => {
    let s = start(['Test Hound', 'Test Hound', 'Test Hound', 'Test Hound'], ['Test Bear', 'Test Ox']);
    s = resolveAll(cast(s, 'Test Outnumber', { targets: [[obj(on(s, 'Test Bear', 'p2'))], [player('p2')]] }));
    expect(has(s, 'Test Bear')).toBe(false);
  });
  it('four creatures against two: 2 damage is marked on a 2/4, which survives', () => {
    let s = start(['Test Hound', 'Test Hound', 'Test Hound', 'Test Hound'], ['Test Bear', 'Test Ox']);
    s = resolveAll(cast(s, 'Test Outnumber', { targets: [[obj(on(s, 'Test Ox', 'p2'))], [player('p2')]] }));
    expect(s.objects[on(s, 'Test Ox', 'p2')]!.damage).toBe(2);
  });
  it('CR 608.2b (Call the Coppercoats ruling 2020-04-17): the opponent gains hexproof in response: the creature target keeps the spell resolving and that opponent\'s creatures are not counted (5 against none: 5 damage, not 1)', () => {
    const VEIL = card('Test Veil', 'Instant', 'You gain hexproof until end of turn.');
    const WALL = card('Test Wall', 'Creature — Wall', '', ['0', '10']);
    let s = advanceTo(scenario([], { defs: [...D, VEIL, WALL], p1: { hand: ['Test Outnumber'], battlefield: Array(5).fill('Test Hound') }, p2: { hand: ['Test Veil'], battlefield: ['Test Wall', 'Test Bear', 'Test Bear', 'Test Bear'] } }), 1, 'main1');
    const wall = on(s, 'Test Wall', 'p2');
    s = cast(s, 'Test Outnumber', { targets: [[obj(wall)], [player('p2')]] });
    s = pass(s);
    s = cast(s, 'Test Veil', {}, 'p2');
    s = resolveAll(s);
    expect(s.zones.stack.length).toBe(0);
    expect(s.objects[wall]!.damage).toBe(5);
  });
  it('negative: equal numbers, no damage', () => {
    let s = start(['Test Hound', 'Test Hound'], ['Test Bear', 'Test Ox']);
    s = resolveAll(cast(s, 'Test Outnumber', { targets: [[obj(on(s, 'Test Bear', 'p2'))], [player('p2')]] }));
    expect(has(s, 'Test Bear')).toBe(true);
    expect(s.objects[on(s, 'Test Bear', 'p2')]!.damage).toBe(0);
  });
  it('negative: fewer creatures than the opponent, no damage (never a negative amount)', () => {
    let s = start(['Test Hound'], ['Test Bear', 'Test Ox', 'Test Ox']);
    s = resolveAll(cast(s, 'Test Outnumber', { targets: [[obj(on(s, 'Test Bear', 'p2'))], [player('p2')]] }));
    expect(has(s, 'Test Bear')).toBe(true);
    expect(s.objects[on(s, 'Test Bear', 'p2')]!.damage).toBe(0);
    expect(life(s, 'p2')).toBe(20);
  });
});
