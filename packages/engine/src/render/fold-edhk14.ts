/**
 * edh-k-14 folds: shapes only the round's own templates build (parser/templates/zz-cloud/edh-k-14.json).
 *
 * `regainOwnLands` (CR 701.12, 613.1b, 611.2c; Herald of Leshrac, eff.edhk14.eachPlayer.regainsOwnLandsYouControl): "Each player gains control of each land they own that you control.": for
 * each player, a control-changing effect without end on the lands that player owns and you control, giving them to that player. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function regainOwnLands(list: EffectStep[], i: number): Folded | null {
  const s = list[i];
  if (s?.op !== 'forEach' || s.do.length !== 1 || !same(s.over, { ref: 'each', who: 'player' })) return null;
  if (Object.keys(s).some((k) => !['op', 'over', 'as', 'do'].includes(k))) return null;
  const e = s.do[0]!;
  if (e.op !== 'effect' || !same(e.duration, { d: 'permanent' }) || e.effects.length !== 1) return null;
  const fx = e.effects[0]!;
  if (fx.s !== 'continuous' || !same(fx.affects, { ref: 'each', filter: { types: ['Land'], controller: 'you', owner: { ref: 'iterating' } } })) return null;
  if (!same(fx.mods, [{ layer: 2, controller: { ref: 'iterating' } }])) return null;
  return { clauses: [plain('each player gains control of each land they own that you control')], consumed: 1 };
}

export function foldEdhK14(list: EffectStep[], i: number): Folded | null {
  return regainOwnLands(list, i);
}
