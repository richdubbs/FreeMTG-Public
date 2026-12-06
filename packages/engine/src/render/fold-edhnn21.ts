/**
 * edh-n-21: the fold of its template (parser/templates/zz-cloud/edh-n-21.json), called from render/fold.ts#foldAt. Applies only when every part is exactly what the idiom says.
 *
 * `damageThenAdditionalNextUpkeepUnlessPays` (CR 116.2, 603.7, 503.1, 120.3; Quenchable Fire): "~ deals 3 damage to target player or planeswalker. It deals an additional 3 damage to that
 * player or planeswalker at the beginning of your next upkeep step unless that player or that planeswalker's controller pays {U} before that step.": the damage now, and a delayed
 * trigger on your next upkeep that the damaged player (or the controller of the damaged planeswalker) may stop by paying at any time before it (the `payOff` of the `delay` step).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function damageThenAdditionalNextUpkeepUnlessPays(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'damage' || b?.op !== 'delay' || a.to.ref !== 'target' || a.guard !== undefined || a.as !== undefined) return null;
  if (!same(Object.keys(a).sort(), ['amount', 'op', 'source', 'to'])) return null;
  if (b.payOff === undefined || b.guard !== undefined || b.as !== undefined || b.capture !== undefined || b.duration !== undefined || b.once !== undefined || b.batch !== undefined || b.wholeBatch !== undefined || b.targets !== undefined || b.do.length !== 1) return null;
  if (!same(b.when, { at: 'step', step: 'upkeep', next: true, whose: { ref: 'you' } })) return null;
  if (!same(b.payOff.who, { ref: 'controllerOf', object: a.to, orPlayer: true }) || !same(Object.keys(b.payOff.cost), ['mana'])) return null;
  const d = b.do[0]!;
  if (d.op !== 'damage' || d.guard !== undefined || d.as !== undefined || !same(d.source, a.source) || !same(d.to, a.to) || !same(Object.keys(d).sort(), ['amount', 'op', 'source', 'to'])) return null;
  K.obj(a.to, st, 'object'); // the target counts as used; the idiom's own words name it (the render gate compares them with the Oracle text)
  const tgt = 'target player or planeswalker'; // the target phrase as written, and the target counts as used
  const first = K.obj(a.source, st, 'subject').text;
  const cost = K.costVerbs(b.payOff.cost, st, 'sg'); // "pays {U}"
  return {
    clauses: [
      plain(`${first} deals ${K.qty(a.amount, st)} damage to ${tgt}`, { standalone: true }),
      plain(`it deals an additional ${K.qty(d.amount, st)} damage to that player or planeswalker at the beginning of your next upkeep step unless that player or that planeswalker's controller ${cost} before that step`, { standalone: true }),
    ],
    consumed: 2,
  };
}

/** The folds of edh-n-21 (render/fold.ts#foldAt). */
export function foldEdhNn21(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return damageThenAdditionalNextUpkeepUnlessPays(list, i, st);
}
