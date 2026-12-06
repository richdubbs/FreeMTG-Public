/**
 * edh-j-727 (CR 113.6n; Arcane Savant, Caller of the Untamed, Volatile Chimera): the three effects over "a card you exiled with cards named ~". Natives that find the set empty
 * (effects/handlers/draft-exile.ts).
 */
import type { ActionMacro } from '../types';

export const CAST_DRAFT_EXILED_COPY: ActionMacro = { name: 'castDraftExiledCopy', rule: 'CR 113.6n', native: 'castDraftExiledCopy' };
export const TOKEN_DRAFT_EXILED_COPY: ActionMacro = { name: 'tokenDraftExiledCopy', rule: 'CR 113.6n', native: 'tokenDraftExiledCopy' };
export const BECOME_DRAFT_EXILED_COPY: ActionMacro = { name: 'becomeDraftExiledCopy', rule: 'CR 113.6n', native: 'becomeDraftExiledCopy' };

export const DRAFT_EXILE_MACROS: readonly ActionMacro[] = [CAST_DRAFT_EXILED_COPY, TOKEN_DRAFT_EXILED_COPY, BECOME_DRAFT_EXILED_COPY];
