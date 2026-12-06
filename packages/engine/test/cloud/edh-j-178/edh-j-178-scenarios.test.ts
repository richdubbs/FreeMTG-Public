/**
 * Round edh-j-178: the behaviour it added, played through the engine with synthetic cards (invented names, the printed wording of the real card), in four-player games.
 *
 *   CR 405.1, 603.2, 603.4, 115.7,     Grip of Chaos: "Whenever a spell or ability is put onto the stack, if it has a single target, reselect its target at random."
 *   115.9a, 608.2d                     (unverified rules cites; no ruling text available): a spell or an activated ability with exactly one target gets a random legal target
 *                                      (its current one included); a spell with two targets or none is left alone; the trigger itself has no target, so it does not loop.
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities } from '../../../src/rules/abilities';
import { type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, find as mfind, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';

const SEEDS = Array.from({ length: 30 }, (_, i) => `edhj178-${i}`);
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const P = (id: PlayerId) => ({ kind: 'player' as const, id });
type T = { kind: 'player' | 'object'; id: string };
function settle(s0: GameState, targets: T[][] = []): GameState {
  let s = s0;
  for (let g = 0; g < 40 && s.pending && s.pending.kind !== 'priority'; g++) {
    const p = s.pending as unknown as { kind: string; prompt: string };
    if (p.kind === 'payCost') s = manswer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = manswer(s, { kind: 'chooseTargets', targets: targets.shift() ?? [] } as DecisionAnswer);
    else if (p.kind === 'yesNo') s = manswer(s, { kind: 'yesNo', yes: true });
    else if (p.kind === 'order') s = manswer(s, { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) } as DecisionAnswer);
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
  }
  return s;
}
function resolveAll(s0: GameState): GameState {
  let s = settle(s0);
  for (let g = 0; g < 60 && s.zones.stack.length > 0; g++) s = settle(mpass(s));
  return s;
}
const lives = (s: GameState) => Object.fromEntries((['p1', 'p2', 'p3', 'p4'] as PlayerId[]).map((p) => [p, lifeOf(s, p)]));

const GRIP = card('Test Grip', 'Enchantment', 'Whenever a spell or ability is put onto the stack, if it has a single target, reselect its target at random.');
const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.', undefined, '{0}');
const TWIN = card('Test Twin Bolt', 'Instant', 'Test Twin Bolt deals 1 damage to each of two targets.', undefined, '{0}');
const PINGER = card('Test Pinger', 'Artifact', '{T}: Test Pinger deals 2 damage to any target.');
const DRAW = card('Test Study', 'Instant', 'Draw a card.', undefined, '{0}');
const DEFS = [GRIP, BOLT, TWIN, PINGER, DRAW];

describe('CR 405.1, 115.7: Grip of Chaos (reselect the one target of a spell or ability at random)', () => {
  it('compiles full', () => expect(full(GRIP)).toBe(true));

  it('a spell with a single target hits a random legal target; every player is picked on some seed', () => {
    const hit = new Set<string>();
    for (const seed of SEEDS) {
      const s0 = mpScenario({ defs: DEFS, seed, zones: { p1: { battlefield: ['Test Grip'] }, p2: { hand: ['Test Bolt'] } } });
      let s = mpass(s0);
      const before = lives(s);
      s = settle(mact(s, { type: 'cast', player: 'p2', card: mfind(s, 'Test Bolt', 'hand', 'p2') }), [[P('p1')]]);
      s = resolveAll(s);
      const lost = (['p1', 'p2', 'p3', 'p4'] as PlayerId[]).filter((p) => lifeOf(s, p) < before[p]!);
      expect(lost.length, seed).toBe(1);
      expect(before[lost[0]!]! - lifeOf(s, lost[0]!), seed).toBe(3);
      hit.add(lost[0]!);
    }
    expect([...hit].sort()).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it('an activated ability with a single target is reselected too', () => {
    const hit = new Set<string>();
    for (const seed of SEEDS) {
      const s0 = mpScenario({ defs: DEFS, seed, zones: { p1: { battlefield: ['Test Grip'] }, p2: { battlefield: ['Test Pinger'] } } });
      let s = mpass(s0);
      const before = lives(s);
      const pinger = s.zones.battlefield.find((id) => s.objects[id]!.defId === PINGER.id) as ObjectId;
      s = settle(mact(s, { type: 'activate', player: 'p2', source: pinger, ability: activatedAbilities(s, s.objects[pinger]!)[0]!.key } as never), [[P('p1')]]);
      s = resolveAll(s);
      const lost = (['p1', 'p2', 'p3', 'p4'] as PlayerId[]).filter((p) => lifeOf(s, p) < before[p]!);
      expect(lost.length, seed).toBe(1);
      expect(before[lost[0]!]! - lifeOf(s, lost[0]!), seed).toBe(2);
      hit.add(lost[0]!);
    }
    expect(hit.size).toBeGreaterThanOrEqual(3);
  });

  it('negative: a spell with two targets is left alone', () => {
    for (const seed of SEEDS.slice(0, 8)) {
      const s0 = mpScenario({ defs: DEFS, seed, zones: { p1: { battlefield: ['Test Grip'] }, p2: { hand: ['Test Twin Bolt'] } } });
      let s = mpass(s0);
      const before = lives(s);
      s = settle(mact(s, { type: 'cast', player: 'p2', card: mfind(s, 'Test Twin Bolt', 'hand', 'p2') }), [[P('p1'), P('p3')]]);
      s = resolveAll(s);
      expect(lifeOf(s, 'p1'), seed).toBe(before.p1! - 1);
      expect(lifeOf(s, 'p3'), seed).toBe(before.p3! - 1);
    }
  });

  it('negative: a spell with no target is left alone (Grip triggers on nothing)', () => {
    const s0 = mpScenario({ defs: DEFS, seed: SEEDS[0], zones: { p1: { battlefield: ['Test Grip'] }, p2: { hand: ['Test Study'] } } });
    let s = mpass(s0);
    s = settle(mact(s, { type: 'cast', player: 'p2', card: mfind(s, 'Test Study', 'hand', 'p2') }));
    expect(s.zones.stack.length, 'only the spell: Grip did not trigger').toBe(1);
    s = resolveAll(s);
    expect(s.zones.stack.length).toBe(0);
  });

  it('two Grips: each reselects, nothing loops, the damage still lands exactly once', () => {
    for (const seed of SEEDS.slice(0, 8)) {
      const s0 = mpScenario({ defs: DEFS, seed, zones: { p1: { battlefield: ['Test Grip', 'Test Grip'] }, p2: { hand: ['Test Bolt'] } } });
      let s = mpass(s0);
      const before = lives(s);
      s = settle(mact(s, { type: 'cast', player: 'p2', card: mfind(s, 'Test Bolt', 'hand', 'p2') }), [[P('p1')]]);
      s = resolveAll(s);
      const total = (['p1', 'p2', 'p3', 'p4'] as PlayerId[]).reduce((n, p) => n + (before[p]! - lifeOf(s, p)), 0);
      expect(total, seed).toBe(3);
      expect(s.zones.stack.length).toBe(0);
    }
  });
});
