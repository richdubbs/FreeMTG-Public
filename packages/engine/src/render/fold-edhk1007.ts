/**
 * Round edh-k-1007 (Commander group E, worker P6): the fold of the steps its template builds (render/fold.ts#foldAt tries `foldEdhK1007` after the other slices' own folds).
 * A fold applies only when every part is exactly what the idiom says. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/**
 * `lookHandCastOneFree` (CR 402.3, 601.2a, 608.2g, 118.9; Kuroki, Thief of Talents, template eff.edhk1007.lookHand.castOneFree): "Look at that player's hand and you may cast a spell from their
 * hand without paying its mana cost." Exactly the two steps that template builds: your look at the whole hand of one player (not you) and your optional free cast of one spell of that same hand.
 */
function lookHandCastOneFree(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [look, cast] = list.slice(i, i + 2);
  if (look?.op !== 'look' || cast?.op !== 'cast' || look.guard !== undefined || cast.guard !== undefined || look.as !== undefined) return null;
  if (look.at.ref !== 'each' || look.at.filter.owner === undefined || look.at.filter.owner === 'you') return null;
  if (!same(look, { op: 'look', who: { ref: 'you' }, at: { ref: 'each', filter: { zone: 'hand', owner: look.at.filter.owner } } })) return null;
  if (!same(cast, { op: 'cast', who: { ref: 'you' }, what: { ref: 'each', filter: { zone: 'hand', owner: look.at.filter.owner } }, free: true, optional: true, select: { max: 1 } })) return null;
  const first = K.steps([look], st, { actor: undefined });
  return { clauses: [plain(`${first} and you may cast a spell from their hand without paying its mana cost`, { standalone: true })], consumed: 2 };
}

export function foldEdhK1007(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return lookHandCastOneFree(list, i, st);
}
