/**
 * edh-e-92 render folds: shapes only this round's templates build (parser/templates/zz-cloud/edh-e-92.json). Each returns null for any other shape, so the general renderers then say it
 * or refuse. No value is imported from render/fold.ts (it imports this file).
 */
import type { EffectStep, ObjectFilter } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * edh-e-92 (CR 701.8a, 608.2b, 608.2c; Blow Your House Down, eff.edhe92.destroy.anyOfThemThatAre): "Destroy any of them that are Walls.": of the objects an earlier sentence targeted, the
 * ones that match the description are destroyed (the others are left alone). Only that exact shape: a forEach over one target with one `if` of a `matches` test of the bound object and a destroy.
 */
function destroyAnyOfThemThatAre(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const step = list[i];
  if (step?.op !== 'forEach' || step.guard !== undefined || step.over.ref !== 'target' || step.gather !== undefined || step.inDirection !== undefined || step.do.length !== 1) return null;
  const inner = step.do[0];
  if (inner?.op !== 'if' || inner.guard !== undefined || inner.else !== undefined || inner.intervening !== undefined || inner.then.length !== 1) return null;
  const bound = { ref: 'bound', name: step.as };
  const cond = inner.cond as { cond?: string; object?: unknown; filter?: ObjectFilter };
  if (cond.cond !== 'matches' || !same(cond.object, bound) || cond.filter === undefined || Object.keys(cond).length !== 3) return null;
  const d = inner.then[0];
  if (d?.op !== 'destroy' || d.guard !== undefined || !same(d.what, bound) || d.regeneration !== undefined) return null;
  const np = K.np(cond.filter, st, { det: 'none', plural: true });
  return { clauses: [plain(`destroy any of them that are ${np}`, { standalone: true })], consumed: 1 };
}

/** The folds of this round's templates, called from render/fold.ts#foldAtPlain. */
export function foldEdhE92(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return destroyAnyOfThemThatAre(list, i, st);
}
