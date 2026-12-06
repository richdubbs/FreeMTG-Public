/**
 * Picture addresses that failed to load in this page (no internet connection, or Scryfall unreachable). A card whose picture failed shows our text frame
 * (CardPicture), so the artist credit of that picture must not be shown with it, and the readable-size places say in words why the card's text is shown.
 *
 * A picture that loads later (the connection is back) is taken off the list, and the whole list is forgotten when the browser says it is online again,
 * so the next card drawn tries its picture once more.
 */

const failed = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

function changed(): void {
  version++;
  for (const l of [...listeners]) l();
}

/** The picture at `src` could not be loaded. */
export function markPictureFailed(src: string): void {
  if (failed.has(src)) return;
  failed.add(src);
  changed();
}

/** The picture at `src` loaded: it is no longer counted as failed. */
export function markPictureLoaded(src: string): void {
  if (failed.delete(src)) changed();
}

export function isPictureFailed(src: string | null | undefined): boolean {
  return !!src && failed.has(src);
}

/** For useSyncExternalStore: changes whenever the list changes. */
export function failedPicturesVersion(): number {
  return version;
}

export function subscribeFailedPictures(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Forget every failure (tests, and the browser coming back online). */
export function clearFailedPictures(): void {
  if (failed.size === 0) return;
  failed.clear();
  changed();
}

if (typeof window !== 'undefined') window.addEventListener('online', clearFailedPictures);

/** The words shown where a picture's credit would be when the picture could not be loaded. */
export const PICTURE_NOT_LOADED = "Picture not loaded (no internet connection?): showing the card's text.";
