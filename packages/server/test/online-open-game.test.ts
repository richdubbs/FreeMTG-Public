/** The token request reports the game the server has open, so a page opened again can lead back to it (online/socket.ts `openGameOf`). */
import { describe, expect, it } from 'vitest';
import { openGameOf } from '../src/online/socket';

describe('openGameOf', () => {
  it('nothing while idle or closed', () => {
    expect(openGameOf({ role: 'none', phase: 'idle', warnings: [] })).toBeUndefined();
    expect(openGameOf({ role: 'guest', phase: 'closed', warnings: [] })).toBeUndefined();
  });
  it('a two-player game: the role, the phase and the opponent', () => {
    expect(openGameOf({ role: 'guest', phase: 'playing', me: 'p2', opponent: 'Alice', warnings: [] })).toEqual({ role: 'guest', phase: 'playing', others: ['Alice'] });
    expect(openGameOf({ role: 'host', phase: 'waiting', me: 'p1', warnings: [] })).toEqual({ role: 'host', phase: 'waiting', others: [] });
  });
  it('a table: the other seated players who are still in', () => {
    const s = openGameOf({
      role: 'host', phase: 'playing', me: 'p1', warnings: [], seats: 3,
      players: [
        { id: 'p1', name: 'Alice', connected: true },
        { id: 'p2', name: 'Bob', connected: false },
        { id: 'p3', name: 'Cleo', connected: true, left: true },
      ],
    });
    expect(s).toEqual({ role: 'host', phase: 'playing', others: ['Bob'] });
  });
});
