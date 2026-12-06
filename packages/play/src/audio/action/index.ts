/**
 * Complete recipe map for the Spell & Action sound set (`'action'`), covering every `SoundId` in `catalog.ts`.
 */
import type { Recipe, SoundId } from '../catalog';
import { ACTION_CARD_SOUNDS } from './cards';
import { ACTION_COMBAT_SOUNDS } from './combat';
import { ACTION_FLOW_SOUNDS } from './flow';
import { ACTION_MAGIC_SOUNDS } from './magic';
import { ACTION_MOMENT_SOUNDS } from './moments';
import { ACTION_SPELL_SOUNDS } from './spells';
import { ACTION_UI_SOUNDS } from './ui';
import { ACTION_ZONE_SOUNDS } from './zones';

export const ACTION_RECIPES: Partial<Record<SoundId, Recipe>> = {
  ...ACTION_UI_SOUNDS,
  ...ACTION_FLOW_SOUNDS,
  ...ACTION_MOMENT_SOUNDS,
  ...ACTION_SPELL_SOUNDS,
  ...ACTION_MAGIC_SOUNDS,
  ...ACTION_COMBAT_SOUNDS,
  ...ACTION_CARD_SOUNDS,
  ...ACTION_ZONE_SOUNDS,
};
