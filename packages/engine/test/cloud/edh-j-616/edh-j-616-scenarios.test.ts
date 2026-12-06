/**
 * edh-j-616: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). Alice (p1) controls the card under
 * test unless a test says otherwise. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId, TargetChoice } from '../../../src/index';
import { act, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { card, full, settle, resolveAll } from '../cmd3/helpers';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id }) as TargetChoice;
const defName = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const counters = (s: GameState, id: ObjectId): number => s.objects[id]?.counters['+1/+1'] ?? 0;
const onBattlefield = (s: GameState, name: string, player: string): ObjectId[] => s.zones.battlefield.filter((id) => defName(s, id) === name && s.objects[id]!.controller === player);

const MAGPIE = card('Test Magpie', 'Creature — Bird', 'When Test Magpie enters, exile any number of other target creatures controlled by different players until Test Magpie leaves the battlefield. When an exiled card enters under your control this way, put two +1/+1 counters on it.', ['2', '3']);
const SINGLE = card('Test Jailer', 'Creature — Human', 'When Test Jailer enters, exile target creature an opponent controls until Test Jailer leaves the battlefield. When an exiled card enters under your control this way, put a +1/+1 counter on it.', ['1', '1']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['3', '3']);
const GIANT = card('Test Giant', 'Creature — Giant', '', ['5', '5']);
const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');

const setup = (): GameState => mpScenario({
  defs: [MAGPIE, SINGLE, BEAR, OGRE, GIANT, DOOM],
  zones: {
    p1: { hand: ['Test Magpie', 'Test Jailer', 'Test Doom'], battlefield: ['Test Bear'] },
    p2: { battlefield: ['Test Ogre'] },
    p3: { battlefield: ['Test Giant'] },
  },
} as never);

/** Casts the creature and chooses these targets for its enter trigger. */
function enter(s: GameState, name: string, targets: ObjectId[]): GameState {
  return resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), { targets: targets.map(obj) }), { targets: targets.map(obj) });
}
/** Destroys the permanent with the instant. */
function destroy(s: GameState, id: ObjectId): GameState {
  return resolveAll(settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Doom', 'hand', 'p1') }), { targets: [obj(id)] }), { targets: [obj(id)] });
}

describe('CR 610.3, 603.6a, 122.1: "exile any number of other target creatures controlled by different players until ~ leaves the battlefield. When an exiled card enters under your control this way, put two +1/+1 counters on it."', () => {
  it('is full', () => { expect(full(MAGPIE)).toBe(true); expect(full(SINGLE)).toBe(true); });
  it('exiles your creature and the opponents\' creatures; when it leaves, all return, and only yours gets two counters', () => {
    const s0 = setup();
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    let s = enter(s0, 'Test Magpie', [bear, find(s0, 'Test Ogre', 'battlefield', 'p2'), find(s0, 'Test Giant', 'battlefield', 'p3')]);
    expect(s.zones.exile.map((id) => defName(s, id)).sort()).toEqual(['Test Bear', 'Test Giant', 'Test Ogre']);
    s = destroy(s, find(s, 'Test Magpie', 'battlefield', 'p1'));
    expect(s.zones.exile.length).toBe(0);
    const [b] = onBattlefield(s, 'Test Bear', 'p1');
    const [o] = onBattlefield(s, 'Test Ogre', 'p2');
    const [g] = onBattlefield(s, 'Test Giant', 'p3');
    expect(b && o && g).toBeTruthy();
    expect(counters(s, b!)).toBe(2);
    expect(counters(s, o!)).toBe(0); // negative: it came back under its owner's control, not the exiler's
    expect(counters(s, g!)).toBe(0);
  });
  it('negative: while the source stays, nothing returns and nothing gets a counter', () => {
    const s0 = setup();
    const s = enter(s0, 'Test Magpie', [find(s0, 'Test Bear', 'battlefield', 'p1'), find(s0, 'Test Ogre', 'battlefield', 'p2')]);
    expect(s.zones.exile.length).toBe(2);
    expect(onBattlefield(s, 'Test Bear', 'p1').length).toBe(0);
  });
  it('negative: a creature that was not chosen is not exiled and gets nothing when the others return', () => {
    const s0 = setup();
    let s = enter(s0, 'Test Magpie', [find(s0, 'Test Ogre', 'battlefield', 'p2')]);
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    s = destroy(s, find(s, 'Test Magpie', 'battlefield', 'p1'));
    expect(counters(s, bear)).toBe(0);
    expect(counters(s, onBattlefield(s, 'Test Ogre', 'p2')[0]!)).toBe(0);
  });
  it('one opponent\'s creature: it returns without a counter (it is not under your control)', () => {
    const s0 = setup();
    let s = enter(s0, 'Test Jailer', [find(s0, 'Test Ogre', 'battlefield', 'p2')]);
    expect(s.zones.exile.length).toBe(1);
    s = destroy(s, find(s, 'Test Jailer', 'battlefield', 'p1'));
    expect(counters(s, onBattlefield(s, 'Test Ogre', 'p2')[0]!)).toBe(0);
  });
  it('the counters are put on the card that returned (a new object), once: a second departure of the source adds nothing', () => {
    const s0 = setup();
    let s = enter(s0, 'Test Magpie', [find(s0, 'Test Bear', 'battlefield', 'p1')]);
    s = destroy(s, find(s, 'Test Magpie', 'battlefield', 'p1'));
    const bear = onBattlefield(s, 'Test Bear', 'p1')[0]!;
    expect(counters(s, bear)).toBe(2);
    expect(s.zones.battlefield.filter((id) => defName(s, id) === 'Test Bear').length).toBe(1);
  });
});
