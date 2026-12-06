/**
 * edh-h-57 (group F, round edh-h-57): the folds of its templates (parser/templates/zz-cloud/edh-h-57.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 *
 * `groupAttacksThenDestroyIdle` (CR 508.1d, 611.2c, 603.7, 701.8a; eff.edhh57.groupAttacksIfAble.nextEnd.destroyThoseThatDidntAttack; Maddening Imp): "<creatures> attack this turn
 * if able. At the beginning of the next end step, destroy each of those creatures that didn't attack this turn.": the creatures of the description must attack this turn if able (a requirement
 * changes no characteristic, so a creature that fits the description later in the turn must attack too, CR 611.2c); "those creatures" are the objects of the description as the
 * ability resolved (CR 603.7c: the delayed trigger is about those particular objects): at the next end step each of them that did not attack this turn is destroyed.
 */
import type { EffectStep, ObjectFilter } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function groupAttacksThenDestroyIdle(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const e = list[i];
  const d = list[i + 1];
  if (e?.op !== 'effect' || d?.op !== 'delay' || typeof e.as !== 'string') return null;
  const r = e.effects.length === 1 ? e.effects[0]! : undefined;
  if (r === undefined || r.s !== 'restrict' || r.subject.ref !== 'each' || !('filter' in r.subject)) return null;
  const filter = r.subject.filter as ObjectFilter;
  if (!same(filter.types, ['Creature'])) return null; // "those creatures"
  if (!same(e, { op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'restrict', subject: { ref: 'each', filter }, mode: 'mustIfAble', action: 'attack' }], as: e.as })) return null;
  const destroy = { op: 'destroy', what: { ref: 'each', filter: { is: { ref: 'bound', name: e.as }, attackedThisTurn: false } } };
  // `capture`: the delayed trigger keeps the group the first step named (parser/lower)
  if (!same(d, { op: 'delay', when: { at: 'step', step: 'end', next: true }, do: [destroy], capture: [e.as] })) return null;
  const group = K.np(filter, st, { det: 'none', plural: true });
  return { clauses: [plain(`${group} attack this turn if able`, { standalone: true }), plain("at the beginning of the next end step, destroy each of those creatures that didn't attack this turn", { standalone: true })], consumed: 2 };
}

export function foldEdhH57(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return groupAttacksThenDestroyIdle(list, i, st);
}
