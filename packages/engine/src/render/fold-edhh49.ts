/**
 * edh-h-49 (Commander group F, third wave): the folds of its templates (parser/templates/zz-cloud/edh-h-49.json), called from render/fold.ts#foldAt. Each applies only when
 * every part is exactly what the idiom says.
 *
 * `counterThenThirdResolutionFights` (CR 603.12, 608.2c, 701.14a; Gimli, Mournful Avenger, eff.edhh49.putCounterOnSelf.whenResolvesThirdTime.selfFights): "put a +1/+1 counter on ~. When
 * this ability resolves for the third time this turn, ~ fights up to one target creature you don't control.": one counter on the object itself, then a reflexive trigger that waits
 * for nothing the counter did (`when.always`), only for this being the third resolution of the ability this turn; its target is chosen as it is put on the stack.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function counterThenThirdResolutionFights(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [put, rf] = [list[i], list[i + 1]];
  if (put?.op !== 'putCounters' || rf?.op !== 'reflexive' || put.as === undefined || put.kind === 'any') return null;
  if (!same(put, { op: 'putCounters', on: { ref: 'self' }, kind: put.kind, count: 1, as: put.as })) return null;
  if (!same(rf.when, { did: put.as, if: { cond: 'compare', left: { q: 'resolvedThisTurn' }, op: '==', right: 3 }, always: true }) || rf.modes !== undefined || rf.guard !== undefined || rf.as !== undefined) return null;
  if (rf.targets.length !== 1 || rf.do.length !== 1) return null;
  const f = rf.do[0]!;
  if (f.op !== 'fight' || !same(f, { op: 'fight', a: { ref: 'self' }, b: { ref: 'target', id: rf.targets[0]!.id } })) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"${put.as}"`))) return null;
  const first = K.steps([{ ...put, as: undefined } as EffectStep], st, {});
  const outer = st.specs.get(rf.targets[0]!.id);
  st.specs.set(rf.targets[0]!.id, rf.targets[0]!); // the reflexive trigger's own target, announced as it is put on the stack
  try {
    const whom = K.obj({ ref: 'target', id: rf.targets[0]!.id }, st, 'object').text;
    return { clauses: [plain(`${first}. when this ability resolves for the third time this turn, ~ fights ${whom}`, { standalone: true })], consumed: 2 };
  } finally {
    if (outer === undefined) st.specs.delete(rf.targets[0]!.id); else st.specs.set(rf.targets[0]!.id, outer);
  }
}

/** The folds of edh-h-49 (render/fold.ts#foldAt). */
export function foldEdhH49(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return counterThenThirdResolutionFights(list, i, st);
}
