/**
 * Op handlers of round edh-k-21, in a table of their own so the older tables keep their pinned contents (design 5.2: `op:<op>` is a capability because it has a handler here AND a
 * renderer). Ops: joinAttack (CR 508.4; Tahngarth, First Mate).
 */
import { performAddAttacker } from '../perform-direct';
import { charsOfObject, controllerOf } from '../../rules/characteristics';
import type { OpHandlers, StepResult } from '../api';
import { resolveObjs, resolvePlayers } from '../refs';

const NOTHING: StepResult = { performed: false, count: 0 };

export const EDHK21_HANDLERS: OpHandlers = {
  /**
   * CR 508.4: "Choose a player or planeswalker that <player> is attacking. ~ is attacking that player or planeswalker." The effect's controller chooses among the players that a creature of
   * `whom` attacks directly and the planeswalkers a creature of `whom` attacks (Scryfall ruling 2019-08-23: a player whose planeswalker alone is attacked can't be chosen; a battle is not
   * offered), as the effect resolves. The object becomes an attacking creature of that defender, never declared (no attack trigger). It must still be a creature on the battlefield
   * controlled by `whom` (the control change before it may have been undone) and not attacking already.
   */
  joinAttack: (cx, step) => {
    const g = cx.g;
    const combat = g.s.combat;
    const whom = resolvePlayers(cx, step.whom)[0];
    if (!combat || whom === undefined) return NOTHING;
    const mine = resolveObjs(cx, step.what)[0];
    const o = mine === undefined ? undefined : g.s.objects[mine.id];
    if (mine === undefined || !o || o.zone !== 'battlefield' || combat.attackers.some((a) => a.id === mine.id)) return NOTHING;
    if (!charsOfObject(g.s, o).types.includes('Creature') || controllerOf(g.s, o) !== whom) return NOTHING;
    const options: { id: string; label: string; player: string }[] = [];
    for (const a of combat.attackers) {
      const att = g.s.objects[a.id];
      if (a.defender === null || !att || att.zone !== 'battlefield' || controllerOf(g.s, att) !== whom || options.some((x) => x.id === a.defender)) continue;
      const d = g.s.objects[a.defender];
      if (d === undefined) options.push({ id: a.defender, label: g.player(a.defender).name, player: a.defender });
      else if (!d.phasedOut && d.zone === 'battlefield' && charsOfObject(g.s, d).types.includes('Planeswalker')) options.push({ id: d.id, label: g.nameOf(d.id), player: a.defendingPlayer });
    }
    if (options.length === 0) return NOTHING;
    let pick = options[0]!;
    if (options.length > 1) {
      const ans = g.choose({ kind: 'chooseOption', player: cx.controller, prompt: `Choose a player or planeswalker that ${g.player(whom).name} is attacking.`, min: 1, max: 1, options: options.map(({ id, label }) => ({ id, label })), rules: ['CR 508.4'] });
      pick = options.find((x) => x.id === ans.ids[0]) ?? pick;
    }
    performAddAttacker(g, mine.id, pick.id, pick.player);
    g.log(`${g.nameOf(mine.id)} is attacking ${pick.label}.`, { rules: ['CR 508.4', 'CR 508.4d'], level: 'action' });
    return { performed: true, count: 1 };
  },
};
