/**
 * edh-j-753 (Commander replacement worker 733): the fold of its template (parser/templates/zz-cloud/edh-j-753.json), called from render/fold.ts#foldAt. A new fold-*.ts never imports a
 * value from fold.ts.
 *
 * `eachHasWhileCounter` (CR 611.2b, 613.1f, 122.1; eff.edhj753.eachOfThose.hasWhileCounter; Olinda the Oblivious): "Each of those creatures has "..." for as long as it has an odor counter on it.":
 * a `forEach` over a group whose one step is a lasting grant of abilities to that object that lasts while that same object has a counter of a kind. Only that shape.
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { abilityList } from './mods';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function eachHasWhileCounter(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'forEach' || a.guard !== undefined || a.gather !== undefined || a.do.length !== 1) return null;
  const e = a.do[0]!;
  const it = { ref: 'bound', name: a.as };
  if (e.op !== 'effect' || e.guard !== undefined || e.as !== undefined || e.effects.length !== 1) return null;
  const d = e.duration;
  if (d === undefined || d.d !== 'whileObject' || d.as !== 'counter' || d.counter === undefined || !same(d.object, it)) return null;
  const c = e.effects[0]!;
  if (c.s !== 'continuous' || !same(c.affects, it) || c.mods.length !== 1) return null;
  const m = c.mods[0]!;
  if (m.layer !== 6 || m.add === undefined || m.add.length === 0 || Object.keys(m).some((x) => x !== 'layer' && x !== 'add')) return null;
  const who = K.obj(a.over as ObjRef, st, 'subject');
  if (!who.plural) return null;
  // (Oracle says the one counter with its article, "an odor counter"; the gate reads both as one)
  return { clauses: [plain(`each of ${who.text} has ${abilityList(m.add, st, 'creature').replace(/\."$/, '"')} for as long as it has 1 ${d.counter} counter on it`)], consumed: 1 };
}

/** The fold of edh-j-753 (render/fold.ts#foldAt). */
export function foldEdhJ753(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachHasWhileCounter(list, i, st);
}
