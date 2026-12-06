/**
 * edh-j-371: the folds of its templates (parser/templates/zz-cloud/edh-j-371.json), called from render/fold.ts#foldAt. Each applies only when every part is exactly what the idiom says.
 *
 * `getsAnotherPoisonNextUpkeepUnlessPaysBefore` (CR 116.2, 603.7, 503.1, 122.1f; Sabertooth Cobra; eff.edhj371.player.getsAnotherPoison.nextUpkeep.unlessPaysBefore): "The player gets another
 * poison counter at the beginning of their next upkeep unless they pay {2} before that step.": a delayed trigger on that player's next upkeep that the player may stop by paying the mana at
 * any time before it (the `payOff` of the `delay` step, a special action).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function getsAnotherPoisonNextUpkeepUnlessPaysBefore(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'delay' || s.payOff === undefined || s.guard !== undefined || s.as !== undefined || s.capture !== undefined || s.duration !== undefined || s.once !== undefined || s.batch !== undefined || s.wholeBatch !== undefined || s.targets !== undefined || s.do.length !== 1) return null;
  const w = s.when as { at?: string; step?: string; next?: boolean; whose?: unknown };
  if (w.at !== 'step' || w.step !== 'upkeep' || w.next !== true || w.whose === undefined || Object.keys(w).length !== 4) return null;
  if (!same(s.payOff.who, w.whose) || !same(Object.keys(s.payOff.cost), ['mana'])) return null;
  const poison = s.do[0]!;
  if (poison.op !== 'putCounters' || poison.guard !== undefined || poison.as !== undefined || poison.kind !== 'poison' || poison.count !== 1 || !same(poison.on, w.whose)) return null;
  if (Object.keys(poison).sort().join() !== 'count,kind,on,op') return null;
  const ref = (w.whose as { ref?: string }).ref; // one player only: a group would make no record (effects/handlers/lasting.ts), so it is no reading
  if (ref === undefined || ref === 'each' || ref === 'opponents' || ref === 'players') return null;
  const who = K.player(w.whose as never, st, 'subject');
  if (who.person !== 'sg') return null;
  const cost = K.costVerbs(s.payOff.cost, st, 'pl'); // "pay {2}"
  return { clauses: [plain(`${who.text} gets another poison counter at the beginning of their next upkeep unless they ${cost} before that step`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-j-371 (render/fold.ts#foldAt). */
export function foldEdhJ371(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return getsAnotherPoisonNextUpkeepUnlessPaysBefore(list, i, st);
}
