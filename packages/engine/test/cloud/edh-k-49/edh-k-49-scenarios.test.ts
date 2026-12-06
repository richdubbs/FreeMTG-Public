/**
 * Round edh-k-49 (Commander group E, worker K=4): the new reading played through the engine with synthetic cards (invented names, design 6.10), each test named after the rule it checks,
 * with its negative case. CR cites from memory, unverified.
 *
 *   CR 707.10c, 115.1, 601.2c, 118.1, 608.2d  "Whenever you cast a noncreature spell that targets only ~, you may choose any number of other creatures that spell could target and pay {2} for
 *                                             each of those creatures. If you do, for each of those creatures, copy that spell. The copy targets that creature." (Feather, Radiant Arbiter)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { pt } from '../cmd3/helpers';
import { act, card, drive, find, full, named, obj, passBoth, resolveAll, scenario } from '../r3-cost/support';

const MAGE = card('Test Plume Mage', 'Creature — Bird Wizard', 'Whenever you cast a noncreature spell that targets only ~, you may choose any number of other creatures that spell could target and pay {2} for each of those creatures. If you do, for each of those creatures, copy that spell. The copy targets that creature.', '{0}', ['1', '1']);
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const SHROUDED = card('Test Veiled Bear', 'Creature — Bear', 'Hexproof', '{0}', ['2', '2']);
const BOOST = card('Test Boost', 'Instant', 'Target creature gets +1/+1 until end of turn.', '{0}');
const DEFS = [MAGE, BEAR, SHROUDED, BOOST];

const power = (s: GameState, id: ObjectId): number => Number(pt(s, id).split('/')[0]);
const setup = (lands: number, opp: string[] = []): GameState =>
  scenario([], { defs: DEFS, p1: { battlefield: ['Test Plume Mage', 'Test Bear', 'Test Bear', ...Array(lands).fill('Plains')], hand: ['Test Boost'] }, p2: { battlefield: opp } });
const cast = (s: GameState, target: ObjectId, objects: ObjectId[][] = [], yes: boolean[] = [true]): GameState =>
  resolveAll(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Boost', 'hand', 'p1') }), { targets: [[obj(target)]] }), { objects, yes });
const mage = (s: GameState): ObjectId => named(s, 'Test Plume Mage')[0]!;
const bears = (s: GameState): ObjectId[] => named(s, 'Test Bear');

describe('"you may choose any number of other creatures that spell could target and pay {2} for each of those creatures" (CR 707.10c, 118.1, 608.2d)', () => {
  it('the synthetic card is automated', () => expect(full(MAGE)).toBe(true));
  it('two creatures chosen, {4} paid: the spell and two copies each give +1/+1 to their own creature', () => {
    const s0 = setup(4);
    const s = cast(s0, mage(s0), [bears(s0)]);
    expect(power(s, mage(s))).toBe(2);
    for (const b of bears(s)) expect(power(s, b)).toBe(3);
    expect(s.zones.stack).toHaveLength(0);
  });
  it('negative (CR 118.1): chosen two but only {2} available: the payment is refused, no copy at all, only the original resolves', () => {
    const s0 = setup(2);
    const s = cast(s0, mage(s0), [bears(s0)]);
    expect(power(s, mage(s))).toBe(2);
    for (const b of bears(s)) expect(power(s, b)).toBe(2);
  });
  it('one creature chosen costs {2}: one copy, the other creature gets none', () => {
    const s0 = setup(4);
    const s = cast(s0, mage(s0), [[bears(s0)[0]!]]);
    expect(power(s, mage(s))).toBe(2);
    expect(power(s, bears(s)[0]!)).toBe(3);
    expect(power(s, bears(s)[1]!)).toBe(2);
  });
  it('negative: none chosen, nothing paid and no copy', () => {
    const s0 = setup(4);
    const s = cast(s0, mage(s0), [[]]);
    expect(power(s, mage(s))).toBe(2);
    for (const b of bears(s)) expect(power(s, b)).toBe(2);
  });
  it('negative (CR 115.1, 702.11): an opponent\'s hexproof creature is a creature the spell could not target: it is not offered', () => {
    const s0 = setup(4, ['Test Veiled Bear']);
    const veiled = named(s0, 'Test Veiled Bear')[0]!;
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Boost', 'hand', 'p1') }), { targets: [[obj(mage(s0))]] });
    s = passBoth(s);
    const offered = (s.pending as { options?: ObjectId[] } | null)?.options ?? [];
    expect(offered).not.toContain(veiled);
    expect(offered).not.toContain(mage(s0));
    expect(offered).toEqual(expect.arrayContaining(bears(s0)));
  });
  it('negative (CR 603.2): a spell that targets another creature than the Mage does not trigger it', () => {
    const s0 = setup(4);
    const s = cast(s0, bears(s0)[0]!, [bears(s0)], [true]);
    expect(power(s, bears(s)[0]!)).toBe(3);
    expect(power(s, bears(s)[1]!)).toBe(2);
    expect(power(s, mage(s))).toBe(1);
  });
});
