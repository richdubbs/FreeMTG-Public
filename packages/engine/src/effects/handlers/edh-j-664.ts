/**
 * edh-j-664: op handlers in a table of their own (design 5.2: `op:<op>` is a capability because it has a handler here AND a renderer).
 * Ops: rollStore, rerollStored (CR 706.1, 706.2, 706.6; Centaur of Attention).
 */
import type { OpHandlers } from '../api';
import { rollDice } from '../../core/dice';
import { diceAdvantage } from '../../statics/hooks';
import { resolveObjs, resolvePlayers } from '../refs';
import { rollHook } from '../roll-options';
import { logAction, playerName } from './cards-util';
import { NOTHING } from './zones-util';

export const EDH_J664_HANDLERS: OpHandlers = {
  /**
   * "Roll five six-sided dice and store those results on it." (Centaur of Attention): the roll is an ordinary roll (the roller's dice options apply and the kept dice emit `dieRolled`); the
   * results after those options are noted on the object, after any already noted there (ruling 2022-10-07: a second instruction stores more). An object that is not on the battlefield
   * keeps nothing, but the dice are still rolled.
   */
  rollStore: (cx, st) => {
    const g = cx.g;
    const [p] = resolvePlayers(cx, st.who);
    if (p === undefined || !Number.isInteger(st.sides) || st.sides < 1 || !Number.isInteger(st.count) || st.count < 1) return NOTHING;
    const dice = rollDice(g, p, st.sides, st.count, diceAdvantage(g.s, p), 0, rollHook(g, p, st.sides));
    const [h] = resolveObjs(cx, st.on);
    const o = h === undefined ? undefined : g.s.objects[h.id];
    if (o !== undefined && h !== undefined && o.zone === h.zone && o.zone === 'battlefield') {
      o.storedDice = [...(o.storedDice ?? []), ...dice.map((d) => ({ sides: st.sides, result: d.result }))];
      logAction(cx, `${g.nameOf(o.id)} stores ${dice.map((d) => d.result).join(', ')} (${playerName(g, p)}'s roll).`, ['CR 706.2']);
    }
    return { performed: dice.length > 0, count: dice.length };
  },

  /**
   * "You may reroll any number of this creature's stored results." (Centaur of Attention): the player chooses any number of the stored results (even ones they did not reroll before, ruling
   * 2022-10-07), rolls a die with the same number of sides for each and replaces the stored result with the new one. The old roll never happened (CR 706.6): only the new roll emits `dieRolled`.
   */
  rerollStored: (cx, st) => {
    const g = cx.g;
    const [p] = resolvePlayers(cx, st.who);
    const [h] = resolveObjs(cx, st.on);
    const o = h === undefined ? undefined : g.s.objects[h.id];
    if (p === undefined || o === undefined || h === undefined || o.zone !== h.zone || o.zone !== 'battlefield' || (o.storedDice?.length ?? 0) === 0) return NOTHING;
    const stored = o.storedDice!;
    const ans = g.choose({
      kind: 'chooseOption', player: p, min: 0, max: stored.length, rules: ['CR 706.2', 'CR 706.6'],
      prompt: `Reroll any number of the results stored on ${g.nameOf(o.id)}.`,
      options: stored.map((d, i) => ({ id: String(i), label: `${d.result} (d${d.sides}, #${i + 1})` })),
    });
    const picked = [...new Set(ans.ids.map(Number))].filter((i) => Number.isInteger(i) && i >= 0 && i < stored.length).sort((a, b) => a - b);
    // CR 706.1, 706.6: "reroll any number of" is one instruction: the chosen results of one die size are rolled together (one roll of that many dice, so the roller's dice options and
    // "whenever you roll one or more dice" see it once) and the kept results replace the chosen ones in order
    const sizes = [...new Set(picked.map((i) => stored[i]!.sides))].sort((a, b) => a - b);
    let changed = 0;
    for (const sides of sizes) {
      const slots = picked.filter((i) => stored[i]!.sides === sides);
      const dice = rollDice(g, p, sides, slots.length, diceAdvantage(g.s, p), 0, rollHook(g, p, sides));
      slots.forEach((slot, k) => {
        const d = dice[k];
        const cur = o.storedDice![slot];
        if (d === undefined || cur === undefined) return;
        logAction(cx, `${playerName(g, p)} rerolls a stored result of ${g.nameOf(o.id)}: ${cur.result} becomes ${d.result}.`, ['CR 706.2', 'CR 706.6']);
        o.storedDice![slot] = { sides, result: d.result };
        changed++;
      });
    }
    return changed === 0 ? NOTHING : { performed: true, count: changed };
  },
};
