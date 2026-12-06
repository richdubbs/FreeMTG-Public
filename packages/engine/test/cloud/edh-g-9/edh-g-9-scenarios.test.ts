/**
 * edh-g-9 (Commander group B/D, part 9, round edh-g-9): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names and wordings, design 6.10). Alice (p1) controls the card under test. Each group has its negative cases. CR cites are from memory: unverified.
 *
 *   CR 102.3, 701.9a, 121.1, 608.2c   "Each player on your team may discard a card, then each player who discarded a card this way draws a card." (Azra Bladeseeker)
 *   CR 122.1, 115.1, 115.3, 610.3      "When ~ enters, for each isolation counter on it, exile up to one target nonland permanent an opponent controls until ~ leaves the battlefield." (Quarantine Field)
 *   CR 603.2, 700.4, 508.1, 301.5      "Whenever an equipped creature you control other than ~ attacks or dies, you may attach all Equipment attached to that creature to ~." (Rhuk, Hexgold Nabber)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, answer, find, pass, put, scenario } from '../../m3/scenario';
import { attackWith, card, full, named, resolveAll, settle } from '../cmd3/helpers';

const zoneNames = (s: GameState, z: 'hand' | 'graveyard' | 'battlefield', p: string): string[] =>
  (z === 'battlefield' ? s.zones.battlefield.filter((id) => s.objects[id]!.controller === p) : s.zones[z][p]!).map((id) => s.objects[id]!.defId).filter((n) => n !== 'Plains').sort();

describe('CR 701.9a, 121.1, 608.2c, 102.3: "When this creature enters, each player on your team may discard a card, then each player who discarded a card this way draws a card."', () => {
  const SEER = card('Test Seer', 'Creature — Human', 'When this creature enters, each player on your team may discard a card, then each player who discarded a card this way draws a card.', ['1', '1'], '{1}{W}');
  const DECOY = card('Test Decoy', 'Sorcery', '', undefined, '{9}');
  const defs = [SEER, DECOY];
  const cast = (hand: string[]): GameState => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Seer', ...hand], battlefield: ['Plains', 'Plains'] } });
    return act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Seer', 'hand', 'p1') });
  };
  it('is full', () => expect(full(SEER)).toBe(true));
  it('you may discard a card, and then you draw a card', () => {
    let s = cast(['Test Decoy']);
    const before = s.zones.hand['p1']!.length;
    s = resolveAll(s, { yes: true });
    expect(zoneNames(s, 'graveyard', 'p1')).toEqual(['Test Decoy']);
    expect(s.zones.hand['p1']!.length).toBe(before); // one card discarded, one drawn (the creature spell left the hand when cast)
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Seer')).toBe(true);
  });
  it('negative: declining the discard draws nothing', () => {
    let s = cast(['Test Decoy']);
    const before = s.zones.hand['p1']!.length;
    s = resolveAll(s, { yes: false });
    expect(zoneNames(s, 'graveyard', 'p1')).toEqual([]);
    expect(s.zones.hand['p1']!.length).toBe(before);
  });
  it('negative: with no card in hand nothing is discarded, so nothing is drawn; an opponent never discards or draws', () => {
    let s = cast([]);
    const opp = s.zones.hand['p2']!.length;
    s = resolveAll(s, { yes: true });
    expect(s.zones.hand['p1']!.length).toBe(0);
    expect(s.zones.hand['p2']!.length).toBe(opp);
  });
});

describe('CR 603.2, 700.4, 508.1: "Whenever an equipped creature you control other than ~ attacks or dies, you may attach all Equipment attached to that creature to ~."', () => {
  const NAB = card('Test Nabber', 'Creature — Human', 'Whenever an equipped creature you control other than Test Nabber attacks or dies, you may attach all Equipment attached to that creature to Test Nabber.', ['2', '2'], '{1}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
  const WOLF = card('Test Wolf', 'Creature — Wolf', '', ['2', '2'], '{1}{G}');
  const BLADE = card('Test Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+0.\nEquip {2}', undefined, '{1}');
  const AXE = card('Test Axe', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {2}', undefined, '{1}');
  const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.', undefined, '{0}');
  const defs = [NAB, BEAR, WOLF, BLADE, AXE, DOOM];
  const setup = (opts: { equipBear?: boolean } = {}): { s: GameState; nab: ObjectId; bear: ObjectId; blade: ObjectId; axe: ObjectId } => {
    const s = scenario([], { defs, p1: { battlefield: ['Test Nabber', 'Test Bear', 'Test Blade', 'Test Axe'], hand: ['Test Doom'] } });
    const nab = named(s, 'Test Nabber')[0]!;
    const bear = named(s, 'Test Bear')[0]!;
    const blade = named(s, 'Test Blade')[0]!;
    const axe = named(s, 'Test Axe')[0]!;
    if (opts.equipBear !== false) { s.objects[blade]!.attachedTo = bear; s.objects[axe]!.attachedTo = bear; }
    return { s, nab, bear, blade, axe };
  };
  it('is full', () => expect(full(NAB)).toBe(true));
  it('the equipped creature attacks: all its Equipment move to the Nabber', () => {
    const { s: s0, nab, bear, blade, axe } = setup();
    let s = attackWith(s0, [bear]);
    s = resolveAll(s, { yes: true });
    expect(s.objects[blade]!.attachedTo).toBe(nab);
    expect(s.objects[axe]!.attachedTo).toBe(nab);
  });
  it('negative: declining the "may" leaves the Equipment where it is', () => {
    const { s: s0, bear, blade, axe } = setup();
    let s = attackWith(s0, [bear]);
    s = resolveAll(s, { yes: false });
    expect(s.objects[blade]!.attachedTo).toBe(bear);
    expect(s.objects[axe]!.attachedTo).toBe(bear);
  });
  it('negative: an unequipped creature attacking triggers nothing', () => {
    const { s: s0, bear, blade } = setup({ equipBear: false });
    let s = attackWith(s0, [bear]);
    s = resolveAll(s, { yes: true });
    expect(s.objects[blade]!.attachedTo).toBeUndefined();
  });
  it('negative: the Nabber itself attacking (equipped or not) does not trigger it', () => {
    const { s: s0, nab, blade } = setup({ equipBear: false });
    s0.objects[blade]!.attachedTo = nab;
    const s = attackWith(s0, [nab]);
    expect(s.zones.stack.length).toBe(0); // no trigger was put on the stack
    expect(s.pending?.kind === 'yesNo').toBe(false);
    expect(s.objects[blade]!.attachedTo).toBe(nab);
  });
  it('the equipped creature dies: its Equipment (as it was attached when it died) move to the Nabber', () => {
    const { s: s0, nab, bear, blade, axe } = setup();
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Doom', 'hand', 'p1') });
    s = settle(s, { targets: [{ kind: 'object', id: bear }] as never });
    s = resolveAll(s, { yes: true, targets: [{ kind: 'object', id: bear }] as never });
    expect(zoneNames(s, 'graveyard', 'p1')).toContain('Test Bear');
    expect(s.objects[blade]!.attachedTo).toBe(nab);
    expect(s.objects[axe]!.attachedTo).toBe(nab);
  });
  it('negative: only the Equipment that was attached to the creature that died moves; one attached to another creature stays there', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Nabber', 'Test Bear', 'Test Wolf', 'Test Blade', 'Test Axe'], hand: ['Test Doom'] } });
    const [bear, wolf, blade, axe, nab] = ['Test Bear', 'Test Wolf', 'Test Blade', 'Test Axe', 'Test Nabber'].map((n) => named(s0, n)[0]!);
    s0.objects[blade!]!.attachedTo = bear;
    s0.objects[axe!]!.attachedTo = wolf;
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Doom', 'hand', 'p1') });
    s = settle(s, { targets: [{ kind: 'object', id: bear! }] as never });
    s = resolveAll(s, { yes: true, targets: [{ kind: 'object', id: bear! }] as never });
    expect(s.objects[blade!]!.attachedTo).toBe(nab);
    expect(s.objects[axe!]!.attachedTo).toBe(wolf);
    const free = scenario([], { defs, p1: { battlefield: ['Test Nabber', 'Test Bear', 'Test Blade'], hand: ['Test Doom'] } });
    const fbear = named(free, 'Test Bear')[0]!;
    let t = act(free, { type: 'cast', player: 'p1', card: find(free, 'Test Doom', 'hand', 'p1') });
    t = settle(t, { targets: [{ kind: 'object', id: fbear }] as never });
    t = resolveAll(t, { yes: true, targets: [{ kind: 'object', id: fbear }] as never });
    expect(t.objects[named(t, 'Test Blade')[0]!]!.attachedTo).toBeUndefined(); // an unequipped creature dying triggers nothing
  });
});

import { cast as castX, drive as driveX, obj, passBoth, resolveAll as resolveX, card as card2 } from '../r3-cost/support';

describe('CR 122.1, 115.1, 115.3, 610.3: "When this enchantment enters, for each isolation counter on it, exile up to one target nonland permanent an opponent controls until this enchantment leaves the battlefield."', () => {
  const FIELD = card2('Test Field', 'Enchantment', 'This enchantment enters with X isolation counters on it.\nWhen this enchantment enters, for each isolation counter on it, exile up to one target nonland permanent an opponent controls until this enchantment leaves the battlefield.', '{X}{W}');
  const WARD = card2('Test Ward', 'Instant', 'Destroy target enchantment.', '{0}');
  const defs = [FIELD, WARD, card2('Test Rock', 'Artifact', '', '{0}'), card2('Test Cub', 'Creature — Bear', '', '{0}', ['2', '2']), card2('Test Vale', 'Land', '')];
  const start = () => scenario([], { p1: { hand: ['Test Field', 'Test Ward'], battlefield: ['Plains', 'Plains', 'Plains', 'Test Cub'] }, p2: { battlefield: ['Test Rock', 'Test Cub', 'Test Vale', 'Plains'] }, defs });
  const exiledNames = (s: GameState): string[] => s.zones.exile.map((id) => s.objects[id]!.defId).sort();
  const oppId = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === 'p2')!;
  it('is full', () => expect(full(FIELD)).toBe(true));
  it('with X = 2 two different nonland permanents of opponents can be exiled, until the enchantment leaves the battlefield', () => {
    let s = castX(start(), 'Test Field', { x: [2] });
    s = driveX(passBoth(s), { targets: [[obj(oppId(s, 'Test Rock')), obj(oppId(s, 'Test Cub'))]] });
    s = resolveX(s);
    expect(exiledNames(s)).toEqual(['Test Cub', 'Test Rock']);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Field')).toBe(true);
    s = castX(s, 'Test Ward', { targets: [[obj(s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Field')!)]] });
    s = resolveX(s);
    expect(exiledNames(s)).toEqual([]);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && s.objects[id]!.defId !== 'Plains').map((id) => s.objects[id]!.defId).sort()).toEqual(['Test Cub', 'Test Rock', 'Test Vale']);
  });
  it('negative: with X = 1 only one target can be chosen; with X = 0 the trigger has no target and exiles nothing', () => {
    const s1 = castX(start(), 'Test Field', { x: [1] });
    const p = passBoth(s1).pending as unknown as { kind: string; max?: number; specs?: { max: number }[] } | undefined;
    expect(p?.kind).toBe('chooseTargets');
    expect(() => driveX(passBoth(s1), { targets: [[obj(oppId(s1, 'Test Rock')), obj(oppId(s1, 'Test Cub'))]] })).toThrow(); // one counter, one target at most (CR 601.2c)
    const s = resolveX(driveX(passBoth(s1), { targets: [[obj(oppId(s1, 'Test Rock'))]] }));
    expect(exiledNames(s)).toEqual(['Test Rock']);
    const z = resolveX(castX(start(), 'Test Field', { x: [0] }));
    expect(exiledNames(z)).toEqual([]);
  });
  it('negative: your own permanents and lands are never offered', () => {
    const s0 = castX(start(), 'Test Field', { x: [2] });
    const s = passBoth(s0);
    const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').map((id) => id);
    const pend = s.pending as unknown as { kind: string; specs?: { legal?: ObjectId[]; options?: ObjectId[] }[]; legal?: ObjectId[] };
    expect(pend.kind).toBe('chooseTargets');
    const offered = JSON.stringify(pend);
    for (const id of mine) expect(offered.includes(`"${id}"`)).toBe(false);
    expect(offered.includes(`"${s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Vale')!}"`)).toBe(false);
  });
});
