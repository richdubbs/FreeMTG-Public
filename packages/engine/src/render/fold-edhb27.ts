/**
 * edh-b-27: the folds of its templates (parser/templates/zz-cloud/edh-b-27.json), called from render/fold.ts#foldAt. CR cites checked against the CR text of 2026-09-25.
 * This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 *
 * `destroyAllThenDamageControllers` (CR 701.8a, 608.2c, 118.12a, 120.3; Stench of Evil, eff.edhb27.destroyAll.forEachDestroyed.damageController.unlessPay): "Destroy all Plains. For
 * each land destroyed this way, ~ deals 1 damage to that land's controller unless they pay {2}.": every permanent of a description is destroyed, then for each land among the
 * destroyed permanents its controller (as it last existed) may pay a mana cost; if they don't, the source deals damage to them. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const LAND = { ref: 'bound', name: 'destroyedLand' };
const CONTROLLER = { ref: 'controllerOf', object: LAND };

function destroyAllThenDamageControllers(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'destroy' || b?.op !== 'forEach' || a.guard !== undefined || b.guard !== undefined || a.as !== 'destroyed') return null;
  if (Object.keys(a).some((k) => !['op', 'what', 'as'].includes(k)) || a.what.ref !== 'each' || !('filter' in a.what)) return null;
  if (Object.keys(b).some((k) => !['op', 'over', 'as', 'do'].includes(k)) || b.as !== 'destroyedLand') return null;
  if (!same(b.over, { ref: 'each', filter: { is: { ref: 'bound', name: 'destroyed' }, types: ['Land'], zone: 'any' } }) || b.do.length !== 1) return null;
  const pay = b.do[0]!;
  if (pay.op !== 'pay' || Object.keys(pay).some((k) => !['op', 'who', 'cost', 'else'].includes(k)) || !same(pay.who, CONTROLLER)) return null;
  if (Object.keys(pay.cost).join() !== 'mana' || pay.cost.mana === undefined || pay.else?.length !== 1) return null;
  const dmg = pay.else[0]!;
  if (dmg.op !== 'damage' || Object.keys(dmg).some((k) => !['op', 'source', 'to', 'amount'].includes(k)) || !same(dmg.source, { ref: 'self' }) || !same(dmg.to, CONTROLLER) || !K.isNumber(dmg.amount)) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes('"destroyed"') || JSON.stringify(x).includes('destroyedLand'))) return null;
  const all = K.np(a.what.filter, st, { det: 'none', plural: true });
  return { clauses: [plain(`destroy all ${all}. for each land destroyed this way, ~ deals ${K.qty(dmg.amount, st)} damage to that land's controller unless they pay ${K.cost({ mana: pay.cost.mana }, st)}`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-b-27 (render/fold.ts#foldAt). */
export function foldEdhB27(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return destroyAllThenDamageControllers(list, i, st);
}
