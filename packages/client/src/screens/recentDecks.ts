/**
 * The decks the people at this browser started games with, newest first (Home's Recent area, screens/HomeRecent.tsx). Kept in localStorage as id and
 * name only; every read and write is wrapped in try/catch, so a browser that cannot store them still starts the game and Home just lists none.
 * A leaf module: Home loads no deck or replay code for it.
 */
import { useSyncExternalStore } from 'react';

export interface RecentDeck {
  id: string;
  name: string;
}

const KEY = 'openmtg.recentDecks';
/** How many are kept (Home shows the first three). */
const KEPT = 10;

const listeners = new Set<() => void>();
let cache: RecentDeck[] | null = null;

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function read(): RecentDeck[] {
  try {
    const raw = storage()?.getItem(KEY);
    const v: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(v)) return [];
    return v.filter((d): d is RecentDeck => typeof d === 'object' && d !== null && typeof d.id === 'string' && d.id !== '' && typeof d.name === 'string');
  } catch {
    return [];
  }
}

/** The recent decks, newest first. */
export function recentDecks(): RecentDeck[] {
  cache ??= read();
  return cache;
}

/** A game was started with these decks (the first is the newest); each moves to the front once. */
export function noteDecksUsed(decks: readonly RecentDeck[]): void {
  const fresh: RecentDeck[] = [];
  for (const d of decks) if (d.id && !fresh.some((f) => f.id === d.id)) fresh.push({ id: d.id, name: d.name });
  if (fresh.length === 0) return;
  cache = [...fresh, ...recentDecks().filter((d) => !fresh.some((f) => f.id === d.id))].slice(0, KEPT);
  try {
    storage()?.setItem(KEY, JSON.stringify(cache));
  } catch {
    // Not kept: the list lives for this page only.
  }
  for (const l of [...listeners]) l();
}

/** Tests: forget the cached list so the next read comes from storage. */
export function resetRecentDecksForTest(): void {
  cache = null;
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useRecentDecks(): RecentDeck[] {
  return useSyncExternalStore(subscribe, recentDecks, recentDecks);
}
