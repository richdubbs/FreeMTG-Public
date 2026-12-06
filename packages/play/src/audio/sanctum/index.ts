/** Every recipe of the Arcane Sanctum sound set (`'sanctum'`), one for each `SoundId` of catalog.ts. */
import type { Recipe, SoundId } from '../catalog';
import { SANCTUM_CARD_SOUNDS } from './cards';
import { SANCTUM_COMBAT_SOUNDS } from './combat';
import { SANCTUM_FLOW_SOUNDS } from './flow';
import { SANCTUM_SPELL_SOUNDS } from './spells';
import { SANCTUM_UI_SOUNDS } from './ui';

export const SANCTUM_RECIPES: Partial<Record<SoundId, Recipe>> = {
  ...SANCTUM_UI_SOUNDS,
  ...SANCTUM_FLOW_SOUNDS,
  ...SANCTUM_SPELL_SOUNDS,
  ...SANCTUM_COMBAT_SOUNDS,
  ...SANCTUM_CARD_SOUNDS,
};
