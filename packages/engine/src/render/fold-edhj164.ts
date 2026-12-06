/**
 * edh-j-164 (CR 702.62a, 601.2i, 113.6k, 701.16a; cites from memory, unverified): the fold of the existing templates (eff.p2cs1.exile.withCounters, eff.t76.gain.perm, eff.stdfra.then.effects), called from
 * render/fold.ts#foldAt. "Exile it with three time counters on it. It gains suspend. Then investigate." (Rory Williams): the spell that was cast is moved to exile with time counters
 * and gains suspend there, then its controller investigates. Applies only when every part is exactly that.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function foldEdhJ164(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [m, g, inv] = [list[i], list[i + 1], list[i + 2]];
  if (m?.op !== 'move' || m.as === undefined || m.guard !== undefined || m.until !== undefined || !same(m.what, { ref: 'event', role: 'spell' })) return null;
  const to = m.to as { zone: string; counters?: { kind: string; count: unknown }[] };
  if (to.zone !== 'exile' || Object.keys(to).length !== 2 || to.counters?.length !== 1 || to.counters[0]!.kind !== 'time' || Object.keys(to.counters[0]!).length !== 2) return null;
  if (g?.op !== 'effect' || g.guard !== undefined || g.as !== undefined || !same(g.duration, { d: 'permanent' }) || g.effects.length !== 1) return null;
  if (!same(g.effects[0], { s: 'continuous', affects: { ref: 'bound', name: m.as }, mods: [{ layer: 6, add: [{ kind: 'keyword', keyword: 'suspend', text: 'suspend' }] }] })) return null;
  if (inv?.op !== 'action' || inv.guard !== undefined || inv.action !== 'investigate' || !same(inv.who, { ref: 'you' })) return null;
  if (list.slice(i + 3).some((x) => JSON.stringify(x).includes(`"${m.as}"`))) return null;
  const n = K.qty(to.counters[0]!.count as never, st);
  return { clauses: [plain(`exile it with ${n} time counters on it. it gains suspend. then investigate`, { standalone: true })], consumed: 3 };
}
