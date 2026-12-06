/**
 * edh-j-404 (CR 701.21a, 608.2c, 608.2h; Desolation): "Each player who tapped a land for mana this turn sacrifices a land of their choice. ~ deals 2 damage to each player who sacrificed a Plains
 * this way.": the sentence that names the players of a sacrifice (`{ref:'sacrificedThisWay', step: PREV_SACRIFICE}`, parser/holes/player.ts) reads the sacrifice RIGHT BEFORE it: the last top-level step
 * of the previous understood sentence, a `sacrificeChoice` by a group of players. That step is named (`as`) and the name is put in the reference. Anything else (no such step right before, a sentence
 * not understood before it) leaves the sentence manual (design 6.4: no search further back).
 */
import type { Draft, Rec, Unit } from './types';
import { PREV_SACRIFICE } from '../holes/player';
import { freshName, isRec, setManual, visit } from './util';

export function bindSacrificedPlayers(seq: Unit[], d?: Draft): void {
  seq.forEach((u, i) => {
    if (u.manual) return;
    const refs: Rec[] = [];
    visit(u.steps, (n) => { if (n['ref'] === 'sacrificedThisWay' && n['step'] === PREV_SACRIFICE) refs.push(n); });
    if (refs.length === 0) return;
    const prev = seq.slice(0, i).reverse().find((p) => p.manual !== undefined || p.steps.length > 0);
    const step = prev !== undefined && !prev.manual ? prev.steps[prev.steps.length - 1] : undefined;
    const who = step?.['who'];
    const plain = step !== undefined && step['op'] === 'sacrificeChoice' && isRec(who) && (who['ref'] === 'each' || who['ref'] === 'eachWho') && step['mode'] !== 'all';
    if (d === undefined || !plain) {
      setManual(u, { code: 'unbound-reference', reason: '"each player who sacrificed ... this way" with no sacrifice by a group of players right before it (CR 701.21a, 608.2c)', unresolved: true });
      return;
    }
    if (typeof step['as'] !== 'string') step['as'] = freshName(d, 'sacrificed');
    for (const r of refs) r['step'] = String(step['as']);
  });
}
