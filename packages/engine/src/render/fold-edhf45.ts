/**
 * edh-f-45 (Commander group F, round edh-f-45): the folds of its templates (parser/templates/zz-cloud/edh-f-45.json), called from render/fold.ts#foldAt.
 *
 * `removeAllOfThemFromIt` (CR 122.1, 603.4, 608.2c; Lightning Coils, eff.edhf45.removeAllOfThem.fromIt; family remove-all-of-them-from-it): "At the beginning of your upkeep, if ~
 * has five or more charge counters on it, remove all of them from it and create that many ... tokens": in a triggered ability whose intervening "if" counts the counters of a kind
 * on the object itself, the removal of all counters of that kind from it is also said "remove all of them from it". Only then; the step's own words stay a reading.
 */
import type { Condition, EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { alt } from './text';

/** The kind of counter an intervening "if ~ has N or more K counters on it" counts (as parser/lower/join-edhf45.ts#countersOfCondition). */
function countersOfCondition(c: Condition | undefined): string | undefined {
  if (c === undefined || c.cond !== 'matches' || Object.keys(c).length !== 3 || JSON.stringify(c.object) !== '{"ref":"self"}') return undefined;
  const k = c.filter.counters;
  if (Object.keys(c.filter).length !== 1 || k === undefined || k.kind === 'any' || k.cmp?.op !== '>=' || typeof k.cmp.value !== 'number' || k.cmp.value < 1) return undefined;
  return k.kind;
}

let insideGeneric = false;

function removeAllOfThemFromIt(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const r = list[i];
  if (insideGeneric || r?.op !== 'removeCounters' || r.count !== 'all' || r.guard !== undefined || r.upTo === true || JSON.stringify(r.from) !== '{"ref":"self"}') return null;
  if (Object.keys(r).some((k) => !['op', 'from', 'kind', 'count', 'as'].includes(k)) || r.kind !== countersOfCondition(st.interveningIf)) return null;
  // (review) only as the FIRST instruction of the list: right after the condition, "them" and "it" can only be its counters and its object
  if (i !== 0) return null;
  // the step's own renderer says it (and records the removal for "that many"); the fold only adds the second wording, and the next instruction is joined as it always is
  let own: string;
  insideGeneric = true;
  try { own = K.steps([r], st); } finally { insideGeneric = false; }
  return { clauses: [plain(alt(own, 'remove all of them from it'))], consumed: 1 };
}

/** The folds of edh-f-45 (render/fold.ts#foldAt). */
export function foldEdhF45(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return removeAllOfThemFromIt(list, i, st);
}
