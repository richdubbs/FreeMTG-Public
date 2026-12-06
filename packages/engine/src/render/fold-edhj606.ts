/**
 * edh-j-606 (CR 603.12, 608.2c, 608.2h, 701.21a, 707.2, 303.4f; Three Dog, Galaxy News DJ; template eff.edhj606.forEach.copyOfSacrificedAttached): the reflexive trigger of a payment that sacrificed one
 * object, "When you sacrifice an Aura this way, for each other attacking creature you control, create a token that's a copy of that Aura attached to that creature.": a `reflexive` step that waits
 * for the `pay` step right before it, whose one part sacrifices one object, with one `forEach` that makes a token copy of the sacrificed object, attached to the element. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function copyOfSacrificedAttached(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [p, r] = [list[i - 1], list[i]];
  if (p?.op !== 'pay' || r?.op !== 'reflexive' || p.as === undefined || r.when.did !== p.as || r.when.if !== undefined || r.when.always !== undefined || r.targets.length !== 0 || r.modes !== undefined || r.guard !== undefined || r.as !== undefined || r.do.length !== 1) return null;
  const parts = p.cost.other ?? [];
  const s = parts[0];
  if (parts.length !== 1 || s?.kind !== 'sacrifice' || s.self === true || s.count !== 1 || s.atLeast !== undefined || s.distinctNames === true) return null;
  const f = r.do[0]!;
  if (f.op !== 'forEach' || f.guard !== undefined || f.gather !== undefined || f.inDirection !== undefined || f.over.ref !== 'each' || !('filter' in f.over) || f.over.filter === undefined || f.do.length !== 1) return null;
  const c = f.do[0]!;
  if (c.op !== 'copy' || c.result !== 'token' || c.lastOnBattlefield !== true || !same(c.who, { ref: 'you' }) || !same(c.what, { ref: 'costSacrificed' }) || !same(c.attachTo, { ref: 'bound', name: f.as })) return null;
  if (Object.keys(c).sort().join(',') !== 'attachTo,lastOnBattlefield,op,result,what,who') return null;
  const kind = { ...s.filter, attachedToObject: undefined }; // the Aura is said attached to the source by the payment right before; this sentence names its kind only
  const sacrificed = K.np(kind, st, { det: 'a' });
  const group = K.np(f.over.filter, st, { det: 'none' });
  return { clauses: [plain(`when you sacrifice ${sacrificed} this way, for each ${group}, create 1 token that is 1 copy of that ${K.nounsOf(kind)[0] ?? 'permanent'} attached to that creature`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-j-606 (render/fold.ts#foldAt). */
export function foldEdhJ606(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return copyOfSacrificedAttached(list, i, st);
}
