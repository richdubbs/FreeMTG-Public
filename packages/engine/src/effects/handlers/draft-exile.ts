/**
 * Effects that read "a card you exiled with cards named ~" (Arcane Savant, Caller of the Untamed, Volatile Chimera; CR 113.6n, 400.7).
 *
 * The cards are exiled from a player's draft pool before the game starts ("you drafted that isn't in your deck"). No game here is played after a draft, so no card is ever
 * exiled that way and the set is empty: nothing is copied, no token is made and nothing becomes a copy. The handlers say so in the log instead of staying silent.
 * If a draft is ever played, this is where the exiled cards (kept per player and per card name) are read.
 *
 * Steps: `{op:'action', action:'castDraftExiledCopy' | 'tokenDraftExiledCopy' | 'becomeDraftExiledCopy', who}`; they bind nothing and `as` is bound to no object.
 */
import type { EffectStep } from '../../types/ability';
import type { StepHandler } from '../api';
import { bindAs, NOTHING } from './zones-util';

type ActionStep = Extract<EffectStep, { op: 'action' }>;

/** Capability names (`feature:action.native.<name>`) of the native actions of this module. */
export const DRAFT_EXILE_FEATURES: readonly string[] = ['action.native.castDraftExiledCopy', 'action.native.tokenDraftExiledCopy', 'action.native.becomeDraftExiledCopy'];

const emptyPile: StepHandler<ActionStep> = (cx, st) => {
  bindAs(cx, st.as, []);
  cx.g.log('No card was exiled with cards of this name before the game, so nothing happens.', { rules: ['CR 113.6n'], level: 'info' });
  return NOTHING;
};

export const DRAFT_EXILE_NATIVES: Readonly<Record<string, StepHandler<ActionStep>>> = { castDraftExiledCopy: emptyPile, tokenDraftExiledCopy: emptyPile, becomeDraftExiledCopy: emptyPile };
