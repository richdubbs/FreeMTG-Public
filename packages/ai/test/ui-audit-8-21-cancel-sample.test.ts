/**
 * Whole computer-against-computer games with decks of costs that are easy to misjudge (ui-audit-8-21-cancel-count.ts): the computer gives no answer the
 * engine refuses, and starts few casts it then takes back (CR 734.1). Slow suite: 60 games, about two minutes.
 */
import { beforeAll, expect, it } from 'vitest';
import { describeSlow } from '../../engine/test/slow';
import { countGame, costConfig, samplePairs, type Counted } from './ui-audit-8-21-cancel-count';

describeSlow('the computer starts only what it can finish, in 60 whole games (8-21)', () => {
  const games: Counted[] = [];
  beforeAll(() => {
    for (const p of samplePairs(60)) games.push(countGame(costConfig(p.seed, p.a, p.b)));
  }, 900_000);

  it('every game ends, no answer is refused, and casts taken back are rare', () => {
    const byCard = new Map<string, number>();
    for (const g of games) for (const c of g.cancels) byCard.set(`${c.card} at ${c.at}`, (byCard.get(`${c.card} at ${c.at}`) ?? 0) + 1);
    console.log(`8-21: ${games.reduce((n, g) => n + g.cancels.length, 0)} casts taken back in ${games.length} games`, Object.fromEntries(byCard));
    for (const g of games) {
      expect(g.state.result).not.toBeNull();
      expect(g.rejected).toEqual([]);
    }
    expect(games.reduce((n, g) => n + g.cancels.length, 0)).toBeLessThanOrEqual(3);
  });
});
