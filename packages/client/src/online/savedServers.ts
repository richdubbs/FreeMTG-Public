/**
 * Persistent list of multiplayer server addresses (IP:Port) that the user has successfully joined,
 * with support for custom names and quick one-click rejoining.
 */
import { DEFAULT_GAME_PORT } from '@openmtg/server/online';

export const SAVED_SERVERS_KEY = 'freemtg.savedServers.v1';

export interface SavedServer {
  /** Normalized address with port, e.g. "192.168.1.23:47620" or "[::1]:47620". */
  address: string;
  /** User-editable display label (defaults to host name or address). */
  name: string;
  /** Epoch ms of the most recent successful join. */
  lastJoinedAt: number;
}

function getStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  return null;
}

/** Normalize an IP/hostname with an explicit port (adds the default port 47620 when omitted). */
export function normalizeServerAddress(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (s.startsWith('[')) {
    return /\]:\d+$/.test(s) ? s : `${s}:${DEFAULT_GAME_PORT}`;
  }
  return /:(\d+)$/.test(s) ? s : `${s}:${DEFAULT_GAME_PORT}`;
}

export function loadSavedServers(storage?: Storage): SavedServer[] {
  const store = getStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(SAVED_SERVERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const list: SavedServer[] = [];
    for (const item of parsed) {
      if (item && typeof item === 'object' && typeof item.address === 'string' && item.address.trim() !== '') {
        const address = normalizeServerAddress(item.address);
        const name = typeof item.name === 'string' && item.name.trim() !== '' ? item.name.trim() : address;
        const lastJoinedAt = typeof item.lastJoinedAt === 'number' && Number.isFinite(item.lastJoinedAt) ? item.lastJoinedAt : 0;
        list.push({ address, name, lastJoinedAt });
      }
    }
    return list.sort((a, b) => b.lastJoinedAt - a.lastJoinedAt);
  } catch {
    return [];
  }
}

function persistSavedServers(list: SavedServer[], storage?: Storage): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.setItem(SAVED_SERVERS_KEY, JSON.stringify(list));
  } catch {
    // storage quota or private mode
  }
}

/** Record a server after a successful join (preserves any custom name already set for that IP:Port). */
export function recordJoinedServer(rawAddress: string, defaultName?: string, storage?: Storage, now = Date.now()): SavedServer[] {
  const address = normalizeServerAddress(rawAddress);
  if (!address) return loadSavedServers(storage);
  const current = loadSavedServers(storage);
  const existing = current.find((s) => s.address.toLowerCase() === address.toLowerCase());
  const next: SavedServer[] = existing
    ? current.map((s) => (s.address.toLowerCase() === address.toLowerCase() ? { ...s, address, lastJoinedAt: now } : s))
    : [{ address, name: defaultName?.trim() || address, lastJoinedAt: now }, ...current];
  next.sort((a, b) => b.lastJoinedAt - a.lastJoinedAt);
  persistSavedServers(next, storage);
  return next;
}

/** Rename a saved server entry (blank resets it to the address). */
export function renameSavedServer(rawAddress: string, newName: string, storage?: Storage): SavedServer[] {
  const address = normalizeServerAddress(rawAddress);
  const cleaned = newName.trim().slice(0, 60);
  const current = loadSavedServers(storage);
  const next = current.map((s) => (s.address.toLowerCase() === address.toLowerCase() ? { ...s, name: cleaned || s.address } : s));
  persistSavedServers(next, storage);
  return next;
}

/** Remove a saved server from the list. */
export function removeSavedServer(rawAddress: string, storage?: Storage): SavedServer[] {
  const address = normalizeServerAddress(rawAddress);
  const current = loadSavedServers(storage);
  const next = current.filter((s) => s.address.toLowerCase() !== address.toLowerCase());
  persistSavedServers(next, storage);
  return next;
}
