/**
 * edh-j-667: op handlers in a table of their own (design 5.2: `op:<op>` is a capability because it has a handler here AND a renderer).
 * Ops: assignSectors (CR 702.158, from memory, unverified; Space Beleren).
 */
import { assignMissingSectors, sculptorControllers } from '../../core/sectors';
import type { OpHandlers } from '../api';
import { logAction } from './cards-util';
import { NOTHING } from './zones-util';

export const EDH_J667_HANDLERS: OpHandlers = {
  /**
   * "Space Beleren divides the battlefield into alpha, beta, and gamma sectors. If a creature isn't assigned to a sector, its controller assigns it to one. Opponents assign first.": the
   * creatures on the battlefield that are in no sector are put into one by their controllers, the opponents of the ability's controller first (in turn order from the controller), the
   * controller last. A controller with several creatures to assign chooses for each in turn. The sector is kept on the creature (`chosen.sector`) and is gone when it leaves (CR 400.7).
   */
  assignSectors: (cx) => {
    const g = cx.g;
    const holders = sculptorControllers(g);
    const any = assignMissingSectors(g, holders.length > 0 ? holders : [cx.controller], (text) => logAction(cx, text, ['CR 702.158']));
    return any ? { performed: true, count: 1 } : NOTHING;
  },
};
