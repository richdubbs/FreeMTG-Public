/**
 * The loss reason told to the player who lost is said to them ("You lost: you have 0 or less life"), not in the third person the engine uses for the log
 * ("has 0 or less life"; CR 704.5a-c, 704.6c, 104.3e).
 */
import { describe, expect, it } from 'vitest';
import { yourLossReason } from '../../src/game/labels';

describe('the loss reason said to the player who lost', () => {
  it('turns the engine reasons into second person', () => {
    expect(yourLossReason('has 0 or less life')).toBe('you have 0 or less life');
    expect(yourLossReason('attempted to draw from an empty library')).toBe('you attempted to draw from an empty library');
    expect(yourLossReason('has ten or more poison counters')).toBe('you have ten or more poison counters');
    expect(yourLossReason('has been dealt 21 combat damage by the commander Ghave')).toBe('you have been dealt 21 combat damage by the commander Ghave');
  });

  it('keeps a reason that names a source', () => {
    expect(yourLossReason("Door to Nothingness's effect")).toBe("Door to Nothingness's effect");
  });
});
