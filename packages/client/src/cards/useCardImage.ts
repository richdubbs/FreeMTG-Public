/**
 * Which picture a card shows: **player-uploaded image > FreeMTG built-in card art/frame.**
 * Scryfall images are completely removed.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { useCardImages } from '../images/context';
import { holdPicture } from '../images/pictures';
import { slotOfFace, type CardModel } from './model';

export type CardImageChoice = { kind: 'upload'; src: string } | { kind: 'scryfall'; src: string } | { kind: 'placeholder' };

/** The priority rule, pure: only player uploads or the built-in frame/art (never Scryfall). */
export function chooseCardImage(upload: string | null, _scryfall: string | null, _showScryfall: boolean): CardImageChoice {
  if (upload) return { kind: 'upload', src: upload };
  return { kind: 'placeholder' };
}

/** The uploaded image URL of a slot, or null; loads it from the store on first use. */
export function useUploadedImage(key: string | undefined): { url: string | null; loading: boolean } {
  const { uploads } = useCardImages();
  const state = useSyncExternalStore(uploads.subscribe, () => (key ? uploads.peek(key) : undefined));
  useEffect(() => {
    if (key) uploads.load(key);
  }, [key, uploads, state]);
  if (!key) return { url: null, loading: false };
  return { url: state?.status === 'ready' ? state.url : null, loading: state === undefined || state.status === 'loading' };
}

/** Which picture a card face shows: player upload if present, otherwise built-in frame/art. */
function useImageChoice(card: CardModel | null, face: number, _size: 'normal' | 'large'): CardImageChoice & { loading: boolean; artist?: string; otherSize?: string | null } {
  const slot = card ? slotOfFace(card, face) : undefined;
  const upload = useUploadedImage(slot?.key);
  const choice = chooseCardImage(upload.url, null, false);
  return { ...choice, loading: upload.loading };
}

/**
 * The picture a card face shows.
 */
export function useCardImage(card: CardModel | null, face: number, size: 'normal' | 'large' = 'normal'): CardImageChoice & { loading: boolean; artist?: string } {
  const choice = useImageChoice(card, face, size);
  const src = choice.kind === 'placeholder' ? null : choice.src;
  // Kept loaded and decoded: the card's next component (after a zone change) shows this picture in its first frame.
  useEffect(() => holdPicture(src, false), [src]);
  return choice;
}

/** Always null: Scryfall images are removed, and uploads/built-in frames need no artist credit. */
export function useImageCredit(_card: CardModel | null, _face = 0): string | null {
  return null;
}

/** Always false: Scryfall picture loading is disabled. */
export function usePictureFailed(_card: CardModel | null, _face = 0): boolean {
  return false;
}
