/**
 * The op handler table: `OP_HANDLERS = { ...control, ...lifedamage, ... }` (design 8.6). Owner: WP10; WP0 wrote it once, importing every family stub, so
 * the other families (WP12-WP15) fill disjoint files and never touch this one. WP10 added the hand-off below. The `op:` capabilities are the keys that also
 * have a renderer (design 5.2).
 *
 * The table is handed to effects/run.ts when this module loads (`installOpHandlers`): the control family imports `runSteps` from run.ts, so run.ts can't
 * import this module back (design 5.4, no cycles). Whoever resolves (core/resolve.ts) imports this module.
 */
import type { OpHandlers } from '../api';
import { installOpHandlers } from '../run';
import { CARDS_HANDLERS } from './cards';
import { CONTROL_HANDLERS } from './control';
import { COUNTERS_HANDLERS } from './counters';
import { GAME_HANDLERS } from './game';
import { LASTING_HANDLERS } from './lasting';
import { LEVELS_HANDLERS } from './levels';
import { LIFEDAMAGE_HANDLERS } from './lifedamage';
import { TOKENS_HANDLERS } from './tokens';
import { ZONES_HANDLERS } from './zones';
import { OUTSIDE_HANDLERS } from './outside';
import { R4_FXB_HANDLERS } from './r4-fxb';
import { NEW_TARGETS_HANDLERS } from './new-targets';
import { EDH_N74_HANDLERS } from './edh-next-74';
import { EDH_K1013_HANDLERS } from './edh-k-1013';
import { EDH_B49_HANDLERS } from './edh-b-49';
import { NEXT_SPELL_HANDLERS } from './next-spell';
import { REPORT_ACTION_HANDLERS } from './report-action';
import { EDH_C84_HANDLERS } from './edh-c-84';
import { BECOME_BLOCKED_HANDLERS } from './become-blocked';
import { EDH_J619_HANDLERS } from './edh-j-619'; // edh-j-619
import { PAIR_HANDLERS } from './pair';
import { TREK18_HANDLERS } from './trek-18';
import { EDHK31_HANDLERS } from './edh-k-31';
import { EDHK21_HANDLERS } from './edh-k-21';
import { EDH_CB7_HANDLERS } from './edh-combat-7';
import { EDH_D89_HANDLERS } from './edh-d-89';
import { EDH_K1101_HANDLERS } from './edh-k-1101';
import { REMOVE_DAMAGE_HANDLERS } from './remove-damage';
import { EDH_N131_HANDLERS } from './edh-next-131';
import { EDH_N147_HANDLERS } from './edh-next-147';
import { EDH_J327_HANDLERS } from './edh-j-327';
import { EDH_J384_HANDLERS } from './edh-j-384';
import { EDH_J420_HANDLERS } from './edh-j-420';
import { EDH_J664_HANDLERS } from './edh-j-664';
import { EDH_B54_HANDLERS } from './edh-b-54';
import { EDH_J667_HANDLERS } from './edh-j-667';
import './plot-ops'; // FAST5X E6: installs the plot special action's performer (core/special/plot.ts)
import './foretell-ops'; // cloud r3-mech: installs the foretell special action's performer (core/special/foretell.ts, CR 702.143a)
import './suspend-ops'; // std-rx22: installs the suspend special action's performer (core/special/suspend.ts, CR 702.62a)
import './companion-ops'; // CMP1: installs the companion special action's performer (core/special/companion.ts)
import './life-mana-ops'; // edh-j-508: installs the life-for-mana special action's performer (core/special/life-mana.ts)
import './ignore-effect-ops'; // edh-next-143: installs the "pay to ignore this effect" special action's performer (core/special/ignore-effect.ts, CR 116.2d)
import './discard-self-ops'; // edh-j-400: installs the discardSelf special action's performer (core/special/discard-self.ts, CR 116.2, 701.9a)
import './pay-off-ops'; // edh-j-101: installs the "pay to stop a delayed trigger" special action's performer (core/special/pay-off.ts, CR 116.2)
import './end-effect-ops'; // edh-e-52: installs the "pay to end this effect" special action's performer (core/special/end-effect.ts, CR 116.2c)

export const OP_HANDLERS: OpHandlers = {
  ...CONTROL_HANDLERS,
  ...LIFEDAMAGE_HANDLERS,
  ...COUNTERS_HANDLERS,
  ...CARDS_HANDLERS,
  ...ZONES_HANDLERS,
  ...TOKENS_HANDLERS,
  ...LASTING_HANDLERS,
  ...GAME_HANDLERS,
  ...LEVELS_HANDLERS, // M6-6 INTERFACE CHANGE: designateObject (CR 717.2a, 720.3b, 723.3a-b)
  ...OUTSIDE_HANDLERS, // cloud r3-mech: fromOutside (CR 400.11b)
  ...R4_FXB_HANDLERS, // r4-fxb: changeTarget (CR 115.7a), extraStep (CR 500.9)
  ...NEW_TARGETS_HANDLERS, // E3XP: chooseNewTargets (CR 115.7d)
  ...NEXT_SPELL_HANDLERS, // Standard round 10: nextSpell (CR 601.2i, 611.2)
  ...EDH_C84_HANDLERS, // edh-c-84: balance (CR 608.2e; Magus of the Balance, Restore Balance)
  ...REPORT_ACTION_HANDLERS, // std-mana-12: reportAction (CR 603.2; earthbend, firebend)
  ...EDH_J619_HANDLERS, // edh-j-619: swapBlocks (CR 509.1h)
  ...BECOME_BLOCKED_HANDLERS, // p2-combat-flow-2: becomeBlocked (CR 509.1h)
  ...REMOVE_DAMAGE_HANDLERS, // trek-8: removeDamage (CR 120.6)
  ...PAIR_HANDLERS, // edh-top-2: pair (CR 702.95)
  ...EDHK31_HANDLERS, // edh-k-31: revealChoice (CR 608.2d; The Toymaker's Trap)
  ...TREK18_HANDLERS, // trek-18: endCombatPhase (CR 725.2), reselectAttack (CR 508.7)
  ...EDHK21_HANDLERS, // edh-k-21: joinAttack (CR 508.4; Tahngarth, First Mate)
  ...EDH_CB7_HANDLERS, // edh-combat-7: controlBlocks (CR 509.1, 724.1)
  ...EDH_N74_HANDLERS, // edh-next-74: doubleX (CR 107.3, 601.2b)
  ...EDH_K1013_HANDLERS, // edh-k-1013: setX (CR 107.3, 601.2b)
  ...EDH_B49_HANDLERS, // edh-b-49: bid (CR 608.2d, 101.4), redistributeLife (CR 119.5)
  ...EDH_N131_HANDLERS, // edh-next-131: discardOrSacrifice (CR 101.4, 608.2d, 701.9a, 701.21a)
  ...EDH_K1101_HANDLERS, // edh-k-1101: pileBlocks (CR 509.1)
  ...EDH_D89_HANDLERS, // edh-d-89: controlAttacks (CR 508.1a-b, 724.1)
  ...EDH_B54_HANDLERS, // edh-b-54: putInTurn (CR 101.4, 608.2c)
  ...EDH_N147_HANDLERS, // edh-next-147: putSticker (CR 123.3, 123.6)
  ...EDH_J327_HANDLERS, // edh-j-327: orderedPump (CR 608.2d, 611.2c)
  ...EDH_J384_HANDLERS, // edh-j-384: exileTopContest (CR 701.20, 202.3)
  ...EDH_J420_HANDLERS, // edh-j-420: holdRevealed (CR 402.3, 305.1, 601.3)
  ...EDH_J664_HANDLERS, // edh-j-664: rollStore, rerollStored (CR 706.2, 706.6)
  ...EDH_J667_HANDLERS, // edh-j-667: assignSectors (CR 702.158)
};

installOpHandlers(OP_HANDLERS);
