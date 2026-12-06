/**
 * edh-j-38 (Commander worker 18, second round): the round's reading played through the engine with a synthetic card (invented name, design 6.10). CR cites from memory, unverified.
 *
 *   CR 614.12a, 705.1, 613.2a   "As this creature enters, flip a coin. If the coin comes up heads, this creature enters as a 5/2 creature with haste. If it comes up tails, this creature enters as a 2/5 creature with defender." (Molten Sentry)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { card, cast, find, full, resolveAll, scenario } from '../r5-cost/support';

const SENTRY = card('Test Coin Golem', 'Creature — Golem', "As this creature enters, flip a coin. If the coin comes up heads, this creature enters as a 5/2 creature with haste. If it comes up tails, this creature enters as a 2/5 creature with defender.", '{0}', ['0', '0']);
const RIG = card('Test Coin Charm', 'Enchantment', 'The first time you flip one or more coins each turn, those coins come up heads and you win those flips.');
const THUMB = card('Test Coin Thumb', 'Artifact', 'If you would flip a coin, instead flip two coins and ignore one.');
const runWith = (seed: string, extra: string[]): { pt: string; flips: number; log: string[] } => {
  let s: GameState = scenario([], { defs: [SENTRY, RIG, THUMB], seed, p1: { hand: ['Test Coin Golem'], battlefield: extra }, p2: {} });
  s = resolveAll(cast(s, 'Test Coin Golem'));
  const c = getChars(s, find(s, 'Test Coin Golem', 'battlefield', 'p1'));
  return { pt: `${c.power}/${c.toughness}`, flips: s.players.find((p) => p.id === 'p1')!.turnStats.coinFlips ?? 0, log: s.log.map((l) => l.text).filter((t) => /coin/i.test(t)) };
};
const run = (seed: string): { pt: string; kws: string[]; types: string[] } => {
  let s: GameState = scenario([], { defs: [SENTRY], seed, p1: { hand: ['Test Coin Golem'] }, p2: {} });
  s = resolveAll(cast(s, 'Test Coin Golem'));
  const c = getChars(s, find(s, 'Test Coin Golem', 'battlefield', 'p1'));
  return { pt: `${c.power}/${c.toughness}`, kws: c.keywords.map((k) => k.keyword), types: c.types };
};

describe('the synthetic card is automated', () => { it('plays fully', () => { expect(full(SENTRY), JSON.stringify(SENTRY.automation)).toBe(true); }); });

describe('"As this creature enters, flip a coin. If heads, it enters as a 5/2 creature with haste. If tails, as a 2/5 creature with defender." (CR 614.12a, 705.1, 613.2a; Molten Sentry)', () => {
  const seeds = Array.from({ length: 16 }, (_, i) => `coin-${i}`);
  const results = seeds.map(run);
  it('every outcome is one of the two creatures, with ITS abilities and nothing of the other (it is a creature)', () => {
    for (const r of results) {
      expect(['5/2', '2/5'], JSON.stringify(r)).toContain(r.pt);
      if (r.pt === '5/2') { expect(r.kws).toContain('haste'); expect(r.kws).not.toContain('defender'); } else { expect(r.kws).toContain('defender'); expect(r.kws).not.toContain('haste'); }
      expect(r.types).toContain('Creature');
    }
  });
  it('both sides of the coin come up across the seeds (no choice is asked: the flip decides)', () => {
    expect(new Set(results.map((r) => r.pt)).size).toBe(2);
  });
  it('the negative case: the same seed gives the same creature (the flip is the game\'s own random source)', () => {
    expect(run('coin-3')).toEqual(run('coin-3'));
  });
});

describe('the flip is a coin flip for the rules that change flips (CR 705.1, 705.2, 614.1a)', () => {
  const seeds = Array.from({ length: 12 }, (_, i) => `coin-${i}`);
  it('"The first time you flip one or more coins each turn, those coins come up heads and you win those flips" makes it always heads: the 5/2 with haste', () => {
    for (const seed of seeds) expect(runWith(seed, ['Test Coin Charm']).pt, seed).toBe('5/2');
  });
  it('the negative case: without that rule both sides still come up, and the turn\'s flip count is 1 after the flip', () => {
    const r = seeds.map((seed) => runWith(seed, []));
    expect(new Set(r.map((x) => x.pt)).size).toBe(2);
    for (const x of r) expect(x.flips).toBe(1);
  });
  it('"If you would flip a coin, instead flip two coins and ignore one": two coins are flipped, and the card is still one of the two creatures', () => {
    for (const seed of seeds) {
      const r = runWith(seed, ['Test Coin Thumb']);
      expect(['5/2', '2/5'], seed).toContain(r.pt);
      expect(r.log.some((t) => /flips 2 coins .* and ignores all but one/.test(t)), seed).toBe(true);
    }
  });
});
