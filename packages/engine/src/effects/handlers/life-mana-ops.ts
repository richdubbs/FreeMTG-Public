/**
 * The performer of the life-for-mana special mana ability (CR 605.1a, 119.4, 609.4), installed into core/special/life-mana.ts when this module loads (that module
 * can import neither the life payment nor the mana pool: see its file comment). Owner: edh-j-508.
 */
import { installLifeMana } from '../../core/special/life-mana';
import { hookpoints } from '../../rules/hookpoints';
import { canPayLife, payLife } from '../../rules/life';
import { addMana } from '../../rules/mana';
import { IllegalAction } from '../../core/errors';

installLifeMana({
  amount: (g, player) => {
    const n = hookpoints.lifeForColorless(g, player);
    return n === null || g.player(player).hasLost || !canPayLife(g, player, n, 'mana') ? null : n;
  },
  perform: (g, player, n) => {
    if (!payLife(g, player, n, 'paid for mana', ['CR 119.4', 'CR 605.1a'], 'mana')) throw new IllegalAction("You can't pay that much life.", ['CR 119.4']);
    addMana(g, player, ['C'], undefined, false, undefined, { viaActivation: true });
  },
});
