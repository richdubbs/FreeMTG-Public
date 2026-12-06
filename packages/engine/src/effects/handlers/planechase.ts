/**
 * edhd19: the keyword action "planeswalk" (CR 701.31) and "chaos ensues" (CR 311.7), run by the `action` op through actions-native.ts#NATIVE_ACTIONS.
 * A player may planeswalk only during a Planechase game (CR 701.31a), and chaos ensuing has an effect only through the chaos abilities of face-up planes
 * (CR 311.7). OpenMTG has no Planechase game, no planar decks and no plane cards, so these instructions have no effect: nothing is done and nothing is emitted,
 * but the log says why, so a player who taps a card for it (Fractured Powerstone) sees that the ability resolved and why nothing happened.
 * (The vote cards "Path of the ..." end in these two words; their other instructions play normally.)
 */
import type { EffectStep } from '../../types/ability';
import type { StepHandler } from '../api';
import { proposeResult } from '../propose';
import { NOTHING, firstPlayer } from './zones-util';

type ActionStep = Extract<EffectStep, { op: 'action' }>;

/** Capability names (`feature:action.native.<name>`) of the native actions of this module. */
export const PLANECHASE_FEATURES: readonly string[] = ['action.native.planeswalk', 'action.native.chaosEnsues', 'action.native.rollPlanarDie' /* edh-next-127 */, 'action.native.rearrangePlanarDeck' /* edh-m-8 */];

/** Logs `text(name)` for the instruction's player (the ability's controller when it names none) and does nothing else. */
const explain =
  (rule: string, text: (name: string) => string): StepHandler<ActionStep> =>
  (cx, st) => {
    const player = (st.who !== undefined ? firstPlayer(cx, st.who) : undefined) ?? cx.controller;
    cx.g.log(text(cx.g.player(player).name), { rules: [rule], level: 'info' });
    return NOTHING;
  };

const chaosEnsues = explain('CR 311.7', () => 'Chaos ensues, but this is not a Planechase game: no plane has a chaos ability, so nothing happens.');
const rollPlanarDie = explain('CR 901.3', (n) => `${n} has no planar die: this is not a Planechase game, so no die is rolled and nothing happens.`);
const rearrangePlanarDeck = explain('CR 901.3', (n) => `${n} has no planar deck: this is not a Planechase game, so nothing is looked at.`);

/** edh-m-8 (CR 701.31a, 614.1a): a planeswalk is proposed first, so "if you would planeswalk, instead ..." replaces it (effects/proposal-kinds/planeswalk.ts); it then does nothing, as before. */
const planeswalk: StepHandler<ActionStep> = (cx, st) => {
  const player = firstPlayer(cx, st.who);
  if (player !== undefined && proposeResult(cx.g, { ev: 'planeswalk', player }) !== null)
    cx.g.log(`${cx.g.player(player).name} can't planeswalk: this is not a Planechase game, so there are no planes and nothing happens.`, { rules: ['CR 701.31a'], level: 'info' });
  return NOTHING;
};

export const PLANECHASE_NATIVES: Readonly<Record<string, StepHandler<ActionStep>>> = { planeswalk, chaosEnsues, rearrangePlanarDeck /* edh-m-8 (CR 901.3): no planar deck outside Planechase */, rollPlanarDie /* edh-next-127 (CR 901.3, 706.7; Fractured Powerstone ruling 2012-06-01): no planar die outside Planechase */ };
