/**
 * edh-j-673: the fold of its template (parser/templates/zz-cloud/edh-j-673.json), called from render/fold.ts#foldAt. A new fold-*.ts never imports a value from fold.ts.
 *
 * `chooseDifferentOpponentGiveControl` (CR 608.2d, 110.2, 613.1b; Dack Fayden, Helping Hand): "For each of those permanents, choose a different opponent. Each opponent gains control of the
 * permanent for which they were chosen.": for each permanent of the group, you choose an opponent who controls none of the group yet, and that opponent gains control of the permanent for good. Only
 * that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const sorted = (v: unknown): unknown => (Array.isArray(v) ? v.map(sorted) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

function chooseDifferentOpponentGiveControl(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const f = list[i];
  if (f?.op !== 'forEach' || f.over.ref !== 'bound' || f.gather !== undefined || f.inDirection !== undefined || f.startingWith !== undefined || f.revealChoices !== undefined) return null;
  const over = { ref: 'bound', name: f.over.name };
  const exact = [
    { op: 'chooseValue', who: { ref: 'you' }, what: 'opponent', as: 'recipient', exclude: [{ controlling: over }] },
    { op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: { ref: 'bound', name: f.as }, mods: [{ layer: 2, controller: { ref: 'bound', name: 'recipient' } }] }] },
  ];
  if (!same(f.do, exact) || list.slice(i + 1).some((x) => JSON.stringify(x).includes(`"name":"recipient"`))) return null;
  return { clauses: [plain('for each of those permanents, choose a different opponent. each opponent gains control of the permanent for which they were chosen', { standalone: true })], consumed: 1 };
}

/** The folds of edh-j-673 (render/fold.ts#foldAt). */
export function foldEdhJ673(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseDifferentOpponentGiveControl(list, i, st);
}
