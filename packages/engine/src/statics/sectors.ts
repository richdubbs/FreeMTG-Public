/**
 * edh-j-667 (CR 702.158, from memory, unverified; Space Beleren): the three sectors a creature can be assigned to, and the sector a creature is in now.
 * The sector is kept on the object (`GameObject.chosen.sector`), so it is gone with the object when it changes zones (CR 400.7).
 */
import type { GameObject } from '../types/state';

export const SECTORS = ['alpha', 'beta', 'gamma'] as const;
export type Sector = (typeof SECTORS)[number];

/** The sector `o` is assigned to, or undefined when it is in none. */
export function sectorOf(o: Pick<GameObject, 'chosen'> | undefined): Sector | undefined {
  const v = o?.chosen?.['sector'];
  return v === 'alpha' || v === 'beta' || v === 'gamma' ? v : undefined;
}

export const SPACE_SCULPTOR = 'space sculptor';
