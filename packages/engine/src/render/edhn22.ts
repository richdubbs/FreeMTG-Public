/**
 * edhn22 (Commander group E, worker K=7): renderings of the shapes of round edh-n-22.
 *
 *   "Each of those creatures doesn't untap during its controller's untap step for as long as it has a paralyzation counter on it." (Dread Wight; CR 502.3, 611.2b-c, 122.1)
 *
 * Parser: zz-cloud/edh-n-22.json (eff.edhn22.eachOf.noUntap.whileCounter).
 */
import type { EffectStep } from '../types/ability';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The sentence (no final period) of a loop over a group an earlier instruction named, each member of which stays tapped as long as it has a counter of a kind, or null for any other loop. */
export function eachOfNoUntapWhileCounter(s: Extract<EffectStep, { op: 'forEach' }>, st: RenderState): string | null {
  if (s.over.ref !== 'bound' || s.do.length !== 1 || s.gather !== undefined || s.inDirection !== undefined || s.startingWith !== undefined) return null;
  const info = st.info.get(`b:${s.over.name}`);
  if (info === undefined || info.plural !== true || !info.nouns.includes('creature')) return null;
  const e = s.do[0]!;
  if (e.op !== 'effect' || e.effects.length !== 1 || e.duration === undefined || e.duration.d !== 'whileObject') return null;
  const r = e.effects[0]!;
  const d = e.duration;
  const item = { ref: 'bound', name: s.as };
  if (r.s !== 'restrict' || Object.keys(r).some((k) => !['s', 'subject', 'mode', 'action'].includes(k)) || r.mode !== 'cant' || r.action !== 'untapDuringUntapStep' || !same(r.subject, item)) return null;
  if (d.as !== 'counter' || typeof d.counter !== 'string' || d.to !== undefined || !same(d.object, item)) return null;
  return `each of those creatures doesn't untap during its controller's untap step for as long as it has a ${d.counter} counter on it`;
}

/** Is this effect a permanent grant of abilities to a group an earlier instruction named, "those creatures gain X" (said by Oracle as "Each of those creatures gains X")? */
export function isGroupGrant(s: Extract<EffectStep, { op: 'effect' }>, st: RenderState): boolean {
  if (s.duration.d !== 'permanent' || s.effects.length !== 1 || s.guard !== undefined || s.as !== undefined) return false;
  const e = s.effects[0]!;
  if (e.s !== 'continuous' || e.cda === true || e.affects.ref !== 'bound' || e.mods.length !== 1) return false;
  const m = e.mods[0]!;
  if (m.layer !== 6 || m.add === undefined || m.add.length === 0 || Object.keys(m).some((k) => k !== 'layer' && k !== 'add')) return false;
  const info = st.info.get(`b:${e.affects.name}`);
  return info !== undefined && info.plural === true && info.nouns.includes('creature');
}
