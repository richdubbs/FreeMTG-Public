/**
 * edhk17 (Commander group E, part K=2): the fold of its template eff.edhk17.chooseTargets.controllerMayPayOneOrTwo (parser/templates/zz-cloud/edh-k-17.json), called from
 * render/fold.ts#foldAt.
 *
 * `controllerMayPayOneOrTwo` (CR 118.12, 608.2c, 511.3, 615.1; Winter's Chill): "Choose X target attacking creatures. For each of those creatures, its controller may pay {1} or {2}. If that player
 * doesn't, destroy that creature at end of combat. If that player pays only {1}, prevent all combat damage that would be dealt to and dealt by that creature this combat." The payer is offered
 * {2} and, if it is not paid, {1}: paying either saves the creature, only the {1} also stops its combat damage. Exactly the one step the template builds.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const EACH = { ref: 'bound', name: 'each' };
const PAYER = { ref: 'controllerOf', object: EACH };
const generic = (n: number) => ({ mana: [{ kind: 'generic', amount: n }] });
const PREVENT = [{ op: 'effect', duration: { d: 'endOfCombat' }, effects: [
  { s: 'replace', replaces: { ev: 'damage', combat: true, recipient: { object: { is: EACH } } }, body: { b: 'prevent', amount: 'all' } },
  { s: 'replace', replaces: { ev: 'damage', combat: true, source: { is: EACH } }, body: { b: 'prevent', amount: 'all' } }] }];
const DESTROY = [{ op: 'delay', when: { at: 'endOfCombat' }, do: [{ op: 'destroy', what: EACH }], capture: ['each'] }];

export function foldEdhK17(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'forEach' || a.over.ref !== 'target' || a.as !== 'each' || a.guard !== undefined || a.gather !== undefined || a.do.length !== 1) return null;
  const outer = a.do[0];
  if (outer?.op !== 'pay' || !same(outer.who, PAYER) || !same(outer.cost, generic(2)) || outer.then !== undefined || !Array.isArray(outer.else) || outer.else.length !== 1) return null;
  const inner = outer.else[0];
  if (inner?.op !== 'pay' || !same(inner.who, PAYER) || !same(inner.cost, generic(1)) || !same(inner.then, PREVENT) || !same(inner.else, DESTROY)) return null;
  const spec = st.specs.get(a.over.id);
  if (spec?.kind !== 'object' || !(typeof spec.max === 'object' || (typeof spec.max === 'number' && spec.max > 1))) return null; // (the plural group "those creatures")
  const them = K.obj(a.over, st, 'object');
  if (!them.plural) return null;
  const text = `choose ${them.text}. for each of those creatures, its controller may pay {1} or {2}. if that player doesn't, destroy that creature at end of combat. if that player pays only {1}, prevent all combat damage that would be dealt to and dealt by that creature this combat`;
  return { clauses: [plain(text, { standalone: true })], consumed: 1 };
}
