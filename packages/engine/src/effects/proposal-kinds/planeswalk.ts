/**
 * The `planeswalk` proposal kind (edh-m-8; CR 701.31a, 614.1a, 901.3; Susan Foreman): "If you would planeswalk, instead look at the top two cards of your planar deck, put one on the
 * bottom of your planar deck and the other on top, then planeswalk." The native planeswalk (effects/handlers/planechase.ts) proposes each planeswalk of a player as ONE event, so a
 * replacement effect can replace it; when the event is still there the planeswalk does what it always does in OpenMTG (nothing: no Planechase game, so no planar deck). The pattern is
 * `{ev:'action', verb:'planeswalk', actor}`, the player who would planeswalk. CR 614.5: the planeswalk an `insteadThen` body ends with is not replaced again by the same effect.
 */
import type { Proposed } from '../api';
import { performNothing } from '../perform-events';
import type { ProposalKind } from '../registries';

export const PLANESWALK_KIND: ProposalKind<Extract<Proposed, { ev: 'planeswalk' }>> = {
  ev: 'planeswalk',
  capabilities: ['feature:replace.on.action.planeswalk'],
  semOf: (_g, e) => ({ seq: 0, batch: 0, before: {}, ev: 'action', roles: { player: { players: [e.player] } }, data: { verb: 'planeswalk' } }),
  affectedPlayer: (_g, e) => e.player, // CR 616.1: the planeswalking player
  forbidden: () => null,
  perform: (g, e) => performNothing(g, e), // the native planeswalk does nothing itself
};
