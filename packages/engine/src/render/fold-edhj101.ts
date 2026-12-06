/**
 * edh-j-101: the folds of its templates (parser/templates/zz-cloud/edh-j-101.json), called from render/fold.ts#foldAt. Each applies only when every part is exactly what the idiom says.
 *
 * `loseNextDrawStepUnlessPaysBefore` (CR 116.2, 603.7, 504.1, 119.3; Glass Asp, Nafs Asp; eff.edhj101.player.loses.nextDrawStep.unlessPaysBefore): "That player loses 2 life at the
 * beginning of their next draw step unless they pay {2} before that step.": a delayed trigger on that player's next draw step that the player may stop by paying the mana at any time
 * before it (the `payOff` of the `delay` step, a special action).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import { alt } from './text';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function loseNextDrawStepUnlessPaysBefore(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'delay' || s.payOff === undefined || s.guard !== undefined || s.as !== undefined || s.capture !== undefined || s.duration !== undefined || s.once !== undefined || s.batch !== undefined || s.wholeBatch !== undefined || s.targets !== undefined || s.do.length !== 1) return null;
  const w = s.when as { at?: string; step?: string; next?: boolean; whose?: unknown };
  if (w.at !== 'step' || w.step !== 'draw' || w.next !== true || w.whose === undefined || Object.keys(w).length !== 4) return null;
  if (!same(s.payOff.who, w.whose) || !same(Object.keys(s.payOff.cost), ['mana'])) return null;
  const lose = s.do[0]!;
  if (lose.op !== 'loseLife' || lose.guard !== undefined || lose.as !== undefined || !same(lose.who, w.whose)) return null;
  const ref = (w.whose as { ref?: string }).ref; // one player only: a group would make no record (effects/handlers/lasting.ts), so it is no reading
  if (ref === undefined || ref === 'each' || ref === 'opponents' || ref === 'players') return null;
  const who = K.player(w.whose as never, st, 'subject');
  if (who.person !== 'sg') return null;
  const n = K.qty(lose.amount, st);
  const cost = K.costVerbs(s.payOff.cost, st, 'pl'); // "pay {2}"
  return { clauses: [plain(`${who.text} loses ${n} life at the beginning of their next draw step unless they ${cost} before ${alt('that step', 'that draw step')}`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-j-101 (render/fold.ts#foldAt). */
export function foldEdhJ101(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return loseNextDrawStepUnlessPaysBefore(list, i, st);
}
