/**
 * Commander worker K=2, round edh-k-12: the round's cards played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Alice (p1) is the active player of turn 1, Bob (p2) the other player. CR cites are from memory: unverified.
 *
 *   CR 608.2c, 608.2d, 122.1, 603.4   "choose four nonenchantment permanents you don't control and put an aim counter on each of them" / "if two or more permanents you
 *   don't control have an aim counter on them, destroy one of those permanents at random" (Haphazard Bombardment)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { card, cast, drive, find, full, legal, resolveAll, scenario } from '../r3-cost/support';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers } from '../../m4/helpers';
import { pass } from '../../m3/scenario';

/** Pass priority to a state (nobody attacks: an attack declaration is answered with none). */
function advance(s0: GameState, done: (s: GameState) => boolean, what: string): GameState {
  let s = s0;
  for (let i = 0; i < 80 && !done(s); i++) {
    if (s.pending?.kind === 'declareAttackers') s = declareAttackers(s, []);
    else if (s.pending?.kind === 'priority') s = pass(s);
    else throw new Error(`${what}: ${s.pending?.kind}`);
  }
  if (!done(s)) throw new Error(`never reached ${what}`);
  return s;
}

const AIM = card('Test Aim Hex', 'Enchantment', 'When this enchantment enters, choose four nonenchantment permanents you don\'t control and put an aim counter on each of them.\nAt the beginning of your end step, if two or more permanents you don\'t control have an aim counter on them, destroy one of those permanents at random.', '{0}');
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const RING = card('Test Odd Ring', 'Enchantment', '', '{0}');
const IDOL = card('Test Gold Idol', 'Artifact', '', '{0}');
const defs = [AIM, BEAR, RING, IDOL];
const aim = (s: GameState, name: string, p: 'p1' | 'p2'): number => s.objects[find(s, name, 'battlefield', p)]!.counters['aim'] ?? 0;
const onBattlefield = (s: GameState, name: string, p: 'p1' | 'p2'): boolean => s.zones.battlefield.some((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p);
const mk = (p1: string[], p2: string[]) => scenario([], { p1: { hand: ['Test Aim Hex'], battlefield: p1 }, p2: { battlefield: p2 }, defs } as never);

describe('Haphazard Bombardment: "choose four nonenchantment permanents you don\'t control and put an aim counter on each of them" (CR 608.2d, 122.1)', () => {
  it('is automated', () => expect(full(AIM)).toBe(true));
  it('puts an aim counter on each of the four chosen; an enchantment, and a permanent of the caster, are not offered', () => {
    const s0 = mk(['Test Plain Bear'], ['Test Plain Bear', 'Test Plain Bear', 'Test Gold Idol', 'Test Gold Idol', 'Test Plain Bear', 'Test Odd Ring']);
    let s = cast(s0, 'Test Aim Hex');
    s = passUntil(s, (x) => x.pending?.kind === 'chooseObjects', 'choose');
    const p = s.pending as unknown as { options: string[]; min: number; max: number };
    expect([p.min, p.max]).toEqual([4, 4]);
    expect(p.options).not.toContain(find(s0, 'Test Odd Ring', 'battlefield', 'p2')); // an enchantment
    expect(p.options.every((id) => s.objects[id]!.controller === 'p2')).toBe(true); // none of Alice's own
    const mine = find(s0, 'Test Plain Bear', 'battlefield', 'p1');
    expect(p.options).not.toContain(mine);
    s = drive(s);
    const counted = s.zones.battlefield.filter((id) => (s.objects[id]!.counters['aim'] ?? 0) === 1);
    expect(counted).toHaveLength(4);
    expect(s.objects[mine]!.counters['aim'] ?? 0).toBe(0);
  });
  it('with fewer than four permanents to choose from, all of them get a counter', () => {
    const s0 = mk([], ['Test Gold Idol', 'Test Plain Bear']);
    let s = cast(s0, 'Test Aim Hex');
    s = resolveAll(s);
    expect(aim(s, 'Test Gold Idol', 'p2')).toBe(1);
    expect(aim(s, 'Test Plain Bear', 'p2')).toBe(1);
  });
});

describe('Haphazard Bombardment: "if two or more permanents you don\'t control have an aim counter on them, destroy one of those permanents at random" (CR 603.4, 608.2d)', () => {
  const endStep = (s: GameState): GameState => resolveAll(advance(s, (x) => x.turn.step === 'end' && x.pending?.kind === 'priority', 'end step'));
  const withCounters = (names: string[], counters: Record<string, number>, mineCounter = false): GameState => {
    const s0 = scenario([], { p1: { battlefield: ['Test Aim Hex', 'Test Plain Bear'] }, p2: { battlefield: names }, defs } as never);
    const s = structuredClone(s0) as GameState;
    for (const id of s.zones.battlefield) {
      const o = s.objects[id]!;
      if (o.controller === 'p2' && counters[o.defId] !== undefined) o.counters = { ...o.counters, aim: counters[o.defId]! };
      if (mineCounter && o.controller === 'p1' && o.defId === 'Test Plain Bear') o.counters = { ...o.counters, aim: 1 };
    }
    return s;
  };
  it('two permanents with aim counters: exactly one of them is destroyed at the beginning of the end step', () => {
    const s = endStep(withCounters(['Test Gold Idol', 'Test Plain Bear'], { 'Test Gold Idol': 1, 'Test Plain Bear': 1 }));
    const gone = ['Test Gold Idol', 'Test Plain Bear'].filter((n) => !onBattlefield(s, n, 'p2'));
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && (s.objects[id]!.counters['aim'] ?? 0) === 1)).toHaveLength(1);
    expect(gone).toHaveLength(1);
  });
  it('negative: only one permanent with an aim counter is no trigger; neither is a counter on a permanent the caster controls', () => {
    const one = endStep(withCounters(['Test Gold Idol', 'Test Plain Bear'], { 'Test Gold Idol': 1 }));
    expect(onBattlefield(one, 'Test Gold Idol', 'p2')).toBe(true);
    const mineToo = endStep(withCounters(['Test Gold Idol', 'Test Plain Bear'], { 'Test Gold Idol': 1 }, true));
    expect(onBattlefield(mineToo, 'Test Gold Idol', 'p2')).toBe(true);
    expect(onBattlefield(mineToo, 'Test Plain Bear', 'p1')).toBe(true);
  });
});

describe('Mirror Match: "For each creature attacking you or a planeswalker you control, create a token that\'s a copy of that creature and that\'s blocking that creature. Exile those tokens at end of combat." (CR 506.3e, 509.3a, 707.2, 111.1)', () => {
  const MIRROR = card('Test Mirror Wall', 'Instant', 'Cast this spell only during the declare blockers step.\nFor each creature attacking you or a planeswalker you control, create a token that\'s a copy of that creature and that\'s blocking that creature. Exile those tokens at end of combat.', '{0}');
  const BRUTE = card('Test Big Brute', 'Creature — Ogre', '', '{0}', ['3', '5']);
  const WISP = card('Test Wisp', 'Creature — Spirit', 'Flying', '{0}', ['2', '2']);
  const DUMMY = card('Test Idle Dummy', 'Creature — Wall', '', '{0}', ['0', '1']);
  const defs2 = [MIRROR, BRUTE, WISP, DUMMY];
  it('is automated', () => expect(full(MIRROR)).toBe(true));
  const toBlockers = (attackers: string[], hand = ['Test Mirror Wall']) => {
    const s0 = scenario([], { p1: { battlefield: attackers }, p2: { hand, battlefield: ['Test Idle Dummy'] }, defs: defs2 } as never);
    let s = declareAttackers(toDeclareAttackers(s0), attackers.map((n) => [find(s0, n, 'battlefield', 'p1')] as [string]));
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers', 'blockers');
    s = declareBlockers(s, []);
    s = passUntil(s, (x) => x.turn.step === 'declareBlockers' && x.pending?.kind === 'priority', 'declare blockers step');
    return pass(s); // Alice (active) passes: Bob has priority
  };
  it('each attacker gets a blocking token copy; the tokens fight and are exiled at end of combat', () => {
    let s = toBlockers(['Test Big Brute', 'Test Wisp']);
    s = cast(s, 'Test Mirror Wall', {}, 'p2');
    s = resolveAll(s);
    const tokens = s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p2');
    expect(tokens).toHaveLength(2);
    expect(tokens.map((id) => s.defs[s.objects[id]!.defId]!.name).sort()).toEqual(['Test Big Brute', 'Test Wisp'].sort());
    const attackers = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
    expect(attackers).toHaveLength(2);
    s = passUntil(s, (x) => x.turn.step === 'combatDamage' || x.turn.step === 'endCombat', 'damage');
    s = passUntil(s, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority', 'main 2');
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token')).toHaveLength(0); // exiled (or dead) by the end of combat
    expect(life(s, 'p2')).toBe(20); // the attackers were blocked: no damage to Bob
    expect(s.objects[find(s, 'Test Big Brute', 'battlefield', 'p1')]!.damage).toBe(3); // by the blocking copy
  });
  it('negative: the spell can be cast only during the declare blockers step (not in the main phase)', () => {
    const none = scenario([], { p1: { battlefield: ['Test Big Brute'] }, p2: { hand: ['Test Mirror Wall'] }, defs: defs2 } as never);
    const t = passUntil(none, (x) => x.turn.step === 'main1' && x.pending?.kind === 'priority', 'main');
    expect(legalCast(t)).toBe(false); // only during the declare blockers step
  });
});
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
const legalCast = (s: GameState): boolean => legal(s, 'p2', 'cast').length > 0;
