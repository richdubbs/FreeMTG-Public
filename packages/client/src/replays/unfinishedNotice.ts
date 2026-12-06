/**
 * The games the page's start-up sweep (record.ts `sweepOnStart`) found unfinished: a reload, a closed tab or window, or a crash left them, so they cannot
 * be continued and were kept as abandoned replays. Home shows them once (screens/HomeScreen.tsx), until the player dismisses the note. A leaf module:
 * Home reads it without loading any replay code.
 */
import { useSyncExternalStore } from 'react';

let titles: readonly string[] = [];
const listeners = new Set<() => void>();

const emit = (): void => {
  for (const l of listeners) l();
};

/** Add the titles of games just kept as abandoned replays. */
export function noteUnfinished(more: readonly string[]): void {
  if (more.length === 0) return;
  titles = [...titles, ...more];
  emit();
}

/** The player has read the note. */
export function dismissUnfinished(): void {
  if (titles.length === 0) return;
  titles = [];
  emit();
}

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The titles of the unfinished games not yet dismissed. */
export function useUnfinishedGames(): readonly string[] {
  return useSyncExternalStore(subscribe, () => titles, () => titles);
}
