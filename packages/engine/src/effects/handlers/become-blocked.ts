/**
 * p2-combat-flow-2: `becomeBlocked` (CR 509.1h, 506.4): "Target unblocked attacking creature becomes blocked", "Attacking creatures become blocked" (Curtain of Light,
 * Fog Patch). Each attacking creature it names that is not blocked becomes a blocked creature with no creature blocking it; a creature that is not attacking, or is
 * blocked already, is unchanged. Emits `becameBlocked` for those that changed, which triggers/normalize.ts reads as "becomes blocked" (CR 509.3c), with no blocker.
 */
import type { EffectStep } from '../../types/ability';
import type { StepHandler } from '../api';
import { performMakeBlockedIds, performMakeUnblockedBy, performRedirectAttackers } from '../perform-direct';
import { did, firstPlayer, namesOf, permanentsOf } from './zones-util';

type Step = Extract<EffectStep, { op: 'becomeBlocked' }>;

const becomeBlocked: StepHandler<Step> = (cx, st) => {
  const g = cx.g;
  // edhv31 (CR 702.22i): a band blocks as a group, so every member that changed is named, not only the ones the effect named
  const ids = [...new Set(permanentsOf(cx, st.what).flatMap((h) => performMakeBlockedIds(g, h.id)))];
  const done = ids.map((id) => ({ id })) as ReturnType<typeof permanentsOf>;
  if (done.length > 0) {
    g.log(`${namesOf(g, done)} ${done.length === 1 ? 'becomes' : 'become'} blocked.`, { rules: ['CR 509.1h'], level: 'action' });
    g.emit({ type: 'becameBlocked', attackers: ids });
  }
  return did(done.length);
};

/**
 * edh-j-364 (CR 509.1h, 506.4; Ydwen Efreet): the attackers that were blocked only by the creatures `blockedOnlyBy` names, and are not blocked by them any more, become unblocked
 * (rules/combat-state.ts#makeUnblockedBy). Nothing triggers: no player declares anything, and the creature was not removed from combat.
 */
const becomeUnblocked: StepHandler<Extract<EffectStep, { op: 'becomeUnblocked' }>> = (cx, st) => {
  const g = cx.g;
  const ids = performMakeUnblockedBy(g, st.blockedOnlyBy.ref === 'self' ? [cx.source.id] : permanentsOf(cx, st.blockedOnlyBy).map((h) => h.id)); // the source itself, also when it left the battlefield in response
  const done = ids.map((id) => ({ id })) as ReturnType<typeof permanentsOf>;
  if (done.length > 0) g.log(`${namesOf(g, done)} ${done.length === 1 ? 'becomes' : 'become'} unblocked.`, { rules: ['CR 509.1h'], level: 'action' });
  return did(done.length);
};

/**
 * edh-j-409 (CR 506.3, 508.4a; Portal Manipulator: "Those creatures are now attacking that player."): the attacking creatures it names, controlled by someone else, attack the player
 * it names (rules/combat-state.ts#redirectAttackers). Nothing triggers (the creatures did not attack: no "whenever attacks", no cost, no requirement) and nobody chooses.
 */
const redirectAttack: StepHandler<Extract<EffectStep, { op: 'redirectAttack' }>> = (cx, st) => {
  const g = cx.g;
  const player = firstPlayer(cx, st.whom);
  if (player === undefined || g.player(player).hasLost) return did(0);
  const ids = performRedirectAttackers(g, permanentsOf(cx, st.what).map((h) => h.id), player);
  const done = ids.map((id) => ({ id })) as ReturnType<typeof permanentsOf>;
  if (done.length > 0) g.log(`${namesOf(g, done)} ${done.length === 1 ? 'is' : 'are'} now attacking ${g.player(player).name}.`, { rules: ['CR 506.3', 'CR 508.4a'], level: 'action' });
  return did(done.length);
};

export const BECOME_BLOCKED_HANDLERS = { becomeBlocked, becomeUnblocked, redirectAttack };
