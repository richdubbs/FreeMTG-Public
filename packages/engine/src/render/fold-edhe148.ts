/**
 * edh-e-148 (Commander group E): the folds of its templates (parser/templates/zz-cloud/edh-e-148.json), called from render/fold.ts#foldAt. Each applies only when every part
 * is exactly what the idiom says.
 *
 * `unlessDamageThenTap` (CR 608.2c, 118.12, 120.1; Mishra's War Machine, Minion of Leshrac; rid.edhe148.unlessDamage.thenTapSelf): "~ deals 3 damage to you unless you discard a card. If it deals damage
 * to you this way, tap it.": the unless step with its damage (named for the rider) and a tap of the source that only happens when that damage was dealt. The unless step is said as it
 * is without the name; the second sentence is the rider's wording.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { alt } from './text';
import { cloneState, type RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function unlessDamageThenTap(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const pay = list[i];
  if (pay?.op !== 'pay' || pay.else === undefined || pay.else.length !== 2) return null;
  const [dmg, tap] = pay.else as [EffectStep, EffectStep];
  if (dmg.op !== 'damage' || typeof dmg.as !== 'string' || !same(dmg.source, { ref: 'self' }) || !same(dmg.to, { ref: 'you' }) || Object.keys(dmg).some((k) => !['op', 'source', 'to', 'amount', 'as'].includes(k))) return null;
  if (tap.op !== 'tap' || !same(tap.what, { ref: 'self' }) || !same(tap.guard, { cond: 'did', step: dmg.as }) || Object.keys(tap).some((k) => !['op', 'what', 'guard'].includes(k))) return null;
  const { as: _as, ...bare } = dmg;
  const text = (v: RenderState): string => K.steps([{ ...pay, else: [bare as EffectStep] } as EffectStep], v).replace(/\.$/, '');
  text(cloneState(st));
  const first = text(st);
  return { clauses: [plain(`${first}. if ${alt('it', '~')} deals damage to you this way, tap ${alt('it', '~')}`, { standalone: true })], consumed: 1 };
}

export function foldEdhE148(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return unlessDamageThenTap(list, i, st);
}
