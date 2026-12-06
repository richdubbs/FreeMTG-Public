/**
 * The pictures a sleeve is drawn with in the look in use: Reality Fracture's cracked mirror (profiles/fractureSleeve.ts), Arcane Sanctum's gilded
 * grimoire (profiles/sanctumSleeve.ts), else the DigiDice sleeve.
 */
import { sleeveTracersUrl, sleeveUrl } from '../branding/sleeves';
import { fractureLightsUrl, fractureSleeveUrl } from './fractureSleeve';
import type { TemplateId } from './profiles';
import { sanctumLightsUrl, sanctumSleeveUrl } from './sanctumSleeve';
import { useActiveProfile } from './useProfiles';

export interface SleevePictures {
  /** The still card back. */
  back: string;
  /** Its moving lights, drawn over it. */
  lights: string;
}

export function sleevePictures(id: string | null | undefined, templateOrFracture: TemplateId | boolean): SleevePictures {
  const template: TemplateId = typeof templateOrFracture === 'boolean' ? (templateOrFracture ? 'fracture' : 'neonGrid') : templateOrFracture;
  if (template === 'fracture') return { back: fractureSleeveUrl(id), lights: fractureLightsUrl(id) };
  if (template === 'sanctum') return { back: sanctumSleeveUrl(id), lights: sanctumLightsUrl(id) };
  return { back: sleeveUrl(id), lights: sleeveTracersUrl(id) };
}

/** A sleeve's pictures, following the profile in use (a card back redraws when the player switches looks). */
export function useSleevePictures(id: string | null | undefined): SleevePictures {
  return sleevePictures(id, useActiveProfile().look.template);
}
