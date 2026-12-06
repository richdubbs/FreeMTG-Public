/**
 * edh-j-338: the fold of its templates (parser/templates/zz-cloud/edh-j-338.json), called from render/fold.ts#foldAt. A new fold-*.ts never imports a value from fold.ts.
 *
 * `landTypeAndBasicLandType` (CR 608.2d, 205.3i, 305.7, 613.1d, 611.2a; Vision Charm): "Choose a land type and a basic land type. Each land of the first chosen type becomes the second chosen type
 * until end of turn.": two choices of the caster stored under two links, then a lasting effect on the lands of the first type that replaces their land types with the second. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const BASICS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];

function landTypeAndBasicLandType(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const [a, b, e] = [list[i], list[i + 1], list[i + 2]];
  if (a?.op !== 'chooseValue' || b?.op !== 'chooseValue' || e?.op !== 'effect') return null;
  if (!same(a, { op: 'chooseValue', who: { ref: 'you' }, what: 'landType', as: 'firstLandType', link: 'firstLandType' })) return null;
  if (!same(b, { op: 'chooseValue', who: { ref: 'you' }, what: 'landType', options: BASICS, as: 'secondLandType', link: 'secondLandType' })) return null;
  const effects = (e as { effects?: unknown[] }).effects;
  if (!same(effects, [{ s: 'continuous', affects: { ref: 'each', filter: { types: ['Land'], chosen: { link: 'firstLandType', quality: 'landType' } } }, mods: [{ layer: 4, subtypes: { chosen: 'secondLandType', chosenSets: true } }] }])) return null;
  if (!same((e as { duration?: unknown }).duration, { d: 'endOfTurn' }) || Object.keys(e).some((k) => !['op', 'duration', 'effects'].includes(k))) return null;
  if (list.slice(i + 3).some((x) => ['"firstLandType"', '"secondLandType"'].some((n) => JSON.stringify(x).includes(n)))) return null;
  return { clauses: [plain('choose a land type and a basic land type', { standalone: true }), plain('each land of the first chosen type becomes the second chosen type until end of turn', { standalone: true })], consumed: 3 };
}

export function foldEdhJ338(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return landTypeAndBasicLandType(list, i, st);
}
