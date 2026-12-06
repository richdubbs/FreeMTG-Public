/**
 * The seat label of a player who lost (board/table/seats.ts#placementLabel) when players lost at the same time (CR 704.3, 104.4a): a two-player game where
 * both players lost at once is a draw, not "1st"; players who left together share a place ("Tied 3rd").
 */
import { describe, expect, it } from 'vitest';
import type { GameState, PlayerId } from '@openmtg/engine';
import { placementLabel } from '../../src/board/table/seats';
import { tableState, viewOf, withLeft } from '../m12-board/fixtures';

function lostNow(s: GameState, player: PlayerId, reason: string): GameState {
  const t = structuredClone(s);
  const p = t.players.find((x) => x.id === player)!;
  p.hasLost = true;
  p.lostReason = reason;
  return t;
}

describe('placement labels for players who lost at the same time', () => {
  it('two players both drew from an empty library: each reads "Draw: ..."', () => {
    let s = lostNow(lostNow(tableState(2), 'p1', 'attempted to draw from an empty library'), 'p2', 'attempted to draw from an empty library');
    s = { ...s, result: { winner: null, reason: 'draw' } as GameState['result'] };
    const v = viewOf(s, 'p1');
    expect(placementLabel(v, 'p1')).toBe('Draw: attempted to draw from an empty library');
    expect(placementLabel(v, 'p2')).toBe('Draw: attempted to draw from an empty library');
  });
  it('one winner: the loser is 2nd', () => {
    let s = lostNow(tableState(2), 'p2', 'has 0 or less life');
    s = { ...s, result: { winner: 'p1', reason: 'last player' } as GameState['result'] };
    expect(placementLabel(viewOf(s, 'p1'), 'p2')).toBe('2nd: has 0 or less life');
  });
  it('two of four players left with the same check: they share 3rd', () => {
    const s = withLeft(withLeft(tableState(4), 'p2', 1, 'has 0 or less life'), 'p4', 1, 'has ten or more poison counters');
    const v = viewOf(s, 'p1');
    expect(placementLabel(v, 'p2')).toBe('Tied 3rd: has 0 or less life');
    expect(placementLabel(v, 'p4')).toBe('Tied 3rd: has ten or more poison counters');
  });
});
