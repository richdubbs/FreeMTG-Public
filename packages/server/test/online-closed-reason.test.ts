/** A guest's "The game is closed: ..." notice (online/bridge.ts plainClosedReason): the host is named once, not "host left: the host left the game". */
import { describe, expect, it } from 'vitest';
import { plainClosedReason } from '../src/online/bridge';

describe('plainClosedReason', () => {
  it('names the host once', () => {
    expect(plainClosedReason('host left: the host left the game')).toBe('the host left the game');
    expect(plainClosedReason('host left: the host stopped running the game (it ends without a result)')).toBe('the host stopped running the game (it ends without a result)');
    expect(plainClosedReason('host left: shutting down')).toBe('the host left (shutting down)');
    expect(plainClosedReason('host left: ')).toBe('the host left the game');
    expect(plainClosedReason('could not reconnect: timeout')).toBe('could not reconnect: timeout');
  });
});
