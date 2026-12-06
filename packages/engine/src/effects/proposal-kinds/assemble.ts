/**
 * The `assemble` proposal kind (edh-j-742; CR 701.45a, 614.1a, unverified): "If a Rigger you control would assemble a Contraption, it assembles two Contraptions instead." (Steamflogger Boss).
 * The native assemble (effects/handlers/assemble.ts) proposes each assembling of a permanent (one per repetition) as ONE event, so a replacement effect can replace it; when the event is
 * still there the assembling runs as before. The pattern is `{ev:'action', verb:'assemble', object}`, the permanent that would assemble. CR 614.5: the assembling an `instead` body makes is
 * not replaced again by the same effect (the chain of effects/propose.ts). The same shape as the `explore` kind (effects/proposal-kinds/explore.ts).
 */
import type { Proposed } from '../api';
import { performNothing } from '../perform-events';
import type { ProposalKind } from '../registries';

export const ASSEMBLE_KIND: ProposalKind<Extract<Proposed, { ev: 'assemble' }>> = {
  ev: 'assemble',
  capabilities: ['feature:replace.on.action.assemble'],
  semOf: (_g, e) => ({ seq: 0, batch: 0, before: {}, ev: 'action', roles: { subject: { objects: [e.object] }, player: { players: [e.player] } }, data: { verb: 'assemble' } }),
  affectedPlayer: (_g, e) => e.player, // CR 616.1: the assembling permanent's controller
  forbidden: () => null,
  perform: (g, e) => performNothing(g, e), // the native assemble does the instruction itself
};
