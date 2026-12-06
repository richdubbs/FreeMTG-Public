/**
 * edh-e-106 (Commander group E): the folds of its templates (parser/templates/zz-cloud/edh-e-106.json), called from render/fold.ts#foldAt. Each applies only when every part is
 * exactly what the idiom says. The players are the ones an earlier "For each player, choose friend or foe." chose that word for (`chose` of the link `friendOrFoe`).
 *
 * `eachReturnsOwn` (CR 608.2d, 101.4, 400.7; Zndrsplt's Judgment, eff.edhe106.each*.returnsOwnToHand): "Each foe returns a creature they control to its owner's hand."
 * `eachCopiesOwn` (CR 608.2d, 101.4, 707.2; Zndrsplt's Judgment, eff.edhe106.each*.copyOwn): "Each friend creates a token that's a copy of a creature they control."
 * `eachChoosesTapsRest` (CR 608.2d, 101.4, 701.26a; Regna's Sanction, eff.edhe106.each*.chooseUntappedTapRest): "Each foe chooses one untapped creature they control, then taps the rest."
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** "friend" or "foe" for the group a `perPlayer` names, else null. */
function word(per: unknown): 'friend' | 'foe' | null {
  const p = per as { ref?: string; link?: string; value?: string } | undefined;
  if (p === undefined || p.ref !== 'chose' || p.link !== 'friendOrFoe' || Object.keys(p).length !== 3) return null;
  return p.value === 'friend' || p.value === 'foe' ? p.value : null;
}

const CLEAN = (s: { guard?: unknown; random?: unknown; groupLimit?: unknown; link?: unknown; startingWith?: unknown; distinct?: unknown }): boolean =>
  s.guard === undefined && s.random === undefined && s.groupLimit === undefined && s.link === undefined && s.startingWith === undefined && s.distinct === undefined;

function eachReturnsOwn(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, m] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseObjects' || m?.op !== 'move' || c.as !== 'returned' || !CLEAN(c) || m.guard !== undefined) return null;
  const w = word(c.perPlayer);
  if (w === null || !same(c.who, { ref: 'iterating' }) || c.min !== 1 || c.max !== 1 || c.from.ref !== 'each') return null;
  if (!same(m.what, { ref: 'bound', name: c.as }) || !same(m.to, { zone: 'hand' }) || m.as !== undefined || m.until !== undefined || m.link !== undefined || m.remember !== undefined) return null;
  return { clauses: [plain(`each ${w} returns ${K.np(c.from.filter, st, { det: 'a' })} to its owner's hand`)], consumed: 2 };
}

function eachCopiesOwn(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, f] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseObjects' || f?.op !== 'forEach' || c.as !== 'copied' || !CLEAN(c) || f.guard !== undefined) return null;
  const w = word(c.perPlayer);
  if (w === null || !same(c.who, { ref: 'iterating' }) || c.min !== 1 || c.max !== 1 || c.from.ref !== 'each' || !same(f.over, c.perPlayer) || f.as !== 'copier' || f.do.length !== 1) return null;
  const [cp] = f.do;
  if (cp?.op !== 'copy' || cp.result !== 'token' || cp.count !== 1 || !same(cp.who, { ref: 'bound', name: 'copier' })) return null;
  if (!same(cp.what, { ref: 'each', filter: { is: { ref: 'bound', name: 'copied' }, controller: { ref: 'bound', name: 'copier' } } }) || Object.keys(cp).some((k) => !['op', 'what', 'result', 'who', 'count'].includes(k))) return null;
  return { clauses: [plain(`each ${w} creates a token that's a copy of ${K.np(c.from.filter, st, { det: 'a' })}`)], consumed: 2 };
}

function eachChoosesTapsRest(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, t] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseObjects' || t?.op !== 'tap' || c.as !== 'kept' || !CLEAN(c) || t.guard !== undefined || t.attacking !== undefined || t.changedOnly !== undefined) return null;
  const w = word(c.perPlayer);
  if (w === null || !same(c.who, { ref: 'iterating' }) || c.min !== 1 || c.max !== 1 || c.from.ref !== 'each') return null;
  if (!same(c.from.filter, { types: ['Creature'], tapped: false, controller: { ref: 'iterating' } })) return null;
  if (!same(t.what, { ref: 'each', filter: { types: ['Creature'], controller: c.perPlayer, not: { is: { ref: 'bound', name: 'kept' } } } })) return null;
  return { clauses: [plain(`each ${w} chooses one ${K.np(c.from.filter, st, { det: 'none' })}, then taps the rest`)], consumed: 2 };
}

export function foldEdhE106(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachReturnsOwn(list, i, st) ?? eachCopiesOwn(list, i, st) ?? eachChoosesTapsRest(list, i, st);
}
