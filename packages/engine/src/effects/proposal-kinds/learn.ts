/**
 * The `learn` proposal kind (edh-j-503; CR 701.48a, 614.1a, 113.6b): "As long as this card is in your graveyard, if you would learn, you may instead return this card
 * to the battlefield." (Retriever Phoenix). The native learn (effects/handlers/learn.ts) proposes each learn of a player as ONE event before its choice is made, so a
 * replacement effect can replace it; when the event is still there the learn runs as before. The pattern is `{ev:'action', verb:'learn', actor}`, the player who would
 * learn. CR 614.5: the learn an `instead` body makes would not be replaced again by the same effect (the chain of effects/propose.ts).
 */
import type { Proposed } from '../api';
import { performNothing } from '../perform-events';
import type { ProposalKind } from '../registries';

export const LEARN_KIND: ProposalKind<Extract<Proposed, { ev: 'learn' }>> = {
  ev: 'learn',
  capabilities: ['feature:replace.on.action.learn'],
  semOf: (_g, e) => ({ seq: 0, batch: 0, before: {}, ev: 'action', roles: { player: { players: [e.player] } }, data: { verb: 'learn' } }),
  affectedPlayer: (_g, e) => e.player, // CR 616.1: the learning player
  forbidden: () => null,
  perform: (g, e) => performNothing(g, e), // the native learn does the process itself
};
