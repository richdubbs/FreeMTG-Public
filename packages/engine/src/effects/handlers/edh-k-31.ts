/**
 * Op handlers of round edh-k-31, in a table of their own so the older tables keep their pinned contents (design 5.2: `op:<op>` is a capability because it has a handler here AND a
 * renderer). Ops: revealChoice (CR 608.2d; The Toymaker's Trap).
 */
import { linkValue } from '../refs';
import type { OpHandlers, StepResult } from '../api';
import { rememberLink } from './choose';
import { noteGroupedOrGuessed } from './cards-reveal';

const NOTHING: StepResult = { performed: false, count: 0 };

export const EDHK31_HANDLERS: OpHandlers = {
  /**
   * "Then you reveal the number you chose." A secret choice the source kept under `link` is made known to every player: the link stops being secret (the numbers it holds are told in the log).
   * Nothing happens when the source kept no choice, or its choice was never secret.
   */
  revealChoice: (cx, step) => {
    const g = cx.g;
    const value = linkValue(cx, step.link); // (also when the source has left the battlefield: this resolution's own choice, CR 608.2h)
    if (value === undefined || value.secret === undefined) return NOTHING;
    noteGroupedOrGuessed(cx); // edh-j-674 (CR 608.2d): the opponent has guessed the number by now (The Celestial Toymaker counts this ability)
    const { secret: _secret, ...open } = value;
    rememberLink(cx, step.link, open);
    const shown = (value.values ?? []).slice(0, 1).join(', ');
    g.log(`${g.player(cx.controller).name} reveals the number they chose: ${shown}.`, { rules: ['CR 608.2d', 'CR 701.20a'], level: 'action' });
    return { performed: true, count: 1 };
  },
};
