/**
 * Scryfall card images are disabled across the app; only player-uploaded images and FreeMTG's built-in art and frames are used.
 */
import { useCallback } from 'react';

/** The page's settings record (shared with the Settings screen's store, settings/settings.ts SETTINGS_KEY). */
export const SETTINGS_KEY = 'openmtg.settings.v1';
/** The field of that record. */
export const SHOW_SCRYFALL_FIELD = 'showScryfallImages';
export const DEFAULT_ON_MARK = 'scryfallDefaultOn';

/** Scryfall images are disabled, so this always returns false. */
export function scryfallImagesFrom(_r: Record<string, unknown> | null | undefined): boolean {
  return false;
}

/** Where the setting lives: kept for compatibility with Settings integration. */
export interface ScryfallSettingSource {
  get(): boolean;
  set(on: boolean): void;
  subscribe(listener: () => void): () => void;
}

export function connectScryfallSetting(_next: ScryfallSettingSource | null): void {}

/** Always false: Scryfall card images are disabled. */
export function getShowScryfallImages(): boolean {
  return false;
}

export function setShowScryfallImages(_on: boolean): void {}

/** Always returns false and a no-op setter. */
export function useShowScryfallImages(): [boolean, (on: boolean) => void] {
  return [false, useCallback((_v: boolean) => {}, [])];
}
