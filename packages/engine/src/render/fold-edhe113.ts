/**
 * edh-e-113 (Commander group E, group counters/battles): the folds of its templates (parser/templates/zz-cloud/edh-e-113.json), called from render/fold.ts#foldAt.
 * Each applies only when every part is exactly what the idiom says, with no guard, name, duration or link on any step it does not expect.
 */
import type { EffectStep } from '../types/ability';
import { acting } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const keysAre = (o: object, keys: string[]): boolean => Object.keys(o).filter((k) => (o as Record<string, unknown>)[k] !== undefined).sort().join(',') === [...keys].sort().join(',');

/**
 * `battleDefenseCountersByProtector` (CR 310.1, 310.4, 310.9, 310.12, 122.1, 608.2c; Portent Tracker, Etched Host Doombringer, eff.edhe113.chooseBattle.defenseCountersByProtector):
 * "Choose target battle. If an opponent protects it, remove a defense counter from it. Otherwise, put a defense counter on it.": the one target battle; as the ability resolves, an opponent's
 * battle loses N defense counters, any other (yours, or one nobody protects) gains N. Only that exact shape.
 */
function battleDefenseCountersByProtector(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const f = list[i];
  if (f?.op !== 'if' || !keysAre(f, ['op', 'cond', 'then', 'else']) || f.then.length !== 1 || f.else?.length !== 1) return null;
  const c = f.cond;
  if (c.cond !== 'matches' || c.object.ref !== 'target' || !same(c.filter, { protector: 'opponent' })) return null;
  const t = c.object;
  const spec = st.specs.get(t.id);
  if (spec === undefined || spec.kind !== 'object' || spec.min !== 1 || spec.max !== 1 || !same(spec.filter, { types: ['Battle'] })) return null;
  const [r, p] = [f.then[0]!, f.else[0]!];
  if (r.op !== 'removeCounters' || !keysAre(r, ['op', 'from', 'kind', 'count']) || !same(r.from, t) || r.kind !== 'defense' || typeof r.count !== 'number') return null;
  if (p.op !== 'putCounters' || !keysAre(p, ['op', 'on', 'kind', 'count']) || !same(p.on, t) || p.kind !== 'defense' || typeof p.count !== 'number') return null;
  const said = (n: number): string => (n === 1 ? 'a defense counter' : `${K.qty(n, st)} defense counters`);
  st.used.add(t.id);
  const text = `choose target battle. if an opponent protects it, remove ${said(r.count)} from it. otherwise, put ${said(p.count)} on it`;
  return { clauses: [acting('x', text, text, { standalone: true })], consumed: 1 };
}

/**
 * `preventBySourceSharingColorWithExiled` (CR 615.1, 609.7a, 611.2a, 105.4, 607.2a; Mourner's Shield, eff.edhe113.prevent.bySourceOfYourChoice.sharesColorWithExiled): "Prevent all damage
 * that would be dealt this turn by a source of your choice that shares a color with the exiled card.": you choose one source (on the battlefield or the stack) that shares a color with the
 * card the object's linked ability exiled, and all damage it would deal this turn is prevented. Only that exact shape.
 */
function preventBySourceSharingColorWithExiled(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, e] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseObjects' || a.as === undefined || !keysAre(a, ['op', 'who', 'from', 'min', 'max', 'as', 'damageSource']) || a.damageSource !== true || !same(a.who, { ref: 'you' }) || a.min !== 1 || a.max !== 1 || a.from.ref !== 'each') return null;
  if (!same(a.from.filter, { zone: ['battlefield', 'stack', 'command'], sharesWith: { with: { ref: 'linked', link: 'exiled' }, quality: 'color' } })) return null;
  if (e?.op !== 'effect' || !keysAre(e, ['op', 'duration', 'effects']) || !same(e.duration, { d: 'endOfTurn' })) return null;
  if (!same(e.effects, [{ s: 'replace', replaces: { ev: 'damage', source: { is: { ref: 'bound', name: a.as } } }, body: { b: 'prevent', amount: 'all' } }])) return null;
  const text = 'prevent all damage that would be dealt this turn by a source of your choice that shares a color with the exiled card';
  return { clauses: [acting('you', text, text, { standalone: true })], consumed: 2 };
}

export function foldEdhE113(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return battleDefenseCountersByProtector(list, i, st) ?? preventBySourceSharingColorWithExiled(list, i, st);
}
