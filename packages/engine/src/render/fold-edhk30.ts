/**
 * edh-k-30 (CR 120.10, 614.1a, 701.28a; Megatron, Tyrant): the fold of its template (parser/templates/zz-cloud/edh-k-30.json), called from render/fold.ts#foldAt.
 * "~ deals N damage to target creature. If excess damage would be dealt to that creature this way, instead that damage is dealt to that creature's controller and you
 * convert ~.": a damage step to one target with `excessToController` and a name, then an `if` on that name's excess damage whose only step converts an object. Exactly those two
 * steps; nothing after them may read the name.
 */
import type { EffectStep } from '../types/ability';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

export function foldEdhK30(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [d, f] = [list[i], list[i + 1]];
  if (d?.op !== 'damage' || f?.op !== 'if' || d.excessToController !== true || d.as === undefined || d.guard !== undefined || d.to.ref !== 'target') return null;
  if (f.guard !== undefined || f.as !== undefined || f.else !== undefined || f.then.length !== 1) return null;
  const c = f.cond;
  if (c.cond !== 'compare' || c.op !== '>' || c.right !== 0 || typeof c.left !== 'object' || c.left.q !== 'excessDamage' || c.left.step !== d.as || c.left.to !== undefined) return null;
  const conv = f.then[0]!;
  if (conv.op !== 'changeFace' || conv.to !== 'convert' || conv.guard !== undefined || conv.as !== undefined || conv.manifest !== undefined) return null;
  if (JSON.stringify(list.slice(i + 2)).includes(`"${d.as}"`)) return null;
  const { excessToController: _flag, as: _as, ...plain } = d;
  const damage = K.clause(plain as EffectStep, st);
  const what = K.obj(conv.what, st, 'object');
  const tail = `. If excess damage would be dealt to that creature this way, instead that damage is dealt to that creature's controller and you convert ${what.text}`;
  return { clauses: [{ ...damage, imp: damage.imp + tail, sub: damage.sub + tail, ...(damage.have !== undefined ? { have: damage.have + tail } : {}), standalone: true }], consumed: 2 };
}
