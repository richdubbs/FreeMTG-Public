/**
 * edh-j-394 (CR 707.2, 303.4f, 301.5c, 111.1, 608.2c): the folds of its templates (parser/templates/zz-cloud/edh-j-394.json), called from render/fold.ts#foldAt. As every fold, one
 * applies only when every part is exactly what the idiom says. No value import of render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * "For each Aura and Equipment attached to ~, create a token that's a copy of it attached to Stangg Twin.": a `forEach` over the Auras and Equipment attached to the source, one token
 * copy of the element made by "you" that enters attached to the named token the creation step just before it made (bound under the copy's `attachTo`).
 */
function forEachAuraEquipmentCopyAttached(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const f = list[i];
  const prev = list[i - 1];
  if (f?.op !== 'forEach' || f.guard !== undefined || f.inDirection !== undefined || f.over.ref !== 'each' || !('filter' in f.over) || f.do.length !== 1) return null;
  const flt = f.over.filter;
  if (flt === undefined || Object.keys(flt).sort().join(',') !== 'attachedToObject,subtypes' || !same(flt.subtypes, ['Aura', 'Equipment']) || !same(flt.attachedToObject, { ref: 'self' })) return null;
  const c = f.do[0]!;
  if (c.op !== 'copy' || c.result !== 'token' || !same(c.who, { ref: 'you' }) || !same(c.what, { ref: 'bound', name: f.as })) return null;
  if (c.attachTo?.ref !== 'bound' || prev?.op !== 'createToken' || prev.as !== c.attachTo.name || prev.token.name === undefined || prev.guard !== undefined) return null;
  if (Object.keys(c).sort().join(',') !== 'as,attachTo,op,result,what,who' || c.as !== f.gather) return null;
  return { clauses: [plain(`for each aura and equipment attached to ~, create 1 token that is 1 copy of it attached to ${prev.token.name}`, { standalone: true })], consumed: 1 };
}

/**
 * "Sacrifice all tokens created this way at the beginning of the next end step.": the delayed sacrifice of the union of the named token the creation step bound and the copies the `forEach` just before
 * it gathered (template eff.edhj394.sacrificeCreatedThisWay.nextEnd), both captured for the delayed ability.
 */
function sacrificeTokensCreatedThisWay(list: EffectStep[], i: number): Folded | null {
  const d = list[i];
  const f = list[i - 1];
  const made = list[i - 2];
  if (d?.op !== 'delay' || d.guard !== undefined || f?.op !== 'forEach' || f.gather === undefined || made?.op !== 'createToken' || made.as === undefined) return null;
  const want = {
    op: 'delay', when: { at: 'step', step: 'end', next: true },
    do: [{ op: 'sacrifice', what: { ref: 'union', of: [{ ref: 'bound', name: made.as }, { ref: 'bound', name: f.gather }] } }],
    capture: [made.as, f.gather],
  };
  if (!same({ ...d, capture: [...(d.capture ?? [])].sort() }, { ...want, capture: [...want.capture].sort() })) return null;
  return { clauses: [plain('sacrifice all tokens created this way at the beginning of the next end step', { standalone: true })], consumed: 1 };
}

/** The folds of edh-j-394 (render/fold.ts#foldAt). */
export function foldEdhJ394(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return forEachAuraEquipmentCopyAttached(list, i, st) ?? sacrificeTokensCreatedThisWay(list, i);
}
