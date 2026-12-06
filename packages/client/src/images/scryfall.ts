/**
 * Scryfall image URLs (ARCHITECTURE.md "Card images" B), used only when the player turned the setting on. The URLs come from the local index through our
 * own server (`GET /api/cards/:name?images=1`), never built by hand; the player's browser hot-links them. Nothing is downloaded, stored or cached by
 * OpenMTG apart from these URL strings in memory.
 */
import type { ImageUris } from '@openmtg/server/api';

/** Scryfall images are disabled; external URLs are never returned. */
export function safeScryfallUrl(_url: string | undefined): string | null {
  return null;
}

/** Scryfall images are disabled; never returns a URL. */
export function pickScryfallUrl(_uris: ImageUris | undefined, _size: 'normal' | 'large'): string | null {
  return null;
}

export type FaceUris = (ImageUris | undefined)[];
export type UrlLookup = (name: string) => Promise<FaceUris | null>;

/** Scryfall images are disabled; never requests image URLs from Scryfall. */
export const fetchScryfallUris: UrlLookup = async () => null;

/**
 * Memoizes lookups by name (URL strings only) for the session, so a board of cards asks once per card name. A finished lookup can be read at once (`peek`):
 * a card that moves to another zone is drawn by a new component, and that must show the picture the card had in its first frame, not the text frame for the
 * moment a promise takes to resolve (that flash was "the card switches to the default art" while it flew).
 */
export class ScryfallUrls {
  private readonly cache = new Map<string, Promise<FaceUris | null>>();
  private readonly done = new Map<string, FaceUris | null>();
  private readonly listeners = new Set<() => void>();
  constructor(private readonly lookup: UrlLookup = fetchScryfallUris) {}

  get(name: string): Promise<FaceUris | null> {
    let p = this.cache.get(name);
    if (!p) {
      p = this.lookup(name).catch(() => null);
      this.cache.set(name, p);
      void p.then((uris) => {
        this.done.set(name, uris);
        for (const l of [...this.listeners]) l();
      });
    }
    return p;
  }

  /** The URLs of a finished lookup (null: the card has none), or `undefined` while it is still running or was never asked for. */
  peek(name: string): FaceUris | null | undefined {
    return this.done.get(name);
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}
