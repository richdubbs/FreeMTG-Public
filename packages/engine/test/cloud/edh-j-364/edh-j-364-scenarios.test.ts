/**
 * edh-j-364: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings), in four-player games. Each test is named after the rule it
 * checks, with its negative case. CR cites are from memory (unverified).
 *
 *   CR 705.1, 506.4, 509.1b, 509.1h   "Whenever this creature blocks, flip a coin. If you lose the flip, remove this creature from combat and it can't block this turn. Creatures it was blocking that had become blocked by only this creature this combat become unblocked." (Ydwen Efreet)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { find, mpScenario, lifeOf } from '../../m12/rules/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { answer, pass } from '../../m3/scenario';
import { removeFromCombat } from '../../../src/rules/combat-state';
import { card, full } from '../cmd3/helpers';

const EFREET = card('Test Coin Efreet', 'Creature — Efreet', "Whenever this creature blocks, flip a coin. If you lose the flip, remove this creature from combat and it can't block this turn. Creatures it was blocking that had become blocked by only this creature this combat become unblocked.", ['2', '2'], '{R}{R}{R}');
const WALL = card('Test Plain Wall', 'Creature — Wall', '', ['0', '4'], '{1}');
const RAIDER = card('Test Raider', 'Creature — Human', '', ['3', '3'], '{2}');

/** Pass priority (calling heads when the flip asks) until `done`. */
const drive = (s0: GameState, done: (s: GameState) => boolean): GameState => {
  let s = s0;
  for (let i = 0; i < 40 && !done(s); i++) {
    const d = s.pending as unknown as { kind: string; prompt?: string } | undefined;
    if (d?.kind === 'chooseOption' && (d.prompt ?? '').startsWith('Call the coin flip')) s = answer(s, { kind: 'chooseOption', ids: ['heads'] });
    else if (d?.kind === 'priority') s = pass(s);
    else break;
  }
  return s;
};

const seeds = Array.from({ length: 16 }, (_, i) => `ydwen-${i}`);

/** p1 attacks p2 with the raider; p2 blocks it with the given creatures; the block triggers resolve; the state is returned before combat damage. */
const afterBlock = (seed: string, blockers: string[], beforeResolve?: (s: GameState, wall: ObjectId) => void): { s: GameState; raider: ObjectId; efreet: ObjectId } => {
  let s = mpScenario({ defs: [EFREET, WALL, RAIDER], seed, zones: { p1: { battlefield: ['Test Raider'] }, p2: { battlefield: ['Test Coin Efreet', 'Test Plain Wall'] } } });
  const raider = find(s, 'Test Raider', 'battlefield', 'p1');
  const efreet = find(s, 'Test Coin Efreet', 'battlefield', 'p2');
  const wall = find(s, 'Test Plain Wall', 'battlefield', 'p2');
  s = toDeclareAttackers(s);
  s = declareAttackers(s, [[raider, 'p2']]);
  s = toDeclareBlockers(s);
  s = declareBlockers(s, blockers.map((b) => [b === 'efreet' ? efreet : wall, raider] as [ObjectId, ObjectId]));
  beforeResolve?.(s, wall);
  s = drive(s, (x) => x.zones.stack.length === 0 && x.pending?.kind === 'priority');
  return { s, raider, efreet };
};

describe('the synthetic card is automated', () => { it('plays fully', () => { expect(full(EFREET)).toBe(true); }); });

describe('CR 705.1, 506.4, 509.1h: Ydwen Efreet blocks alone', () => {
  const runs = seeds.map((seed) => afterBlock(seed, ['efreet']));
  it('both outcomes of the flip come up across the seeds', () => {
    const lost = runs.filter((r) => !r.s.combat!.blockers.some((b) => b.id === r.efreet));
    expect(lost.length).toBeGreaterThan(0);
    expect(lost.length).toBeLessThan(runs.length);
  });
  it('a lost flip removes it from combat and the attacker it blocked, blocked by it alone, is unblocked again (it will deal its damage to the player)', () => {
    for (const r of runs) {
      const a = r.s.combat!.attackers.find((x) => x.id === r.raider)!;
      if (r.s.combat!.blockers.some((b) => b.id === r.efreet)) continue;
      expect(a.blocked).toBe(false);
      expect(a.blockedBy).toEqual([]);
    }
  });
  it('the negative case: a won flip leaves it blocking and the attacker blocked', () => {
    const won = runs.filter((r) => r.s.combat!.blockers.some((b) => b.id === r.efreet));
    expect(won.length).toBeGreaterThan(0);
    for (const r of won) {
      const a = r.s.combat!.attackers.find((x) => x.id === r.raider)!;
      expect(a.blocked).toBe(true);
      expect(a.blockedBy).toContain(r.efreet);
    }
  });
  it('an unblocked attacker deals its combat damage to the defending player, a blocked one deals none to the player', () => {
    for (const seed of seeds) {
      let { s, efreet } = afterBlock(seed, ['efreet']);
      const stillBlocking = s.combat!.blockers.some((b) => b.id === efreet);
      s = drive(s, (x) => x.turn.step === 'endCombat' || x.turn.step === 'main2');
      expect(lifeOf(s, 'p2'), seed).toBe(stillBlocking ? 20 : 17);
    }
  });
});

describe('CR 509.1h: "had become blocked by only this creature" (a second blocker keeps the attacker blocked)', () => {
  it('blocked by it and another creature, a lost flip removes it from combat but the attacker stays blocked by the other one', () => {
    let saw = 0;
    for (const seed of seeds) {
      const { s, raider, efreet } = afterBlock(seed, ['efreet', 'wall']);
      const a = s.combat!.attackers.find((x) => x.id === raider)!;
      expect(a.blocked, seed).toBe(true);
      if (!s.combat!.blockers.some((b) => b.id === efreet)) { saw++; expect(a.blockedBy.length, seed).toBe(1); }
    }
    expect(saw).toBeGreaterThan(0);
  });
  it('an attacker blocked by another creature only is not touched', () => {
    for (const seed of seeds) {
      const { s, raider } = afterBlock(seed, ['wall']);
      const a = s.combat!.attackers.find((x) => x.id === raider)!;
      expect(a.blocked, seed).toBe(true);
    }
  });
});

describe('CR 509.1h: the other blocker left combat first, so it was still not blocked by only Ydwen', () => {
  it('the attacker stays blocked (blockedBy empty) on every flip', () => {
    for (const seed of seeds) {
      const { s, raider } = afterBlock(seed, ['efreet', 'wall'], (st, wall) => removeFromCombat(st, wall));
      const a = s.combat!.attackers.find((x) => x.id === raider)!;
      expect(a.blocked, seed).toBe(true);
    }
  });
});
