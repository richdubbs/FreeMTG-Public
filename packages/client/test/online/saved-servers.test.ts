import { describe, expect, it } from 'vitest';
import { loadSavedServers, normalizeServerAddress, recordJoinedServer, removeSavedServer, renameSavedServer } from '../../src/online/savedServers';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe('savedServers', () => {
  it('normalizes addresses with default port when omitted', () => {
    expect(normalizeServerAddress('192.168.1.10')).toBe('192.168.1.10:47620');
    expect(normalizeServerAddress('192.168.1.10:48000')).toBe('192.168.1.10:48000');
    expect(normalizeServerAddress('[::1]')).toBe('[::1]:47620');
    expect(normalizeServerAddress('[::1]:49000')).toBe('[::1]:49000');
  });

  it('records successfully joined servers, preserves custom names on rejoin, and supports rename & remove', () => {
    const store = memoryStorage();
    expect(loadSavedServers(store)).toEqual([]);

    recordJoinedServer('10.0.0.5', "Sam's Lobby", store, 1000);
    recordJoinedServer('10.0.0.8:47700', undefined, store, 2000);
    let list = loadSavedServers(store);
    expect(list.map((s) => [s.name, s.address])).toEqual([
      ['10.0.0.8:47700', '10.0.0.8:47700'],
      ["Sam's Lobby", '10.0.0.5:47620'],
    ]);

    // Rename server
    renameSavedServer('10.0.0.8:47700', 'Friday Night Commander', store);
    list = loadSavedServers(store);
    expect(list[0]!.name).toBe('Friday Night Commander');

    // Rejoining updates recency without overwriting the user's custom name
    recordJoinedServer('10.0.0.5', 'Different Default Name', store, 3000);
    list = loadSavedServers(store);
    expect(list[0]).toEqual({ address: '10.0.0.5:47620', name: "Sam's Lobby", lastJoinedAt: 3000 });

    // Blank rename resets name to address
    renameSavedServer('10.0.0.5', '   ', store);
    expect(loadSavedServers(store)[0]!.name).toBe('10.0.0.5:47620');

    // Remove server
    removeSavedServer('10.0.0.8:47700', store);
    expect(loadSavedServers(store).map((s) => s.address)).toEqual(['10.0.0.5:47620']);
  });
});
