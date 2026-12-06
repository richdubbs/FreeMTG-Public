/**
 * Whole computer-against-computer games with choice-heavy decks (ui-audit-9-35-refusal-count.ts): every game ends, the computer is never left without an
 * answer the engine accepts. Slow suite: 60 games, about a minute.
 */
import { beforeAll, expect, it } from 'vitest';
import { describeSlow } from '../../engine/test/slow';
import { choiceConfig, choicePairs, playGame, type Played } from './ui-audit-9-35-refusal-count';

describeSlow('refused computer answers in 60 choice-heavy games (9-35)', () => {
  const games: Played[] = [];
  beforeAll(() => {
    for (const p of choicePairs(60)) games.push(playGame(choiceConfig(p.seed, p.a, p.b)));
  }, 900_000);

  it('every game ends, nothing is stuck and nothing crashes', () => {
    for (const g of games) {
      expect(g.state.result).not.toBeNull();
      expect(g.stuck).toEqual([]);
      expect(g.crashes).toEqual([]);
    }
  });
});
