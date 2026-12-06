/**
 * edh-e-55 (Commander group E, group turns-phases second batch): the fold of its template (parser/templates/zz-cloud/edh-e-55.json), called from render/fold.ts#foldAt.
 * Applies only when every part is exactly what the idiom says.
 *
 * `delayedReturnAndSkipDraw` (CR 603.7, 614.10, 504.1; Molten Firebird, eff.edhe55.return.nextEnd.andSkipDraw): "return it to the battlefield under its owner's control at the beginning of
 * the next end step and you skip your next draw step": a delayed return at the next end step, then your one-use skip of your next draw step (the skip is not delayed, it happens as the
 * ability resolves), said as one sentence.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const SKIP_DRAW: unknown = { op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'replace', replaces: { ev: 'step', step: 'draw', whose: { ref: 'you' } }, body: { b: 'skip' }, shield: { uses: 1 } }] };

function delayedReturnAndSkipDraw(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const d = list[i];
  const skip = list[i + 1];
  if (d?.op !== 'delay' || d.guard !== undefined || skip === undefined || !same(skip, SKIP_DRAW)) return null;
  if (!same(d.when, { at: 'step', step: 'end', next: true }) || d.do.length !== 1 || d.do[0]!.op !== 'move') return null;
  const what = K.steps(d.do, st).replace(/\.$/, '');
  return { clauses: [plain(`${what} at the beginning of the next end step and you skip your next draw step`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-e-55 (render/fold.ts#foldAt). */
export function foldEdhE55(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return delayedReturnAndSkipDraw(list, i, st);
}
