/**
 * edh-k-29 (Commander group E, part K=4): the fold of its template eff.edhk29.counter.self.andNoteManaSpent, called from render/fold.ts#foldAt. As every fold, it applies only
 * when every part is exactly what the idiom says. No value import of render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import type { Folded } from './fold';
import { plain } from './clause';
import { K } from './kernel';
import type { RenderState } from './state';

/**
 * Ice Cauldron (CR 122.1, 106.1, 602.2b, 607.2d): "Put a charge counter on this artifact and note the type and amount of mana spent to pay this activation cost.": one counter of a kind put
 * on the object itself, then the note of the mana spent, said as one sentence.
 */
function counterAndNoteMana(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const put = list[i];
  const note = list[i + 1];
  if (put?.op !== 'putCounters' || note?.op !== 'chooseValue' || note.what !== 'manaSpent') return null;
  if (put.guard !== undefined || put.as !== undefined || put.count !== 1 || put.on.ref !== 'self' || Object.keys(put.on).length !== 1) return null;
  const a = K.steps([put], st, { nested: true, sentences: true });
  const b = K.steps([note], st, { nested: true, sentences: true });
  return { clauses: [plain(`${a} and ${b}`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-k-29 (render/fold.ts#foldAt). */
export function foldEdhK29(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return counterAndNoteMana(list, i, st);
}
