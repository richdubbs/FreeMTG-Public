/**
 * Op handlers of round edh-k-1101 (Camouflage; capability `op:pileBlocks` has a handler here AND a renderer, design 5.2). Ops: pileBlocks (CR 509.1).
 */
import { markPileBlocks } from '../../core/turn-effects';
import type { OpHandlers } from '../api';
import { noteGroupedOrGuessed } from './cards-reveal';

export const EDH_K1101_HANDLERS: OpHandlers = {
  /** "This turn, instead of declaring blockers, ... piles ...": from now until the turn ends each defending player's blockers are made from piles (core/combat.ts#declareBlockers). */
  pileBlocks: (cx) => {
    const g = cx.g;
    markPileBlocks(g);
    noteGroupedOrGuessed(cx); // CR 509.1, 608.2d: this spell is what makes each defending player group creatures into piles this turn (The Celestial Toymaker)
    g.log(`This turn each defending player puts creatures in piles instead of declaring blockers (${g.nameOf(cx.source.id)}).`, { rules: ['CR 509.1'], level: 'action' });
    return { performed: true, count: 1 };
  },
};
