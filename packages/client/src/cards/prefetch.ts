/**
 * Preload player-uploaded pictures ahead of the board.
 */
import { useEffect } from 'react';
import type { CardDef } from '@openmtg/engine';
import { useCardImages } from '../images/context';
import { cardModelOf } from './fromView';

const asked = new Set<string>();

export function usePrefetchPictures(defs: Readonly<Record<string, CardDef>>, _keysOf?: (model: ReturnType<typeof cardModelOf>) => readonly string[]): void {
  const images = useCardImages();
  useEffect(() => {
    for (const def of Object.values(defs)) {
      const key = `p:${def.id}`;
      if (asked.has(key)) continue;
      asked.add(key);
      const model = cardModelOf(def);
      for (const s of model.slots) images.uploads.load(s.key);
    }
  }, [defs, images]);
}
