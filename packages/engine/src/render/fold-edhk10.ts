/**
 * edh-k-10: the folds of its templates (parser/templates/zz-cloud/edh-k-10.json), called from render/fold.ts#foldAt. Every fold compares the whole step JSON, so the card's words are
 * printed for that program only.
 *
 * `leadingAttachedCopy` (CR 707.2, 613.1a, 611.2a, 608.2d; eff.edhk10.dur.mayHaveBecomeCopy; Blade of Shared Souls): "for as long as ~ remains attached to it, you may have that creature
 * become a copy of another target creature you control.": your option, in a trigger of ~ becoming attached to a creature, that the creature (the event's object) becomes a copy of an
 * object for as long as ~ stays attached; the duration is said first.
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function leadingAttachedCopy(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  if (m?.op !== 'may' || !same(m.who, { ref: 'you' }) || m.do.length !== 1 || m.otherwise !== undefined || m.guard !== undefined) return null;
  const e = m.do[0];
  if (e?.op !== 'effect' || !same(e.duration, { d: 'whileSource', as: 'attached' }) || e.effects.length !== 1) return null;
  const c = e.effects[0];
  if (c?.s !== 'continuous' || !same(c.affects, { ref: 'event', role: 'object' }) || c.mods.length !== 1) return null;
  const mod = c.mods[0] as { layer?: unknown; copyOf?: ObjRef };
  if (Object.keys(mod).sort().join() !== 'copyOf,layer' || mod.layer !== '1a' || mod.copyOf === undefined) return null;
  const subject = K.obj(c.affects as ObjRef, st, 'object').text;
  const from = K.obj(mod.copyOf, st, 'object').text;
  return { clauses: [plain(`for as long as ~ remains attached to it, you may have ${subject} become a copy of ${from}`, { standalone: true })], consumed: 1 };
}

export function foldEdhK10(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return leadingAttachedCopy(list, i, st);
}
