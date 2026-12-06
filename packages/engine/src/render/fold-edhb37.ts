/**
 * edh-b-37: the folds of its templates (parser/templates/zz-cloud/edh-b-37.json), called from render/fold.ts#foldAt. CR cites checked against the CR text of 2026-09-25.
 * This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 *
 * `destroyUnlessColorsDiffer` (CR 701.8a, 105.2, 608.2h; Dead Ringers, eff.edhb37.destroy.unlessColorsDiffer): "Destroy two target nonblack creatures unless either one is a
 * color the other isn't. They can't be regenerated.": the objects are destroyed only if they all have exactly the same colors (ruling 2004-10-04: the same color or
 * combination of colors, both colorless too; checked on resolution). Only that exact shape: one `if` on the `share` condition `allColors` of two, whose one instruction
 * destroys the same objects, which are the two targets of one target phrase.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function destroyUnlessColorsDiffer(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || s.guard !== undefined || s.else !== undefined || Object.keys(s).some((k) => !['op', 'cond', 'then'].includes(k)) || s.then.length !== 1) return null;
  const c = s.cond;
  if (c.cond !== 'share' || c.what !== 'allColors' || c.count !== 2) return null;
  const d = s.then[0]!;
  if (d.op !== 'destroy' || d.guard !== undefined || !same(d.what, c.of) || Object.keys(d).some((k) => !['op', 'what', 'regeneration'].includes(k))) return null;
  if (d.regeneration !== undefined && d.regeneration !== 'cant') return null;
  // exactly two targets of one target phrase ("two target ..."): any other object phrase has no such wording (the sentence stays manual)
  const spec = d.what.ref === 'target' ? st.specs.get(d.what.id) : undefined;
  if (spec === undefined || spec.min !== 2 || spec.max !== 2) return null;
  const what = K.obj(d.what, st, 'object').text;
  return { clauses: [plain(`destroy ${what} unless either one is a color the other isn't${d.regeneration === 'cant' ? ". they can't be regenerated" : ''}`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-b-37 (render/fold.ts#foldAt). */
export function foldEdhB37(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return destroyUnlessColorsDiffer(list, i, st);
}
