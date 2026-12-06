/**
 * The checkpoint digest covers the turn's counts the rules read (storm, CR 702.40a; spectacle, CR 702.137a; "the second card you draw each turn"),
 * while the loop summary (a loop of mandatory actions that only moves life) still leaves them out with the life totals.
 */
import { expect, it } from 'vitest';
import { gameDigest, type GameState } from '../../../src/index';
import { loopSummary } from '../../../src/core/digest';
import { castAuto, find, pass, scenario } from '../../m3/scenario';

const resolved = (): GameState => {
  const base = scenario(['Giant Growth', 'Grizzly Bears', 'Forest'], { p1: { battlefield: ['Grizzly Bears', 'Forest', 'Forest'], hand: ['Giant Growth'] } });
  let g = castAuto(base, 'Giant Growth', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(base, 'Grizzly Bears', 'battlefield') }] }] });
  while (g.zones.stack.length) g = pass(g);
  return g;
};
type Stats = Record<string, unknown>;
const variant = (g: GameState, edit: (t: Stats) => void): GameState => {
  const v = JSON.parse(JSON.stringify(g)) as GameState;
  edit(v.players[0]!.turnStats as unknown as Stats);
  return v;
};

it('the digest sees the spells cast, life gained and lost and cards drawn this turn', () => {
  const g = resolved();
  expect(g.players[0]!.turnStats.spellsCast).toBe(1);
  for (const edit of [(t: Stats) => { t.spellsCast = 9; }, (t: Stats) => { t.lifeGained = 3; }, (t: Stats) => { t.lifeLost = 2; }, (t: Stats) => { t.cardsDrawn = 2; }]) {
    expect(gameDigest(variant(g, edit))).not.toBe(gameDigest(g));
  }
  expect(gameDigest(g)).toMatch(/^d3:[0-9a-f]{32}$/);
});

it('an absent count and a count of 0 are the same fact; the loop summary leaves the counts out', () => {
  const g = resolved();
  expect(gameDigest(variant(g, (t) => { t.ventures = 0; t.diceRolled = 0; t.rollOptionsUsed = []; t.castManaFromCount = { ...(t.castManaFromCount as object), Treasure: 0 }; }))).toBe(gameDigest(g));
  expect(loopSummary(variant(g, (t) => { t.lifeGained = 7; }))).toBe(loopSummary(g));
});
