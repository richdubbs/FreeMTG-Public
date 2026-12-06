/**
 * edh-j-162 (Commander group B/D, part 162): the fold of its template (parser/templates/zz-cloud/edh-j-162.json), called from render/fold.ts#foldAt. It applies only when every
 * part is exactly what the idiom says, with no guard, link or duration on any step.
 */
import type { EffectStep } from '../types/ability';
import { acting } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `gainControlThenAttachThemToAnotherCreature` (CR 701.3a-b, 303.4a, 608.2d, 611.2c; Fumble, eff.edhj162.gainControl.all.thenAttachThem.anotherCreature): "Gain control of all Auras and
 * Equipment that were attached to it, then attach them to another creature.": three steps, the permanent change of control of a group (named), your choice of exactly one creature, and the
 * attachment of that same group to it.
 */
function gainControlThenAttach(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [g, c, a] = [list[i], list[i + 1], list[i + 2]];
  if (g?.op !== 'effect' || g.as === undefined || g.guard !== undefined || c?.op !== 'chooseObjects' || a?.op !== 'attach') return null;
  if (c.guard !== undefined || c.as === undefined || a.guard !== undefined || a.as !== undefined || a.hostAs !== undefined || a.asCreature !== undefined) return null;
  if (!same(c.who, { ref: 'you' }) || c.min !== 1 || c.max !== 1 || c.random !== undefined || c.distinct !== undefined || c.groupLimit !== undefined || c.perPlayer !== undefined || c.startingWith !== undefined) return null;
  if (c.from.ref !== 'each' || !same(c.from.filter, { types: ['Creature'], attachableFromAll: { ref: 'bound', name: g.as } })) return null;
  if (!same(a.what, { ref: 'bound', name: g.as }) || !same(a.to, { ref: 'bound', name: c.as })) return null;
  const first = K.clause({ ...g, as: undefined } as EffectStep, st);
  const text = `${first.sub}, then attach them to another creature`;
  return { clauses: [acting('x', text, text, { standalone: true })], consumed: 3 };
}

export function foldEdhJ162(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return gainControlThenAttach(list, i, st);
}
