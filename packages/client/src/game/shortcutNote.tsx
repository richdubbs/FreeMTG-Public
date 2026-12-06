/**
 * The shortcut note: one short visible line, announced to screen readers, shown when a keyboard shortcut was pressed but can't act right now (Undo has
 * nothing to take back, Space while the main button is greyed out, H while it is not your turn to act, a key pressed behind an open window). A key that
 * acts says nothing here. The line sits under the game bar and never covers the board.
 */
import { useSyncExternalStore } from 'react';

export interface ShortcutNoteState {
  /** The key as the player reads it ("Z", "Space", "H"). */
  key: string;
  text: string;
  /** Grows with every note, so the same note said twice is announced again. */
  n: number;
}

const SHOW_MS = 6000;
let current: ShortcutNoteState | null = null;
let count = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

/** Show why the shortcut `key` did nothing. */
export function sayShortcut(key: string, text: string): void {
  current = { key, text, n: ++count };
  if (timer) clearTimeout(timer);
  timer = setTimeout(clearShortcutNote, SHOW_MS);
  emit();
}

export function clearShortcutNote(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (current === null) return;
  current = null;
  emit();
}

export const shortcutNote = (): ShortcutNoteState | null => current;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** An open window that takes the keys (the pile viewer, the keys list, a confirm): game shortcuts wait until it is closed. */
export function openWindow(): boolean {
  return typeof document !== 'undefined' && document.querySelector('[aria-modal="true"]:not(.pass-cover), .game-keys[role="dialog"]') !== null;
}

/** The note shown when a game shortcut is pressed while a window is open. */
export const WINDOW_OPEN_TEXT = 'close the open window first (Esc).';

const useNote = () => useSyncExternalStore(subscribe, shortcutNote, shortcutNote);

/**
 * The visible line, at the top of the question panel (where the player looks to act, and where it covers no card). Screen readers hear the same words
 * from `ShortcutAnnouncer`, which stays readable while the panel is briefly inert during an animation, so this copy is hidden from them.
 */
export function ShortcutNote() {
  const note = useNote();
  if (!note) return null;
  return (
    <p key={note.n} className="shortcut-note" aria-hidden="true">
      <strong>{note.key} does nothing now:</strong> {note.text}
    </p>
  );
}

/** The screen-reader copy of the note: a live region that is always there (empty without a note), in the game bar. */
export function ShortcutAnnouncer() {
  const note = useNote();
  return (
    <p className="sr-only shortcut-announcer" role="status" aria-live="polite">
      {note ? `${note.key} does nothing now: ${note.text}` : ''}
    </p>
  );
}
