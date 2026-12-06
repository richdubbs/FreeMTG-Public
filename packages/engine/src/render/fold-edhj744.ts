/**
 * edh-j-744: the fold of its damage template (parser/templates/zz-cloud/edh-j-744.json, eff.edhj744.damage.amountOfYourChoice.youAnd), called from render/steps.ts#foldHere. It applies only
 * when every part is exactly what the idiom says.
 */
import type { EffectStep } from '../types/ability';
import type { Clause } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { bind } from './steps-util';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `damageAmountOfYourChoice` (CR 120.3, 608.2d, 107.1; Volcano Hellion): "it deals an amount of damage of your choice to you and target creature": you choose a whole number (from 0 up), then
 * the source deals that much damage to each recipient. The two steps print as one damage clause (render/steps-life.ts#damageClause says the amount).
 */
function damageAmountOfYourChoice(list: EffectStep[], i: number, st: RenderState, clausesOf: (l: EffectStep[], st: RenderState) => Clause[]): Folded | null {
  const [a, d] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseValue' || a.what !== 'number' || a.link === undefined || a.as === undefined || !same(a.who, { ref: 'you' }) || a.min !== 0 || a.max !== undefined) return null;
  if (Object.keys(a).some((k) => !['op', 'who', 'what', 'as', 'link', 'min'].includes(k))) return null;
  if (d?.op !== 'damage' || !same(d.amount, { q: 'chosenNumber', link: a.link })) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"link":"${a.link}"`) || JSON.stringify(x).includes(`"name":"${a.as}"`))) return null;
  bind(st, a.as, { nouns: [], plural: false, anyAmount: a.link });
  const c = clausesOf([d], st);
  return c.length === 1 ? { clauses: c, consumed: 2 } : null;
}

/** The folds of edh-j-744 (render/steps.ts#foldHere). */
export function foldEdhJ744(list: EffectStep[], i: number, st: RenderState, deps: { clausesOf: (l: EffectStep[], st: RenderState) => Clause[] }): Folded | null {
  return damageAmountOfYourChoice(list, i, st, deps.clausesOf);
}
