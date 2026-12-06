/**
 * Pass edh-b-41, counters-of-condition (CR 603.4, 122.1, 608.2c; Sarulf, Realm Eater: "At the beginning of your upkeep, if ~ has one or more +1/+1 counters on it, you may remove
 * all of them. If you do, ..."): "remove all of them" (template eff.edhb41.youMayRemoveAllOfThem, a removal from ~ of all counters with the marker `lower: 'countersOfCondition'`) names
 * the counters the ability's intervening "if" just spoke of. The marker is resolved only when that condition is exactly "~ has N or more <kind> counters on it" (a fixed number
 * of one named kind, on the source): the removal then takes all counters of that kind from ~. Anywhere else the marker stays and the lint leaves the sentence manual (fail closed:
 * "them" would name something this pass does not know).
 */
import type { Draft, Rec } from './types';
import { cloneDraft, isRec, sequences, visit } from './util';

const MARK = 'countersOfCondition';

/** The counter kind of an intervening "if ~ has N or more <kind> counters on it", or null. */
function conditionCounterKind(c: Rec | undefined): string | null {
  if (c === undefined || c['cond'] !== 'matches' || Object.keys(c).sort().join() !== 'cond,filter,object') return null;
  const o = c['object'];
  const f = c['filter'];
  if (!isRec(o) || o['ref'] !== 'self' || Object.keys(o).length !== 1 || !isRec(f) || Object.keys(f).join() !== 'counters') return null;
  const k = f['counters'];
  if (!isRec(k) || typeof k['kind'] !== 'string' || Object.keys(k).sort().join() !== 'cmp,kind' || !isRec(k['cmp'])) return null;
  const cmp = k['cmp'];
  return cmp['op'] === '>=' && typeof cmp['value'] === 'number' && cmp['value'] >= 1 ? k['kind'] : null;
}

export function lowerCountersOfCondition(draft: Draft): Draft {
  if (!sequences(draft).some((seq) => seq.some((u) => u.manual === undefined && JSON.stringify(u.steps).includes(`"lower":"${MARK}"`)))) return draft;
  const kind = conditionCounterKind(draft.condition);
  if (kind === null) return draft;
  const d = cloneDraft(draft);
  for (const seq of sequences(d)) for (const u of seq) {
    if (u.manual !== undefined) continue;
    visit(u.steps, (n) => {
      if (n['op'] === 'removeCounters' && n['lower'] === MARK && n['kind'] === undefined && isRec(n['from']) && n['from']['ref'] === 'self') { delete n['lower']; n['kind'] = kind; }
      return undefined;
    });
  }
  return d;
}
