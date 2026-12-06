/**
 * edh-j-7 (Commander effort, worker J7): the fold of its template (parser/templates/zz-cloud/edh-j-7.json), called from render/fold.ts#foldAtPlain.
 * The choice of a source as the effect resolves (CR 609.7a) and the one shield on the next damage that source would deal to you, which is dealt as it would be and also
 * makes ~ deal that much to that source's controller (an `insteadThen` body, CR 614.1a, 614.6), said in one sentence; only that shape, the chosen source named nowhere else.
 *
 *   `nextSourceOfChoiceInsteadAlsoDamageBack`   "The next time a source of your choice would deal damage to you this turn, instead that source deals that much damage to you and ~ deals that much damage to that source's controller." (Eye for an Eye)
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const ZONES = ['battlefield', 'stack', 'command'];

function nextSourceOfChoiceInsteadAlsoDamageBack(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const c = list[i];
  const e = list[i + 1];
  if (c?.op !== 'chooseObjects' || c.who.ref !== 'you' || c.guard !== undefined || c.as === undefined || c.min !== 1 || c.max !== 1 || c.random !== undefined || c.damageSource !== true) return null;
  if (c.perPlayer !== undefined || c.startingWith !== undefined || !same(c.from, { ref: 'each', filter: { zone: ZONES } })) return null;
  if (e?.op !== 'effect' || e.guard !== undefined || e.as !== undefined || e.effects.length !== 1 || e.duration === undefined) return null;
  const r = e.effects[0]!;
  if (r.s !== 'replace' || r.condition !== undefined || r.optional !== undefined || r.selfReplacement !== undefined) return null;
  const src = { ref: 'bound', name: c.as };
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"name":${JSON.stringify(c.as)}`))) return null;
  if (!same(r.replaces, { ev: 'damage', source: { is: src }, recipient: { player: 'you' } }) || !same(r.shield, { uses: 1 })) return null;
  const b = r.body;
  if (b.b !== 'insteadThen' || b.if !== undefined || b.otherwise !== undefined || b.do.length !== 1) return null;
  const d = b.do[0]!;
  if (d.op !== 'damage' || !same(d.source, { ref: 'self' }) || !same(d.amount, { q: 'eventAmount' }) || !same(d.to, { ref: 'controllerOf', object: src }) || Object.keys(d).some((k) => !['op', 'source', 'to', 'amount'].includes(k))) return null;
  const dur = K.dur(e.duration, st);
  return { clauses: [plain(`the next time a source of your choice would deal damage to you${dur ? ` ${dur}` : ''}, instead that source deals that much damage to you and ${K.obj(d.source, st, 'subject').text} deals that much damage to that source's controller`, { standalone: true })], consumed: 2 };
}

export function foldEdhJ7(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return nextSourceOfChoiceInsteadAlsoDamageBack(list, i, st);
}
