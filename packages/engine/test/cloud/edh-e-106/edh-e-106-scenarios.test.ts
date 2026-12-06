/**
 * Commander effort (group E), round edh-e-106 (code edhe106): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, design 6.10): the group of "each friend" / "each foe" doing something with creatures of their own (eff.edhe106.*) and a group of players putting counters
 * (effects/handlers/counters.ts, `putCounters.by` a group). Each test is named after the rule it checks, with its negative case. CR cites from the Comprehensive Rules of 2026-09-25.
 */
import { describe, expect, it } from 'vitest';
import { card, find, full } from '../r4-cost/support';
import type { GameState } from '../../../src/index';
import { act as mpAct, answer, mpScenario } from '../../m12/rules/helpers';

type Roles = Record<string, 'friend' | 'foe'>;
/** Resolve a four-player stack: each "choose friend or foe" prompt (it names the player it is for) is answered from `roles`; a choice of objects takes the LAST option unless `pick` says otherwise. */
function resolve(s0: GameState, roles: Roles, pick?: (s: GameState, options: string[]) => string[]): GameState {
  let s = s0;
  for (let i = 0; i < 300 && (s.zones.stack.length > 0 || (s.pending != null && s.pending.kind !== 'priority')); i++) {
    const p = s.pending!;
    if (p.kind === 'priority') { s = mpAct(s, { type: 'pass', player: p.player }); continue; }
    if (p.kind === 'chooseOption') {
      const who = Object.keys(roles).find((n) => p.prompt.includes(`(for ${n})`));
      const want = who === undefined ? undefined : roles[who];
      s = answer(s, { kind: 'chooseOption', ids: [(p.options.find((o) => o.label === want) ?? p.options[0]!).id] });
      continue;
    }
    if (p.kind === 'chooseObjects') { s = answer(s, { kind: 'chooseObjects', ids: pick !== undefined ? pick(s, p.options) : p.options.slice(-Math.max(p.min, 1)) }); continue; }
    if (p.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes: true }); continue; }
    if (p.kind === 'order') { s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) }); continue; }
    throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
const onBf = (s: GameState, p: string, name: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p);
const inHand = (s: GameState, p: string, name: string): string[] => s.zones.hand[p]!.filter((id) => s.objects[id]!.defId === name);
const plus = (s: GameState, id: string): number => s.objects[id]!.counters['+1/+1'] ?? 0;

describe('CR 608.2d, 101.4, 707.2, 111.1: "For each player, choose friend or foe. Each friend creates a token that\'s a copy of a creature they control. Each foe returns a creature they control to its owner\'s hand." (eff.edhe106.eachFriend.copyOwn, eachFoe.returnsOwnToHand; rulings 2018-06-08)', () => {
  const JUDGE = card('Test Verdict', 'Sorcery', 'For each player, choose friend or foe. Each friend creates a token that\'s a copy of a creature they control. Each foe returns a creature they control to its owner\'s hand.', '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['4', '4']);
  const defs = [JUDGE, BEAR, OGRE];
  const board = (): GameState => mpScenario({ defs, zones: {
    p1: { hand: ['Test Verdict'], battlefield: ['Test Bear', 'Test Ogre'] },
    p2: { battlefield: ['Test Bear', 'Test Ogre'] },
    p3: { battlefield: [] },
    p4: { battlefield: ['Test Bear'] },
  } });
  const play = (roles: Roles, pick?: (s: GameState, o: string[]) => string[]): GameState => { const s0 = board(); return resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Verdict', 'hand', 'p1') }), roles, pick); };
  it('is full', () => expect(full(JUDGE)).toBe(true));
  it('each friend gets a token copy of a creature of their own choice that they control (the one chosen, under their control); each foe returns a chosen creature of their own to its owner\'s hand', () => {
    const ogre = (s: GameState, o: string[]): string[] => [o.find((id) => s.objects[id]!.defId === 'Test Ogre') ?? o[0]!];
    const s = play({ Alice: 'friend', Bob: 'foe', Carol: 'foe', Dan: 'friend' }, ogre);
    const defsOf = (p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.objects[id]!.defId.replace(/^copy:(.*):[0-9a-f]+$/, 'copy of $1')).sort();
    expect(defsOf('p1')).toEqual(['Test Bear', 'Test Ogre', 'copy of Test Ogre']); // the Ogre was chosen: its token copy joins the Bear
    expect(defsOf('p4')).toEqual(['Test Bear', 'copy of Test Bear']); // Dan, a friend: his only creature and its copy
    expect(onBf(s, 'p2', 'Test Ogre').length + onBf(s, 'p2', 'Test Bear').length).toBe(1); // Bob, a foe, returned the Ogre he chose
    expect(inHand(s, 'p2', 'Test Ogre').length).toBe(1);
    expect(inHand(s, 'p2', 'Test Bear')).toEqual([]);
  });
  it('negative: a player with no creature does nothing either way (nothing to copy or return); a friend\'s copy never copies an opponent\'s creature; a friend returns nothing', () => {
    const s = play({ Alice: 'foe', Bob: 'friend', Carol: 'friend', Dan: 'foe' });
    expect(onBf(s, 'p3', 'Test Bear')).toEqual([]);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p3')).toEqual([]); // Carol is a friend with nothing to copy
    expect(onBf(s, 'p4', 'Test Bear')).toEqual([]); // Dan, a foe, returned his only creature
    expect(inHand(s, 'p4', 'Test Bear').length).toBe(1);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2').length).toBe(3); // Bob, a friend: two creatures and one copy
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').length).toBe(1); // Alice, a foe, returned one of her two
  });
});

describe('CR 608.2d, 101.4, 122.1, 122.6, 701.26a: "For each player, choose friend or foe. Each friend puts a +1/+1 counter on each creature they control. Each foe chooses one untapped creature they control, then taps the rest." (eff.edhp19.counters.putAll.theyControl by a group, eff.edhe106.eachFoe.chooseUntappedTapRest)', () => {
  const SANCTION = card('Test Edict', 'Sorcery', 'For each player, choose friend or foe. Each friend puts a +1/+1 counter on each creature they control. Each foe chooses one untapped creature they control, then taps the rest.', '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}', ['4', '4']);
  const defs = [SANCTION, BEAR, OGRE];
  const board = (): GameState => mpScenario({ defs, zones: {
    p1: { hand: ['Test Edict'], battlefield: ['Test Bear', 'Test Bear'] },
    p2: { battlefield: ['Test Bear', 'Test Ogre', { name: 'Test Bear', tapped: true }] },
    p3: { battlefield: ['Test Ogre'] },
    p4: { battlefield: [{ name: 'Test Bear', tapped: true }, { name: 'Test Ogre', tapped: true }] },
  } });
  const play = (roles: Roles, pick?: (s: GameState, o: string[]) => string[]): GameState => { const s0 = board(); return resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Edict', 'hand', 'p1') }), roles, pick); };
  const mine = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p);
  it('is full', () => expect(full(SANCTION)).toBe(true));
  it('each friend puts a counter on each creature THEY control, none on the others\' (a friend with no creature puts none)', () => {
    const s = play({ Alice: 'friend', Bob: 'foe', Carol: 'friend', Dan: 'foe' });
    for (const id of mine(s, 'p1')) expect(plus(s, id), id).toBe(1);
    for (const id of mine(s, 'p3')) expect(plus(s, id), id).toBe(1);
    for (const id of [...mine(s, 'p2'), ...mine(s, 'p4')]) expect(plus(s, id), id).toBe(0);
  });
  it('each foe keeps one untapped creature of their own choice untapped and taps the rest; creatures already tapped stay tapped; a friend\'s creatures are not tapped', () => {
    const ogre = (s: GameState, o: string[]): string[] => [o.find((id) => s.objects[id]!.defId === 'Test Ogre') ?? o[0]!];
    const s = play({ Alice: 'friend', Bob: 'foe', Carol: 'foe', Dan: 'friend' }, ogre);
    const untapped = (p: string): string[] => mine(s, p).filter((id) => !s.objects[id]!.tapped);
    expect(untapped('p2').map((id) => s.objects[id]!.defId)).toEqual(['Test Ogre']); // Bob chose the Ogre; his untapped Bear is tapped now
    expect(untapped('p3').length).toBe(1); // Carol's only creature is the one she keeps untapped
    expect(untapped('p1').length).toBe(2); // Alice, a friend, taps nothing
    expect(mine(s, 'p4').every((id) => s.objects[id]!.tapped)).toBe(true);
  });
  it('negative: a foe whose creatures are all tapped has no untapped creature to keep: nothing changes for them (the rest stay tapped), and their creatures get no counters', () => {
    const s = play({ Alice: 'friend', Bob: 'friend', Carol: 'friend', Dan: 'foe' });
    expect(mine(s, 'p4').every((id) => s.objects[id]!.tapped && plus(s, id) === 0)).toBe(true);
    expect(mine(s, 'p2').every((id) => plus(s, id) === 1)).toBe(true);
    expect(mine(s, 'p2').filter((id) => !s.objects[id]!.tapped).length).toBe(2);
  });
});

describe('CR 122.1, 122.6, 101.4, 608.2d: "Each opponent puts a +1/+1 counter on each creature they control." (a group of players puts counters, once for each of them, on their own creatures)', () => {
  const BLESS = card('Test Boon', 'Sorcery', 'Each opponent puts a +1/+1 counter on each creature they control.', '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}', ['2', '2']);
  const defs = [BLESS, BEAR];
  const board = (): GameState => mpScenario({ defs, zones: {
    p1: { hand: ['Test Boon'], battlefield: ['Test Bear'] },
    p2: { battlefield: ['Test Bear', 'Test Bear'] },
    p3: { battlefield: ['Test Bear'] },
    p4: { battlefield: [] },
  } });
  it('is full', () => expect(full(BLESS)).toBe(true));
  it('every opponent puts one on each creature they control (three players: a different number of creatures each); your own creatures get none', () => {
    const s0 = board();
    const s = resolve(mpAct(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Boon', 'hand', 'p1') }), {});
    const of = (p: string): number[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => plus(s, id));
    expect(of('p1')).toEqual([0]);
    expect(of('p2')).toEqual([1, 1]);
    expect(of('p3')).toEqual([1]);
    expect(of('p4')).toEqual([]);
  });
});

describe('review of edh-e-106 (fail closed): a group putting counters on a set chosen for the whole group is not a reading', () => {
  it('"Each opponent puts a +1/+1 counter on a creature they control." is not fully automated (the earlier choice is pooled, so each opponent would put on all of it)', () => {
    expect(full(card('Test Boon Two', 'Sorcery', 'Each opponent puts a +1/+1 counter on a creature they control.', '{0}'))).toBe(false);
  });
});
