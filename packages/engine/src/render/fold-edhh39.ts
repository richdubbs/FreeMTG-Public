/**
 * edh-h-39 (group F, round edh-h-39): the folds of its templates (parser/templates/zz-cloud/edh-h-39.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep, ObjectFilter, Quantity } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const named = (s: EffectStep | undefined): string | null => (typeof (s as { as?: unknown } | undefined)?.as === 'string' ? (s as { as: string }).as : null);
const YOU = { ref: 'you' };

/**
 * `destroyOneGroupLoseLife` (CR 608.2d, 701.8a, 701.19c, 119.3, 608.2h; Reign of Terror, eff.edhh39.instructionChoice.destroyAllOrAll.noRegen.loseLifeForEachDied): you choose one of
 * two groups as the spell resolves; every permanent of that group is destroyed with no regeneration, and you lose N life for each of them that was put into a graveyard.
 */
function destroyOneGroupLoseLife(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 3);
  const [c, x, y] = steps;
  if (steps.length !== 3 || c?.op !== 'chooseValue' || x?.op !== 'if' || y?.op !== 'if') return null;
  const dx = x.then[0];
  const dy = y.then[0];
  const lx = x.then[1];
  const nx = named(dx);
  const ny = named(dy);
  if (dx?.op !== 'destroy' || dy?.op !== 'destroy' || lx?.op !== 'loseLife' || nx === null || ny === null || nx === ny) return null;
  const fa = (dx.what as { filter?: ObjectFilter }).filter;
  const fb = (dy.what as { filter?: ObjectFilter }).filter;
  const amount = lx.amount as { q?: string; op?: string; args?: Quantity[] };
  const n = amount.q === 'math' && amount.op === '*' && amount.args?.length === 2 ? amount.args[0] : undefined;
  if (fa === undefined || fb === undefined || !fa.types?.includes('Creature') || !fb.types?.includes('Creature') || typeof n !== 'number' || !Number.isInteger(n) || n < 1) return null;
  const branch = (opt: string, f: ObjectFilter, name: string): unknown => ({ op: 'if', cond: { cond: 'chosen', link: 'instructionChoice', equals: opt }, then: [
    { op: 'destroy', what: { ref: 'each', filter: f }, regeneration: 'cant', as: name },
    { op: 'loseLife', who: YOU, amount: { q: 'math', op: '*', args: [n, { q: 'resultCount', step: name, which: {}, to: 'graveyard' }] } },
  ] });
  if (!same(steps, [{ op: 'chooseValue', who: YOU, what: 'option', options: ['first', 'second'], as: 'instructionChoice', link: 'instructionChoice' }, branch('first', fa, nx), branch('second', fb, ny)])) return null;
  if (JSON.stringify(list.slice(i + 3)).includes('"instructionChoice"')) return null;
  const a = K.np(fa, st, { det: 'none', plural: true });
  const b = K.np(fb, st, { det: 'none', plural: true });
  return { clauses: [plain(`destroy all ${a} or all ${b}. They can't be regenerated. You lose ${n} life for each creature that died this way`, { standalone: true })], consumed: 3 };
}

export function foldEdhH39(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return destroyOneGroupLoseLife(list, i, st);
}
