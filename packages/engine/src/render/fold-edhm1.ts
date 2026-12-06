/**
 * edh-m-1 (Commander group E, part 1): the fold of its template eff.edhm1.gainLife.plusPerPaid, called from render/fold.ts#foldAt.
 *
 * `gainPlusPerPaid` (CR 601.2b, 601.2f, 118.8, 119.3): "You gain 3 life plus an additional 3 life for each additional {1}{G} you paid.": a fixed amount plus another
 * fixed amount for each time the optional additional cost named by that mana was paid. Only that exact shape: one `gainLife` of the controller whose amount is
 * `base + (step * kickCount)` with two plain whole numbers and a cost named by the mana it spells out, nothing else on the step.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

export function foldEdhM1(list: EffectStep[], i: number): Folded | null {
  const a = list[i];
  if (a?.op !== 'gainLife' || Object.keys(a).some((k) => !['op', 'who', 'amount'].includes(k)) || JSON.stringify(a.who) !== '{"ref":"you"}') return null;
  const q = a.amount;
  if (typeof q !== 'object' || q.q !== 'math' || q.op !== '+' || q.args.length !== 2) return null;
  const [base, per] = q.args;
  if (typeof base !== 'number' || typeof per !== 'object' || per.q !== 'math' || per.op !== '*' || per.args.length !== 2) return null;
  const [step, paid] = per.args;
  if (typeof step !== 'number' || typeof paid !== 'object' || paid.q !== 'kickCount' || paid.name === undefined || paid.of !== undefined || Object.keys(paid).length !== 2) return null;
  if (!/^(\{[0-9a-z]+\})+$/.test(paid.name) || !Number.isInteger(base) || !Number.isInteger(step) || base < 1 || step < 1) return null;
  return { clauses: [plain(`you gain ${base} life plus an additional ${step} life for each additional ${paid.name} you paid`, { standalone: true })], consumed: 1 };
}
