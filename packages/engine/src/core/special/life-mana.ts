/**
 * The life-for-mana special mana ability (CR 605.1a, 605.3b, 119.4, 609.4). Owner: edh-j-508.
 *
 * "Until end of turn, any time you could activate a mana ability, you may pay 1 life. If you do, add {C}." (Channel): a resolved effect gives the player
 * a mana ability of their own (a `lifeForColorless` permission, statics/hooks.ts, read through hookpoints.lifeForColorless). It is a mana ability, so it
 * doesn't use the stack and can't be responded to (CR 605.3b); it is performed here as a special action the player takes whenever they hold priority,
 * and the mana waits in their pool for what they pay next (it empties at the end of the step, CR 500.5). It is listed as a mana action, so it never
 * counts as something to do for auto-pass.
 *
 * It can be used as often as the player has life to pay (CR 119.4: a player can pay life only if their life total is at least that amount), and not when
 * an effect stops them paying life. The life payment and the mana are done by effects/handlers/life-mana-ops.ts, which installs itself here when it loads
 * (this module is reached from core/registries.ts, which core/manual.ts and core/zones.ts reach: it imports neither rules/life nor rules/mana).
 */
import type { PlayerId } from '../../types/ids';
import type { Game } from '../game';
import { IllegalAction } from '../errors';
import type { SpecialActionHandler } from '../registries';

/** What reads and performs the action (installed by effects/handlers/life-mana-ops.ts). */
export interface LifeManaImpl {
  /** The life `player` may pay for {C} now, or null (no permission, not enough life, or paying life is forbidden). */
  amount(g: Game, player: PlayerId): number | null;
  /** Pay `n` life and add {C} (CR 119.4, 605.1a). */
  perform(g: Game, player: PlayerId, n: number): void;
}
let impl: LifeManaImpl | null = null;
export function installLifeMana(f: LifeManaImpl | null): void {
  impl = f;
}

export const LIFE_MANA_HANDLERS: readonly SpecialActionHandler[] = [
  {
    kind: 'lifeForColorless',
    list: (g, player) => {
      const n = impl?.amount(g, player) ?? null; // fail closed without the performer
      return n === null ? [] : [{ label: `Pay ${n} life: add {C}`, cost: null, isMana: true }];
    },
    perform: (g, action) => {
      const n = impl?.amount(g, action.player) ?? null;
      if (n === null || action.object !== undefined) throw new IllegalAction("You can't pay life for {C} now.", ['CR 605.1a', 'CR 119.4', 'CR 609.4']);
      impl!.perform(g, action.player, n);
    },
  },
];
