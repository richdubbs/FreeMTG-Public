/**
 * The browser's recorders say how a game ended by one rule (engine `lastToLeaveConceded`): 'conceded' when the last player to leave the game conceded
 * (CR 104.3a). The players who lose as the game ends have no `left` record; they are the last to leave.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '@openmtg/engine';
import { hostedEnding } from '../../src/hosted/replay';
import { endingOf } from '../../src/replays/file';

const player = (id: string, o: { hasLost?: boolean; conceded?: boolean; order?: number } = {}) => ({
  id, name: id, hasLost: o.hasLost ?? false, conceded: o.conceded ?? false, ...(o.order !== undefined ? { left: { turn: 3, order: o.order, reason: 'x' } } : {}),
});
const game = (players: ReturnType<typeof player>[]) => ({ players, result: { winner: 'p1', reason: 'last player remaining' }, turn: { number: 3 } }) as unknown as GameState;

describe('the ending of a game, in the browser', () => {
  it('Bob leaves first without conceding, Dan concedes to end the game: conceded', () => {
    const s = game([player('p1'), player('p2', { hasLost: true, order: 1 }), player('p3', { hasLost: true, order: 2 }), player('p4', { hasLost: true, conceded: true })]);
    expect(endingOf(s)!.ended).toBe('conceded');
    expect(hostedEnding(s as never, 'p1').ended).toBe('conceded');
  });

  it('Bob concedes first, Dan loses to 0 life as the game ends: finished', () => {
    const s = game([player('p1'), player('p2', { hasLost: true, conceded: true, order: 1 }), player('p3', { hasLost: true, order: 2 }), player('p4', { hasLost: true })]);
    expect(endingOf(s)!.ended).toBe('finished');
    expect(hostedEnding(s as never, 'p1').ended).toBe('finished');
  });
});
