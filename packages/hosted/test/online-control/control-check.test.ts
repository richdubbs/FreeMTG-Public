/** CR 724.5 (Mindslaver and the like): the hosted table lets the seat that controls another player act for that player, and refuses that player's own seat meanwhile. */
import { describe, expect, it } from 'vitest';
import { scenario, tweak } from '../../../engine/test/m4/helpers';
import { actionLegalityProblem } from '../../src/table/check';

/** p1 controls p2, who has priority. */
const controlled = () =>
  tweak(scenario([]), (t) => {
    t.playerControl = [{ id: 'pc1', controller: 'p1', player: 'p2', during: 'turn', timestamp: 1, active: true, sourceName: 'Mindslaver' }];
    t.pending = { ...t.pending!, player: 'p2', decidedBy: 'p1' } as never;
  });

describe('hosted table: control of another player (CR 724.5)', () => {
  it('the controller passes for the controlled player; the controlled player\'s own seat waits', () => {
    const s = controlled();
    expect(actionLegalityProblem(s, 'p1', { type: 'pass', player: 'p2' })).toBeNull();
    expect(actionLegalityProblem(s, 'p2', { type: 'pass', player: 'p2' })).toMatchObject({ code: 'stale' });
  });
  it('never the controlled player\'s concession (CR 724.5b, 104.3a); nothing for a player not controlled', () => {
    const s = controlled();
    expect(actionLegalityProblem(s, 'p1', { type: 'concede', player: 'p2' })).toMatchObject({ code: 'notYourPlayer' });
    expect(actionLegalityProblem(s, 'p2', { type: 'concede', player: 'p2' })).toBeNull();
    const free = tweak(scenario([]), (t) => {
      t.pending = { ...t.pending!, player: 'p2' } as never;
    });
    expect(actionLegalityProblem(free, 'p1', { type: 'pass', player: 'p2' })).toMatchObject({ code: 'notYourPlayer' });
  });
});
