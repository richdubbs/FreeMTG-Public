/**
 * Round edh-j-366 (each player pays on their own): the fold of the step its template builds (render/fold.ts#foldAt tries `foldEdhJ366` after the other slices' own folds). A fold applies
 * only when every part is exactly what the idiom says. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { cloneState, type RenderState } from './state';
import { tokenText } from './steps-zones';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

const PAY_MANA_EACH = { op: 'pay', who: { ref: 'each', who: 'player' }, cost: { mana: [{ kind: 'generic', amount: 1 }] }, anyAmount: true, as: 'manaPaid', link: 'manaPaid' };

/**
 * `tokensForManaPaid` (CR 111.1, 608.2c-d; Liege of the Hollows, template eff.edhj366.eachPlayer.createsTokens.equalManaTheyPaid): "Each player creates a number of 1/1 green Squirrel creature
 * tokens equal to the amount of mana they paid this way." Only after the payment of each player's own mana, earlier in the same list.
 */
function tokensForManaPaid(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const c = list[i];
  if (c?.op !== 'createToken' || c.guard !== undefined || c.as !== undefined || !same(c.who, { ref: 'each', who: 'player' }) || !same(c.count, { q: 'chosenNumber', link: 'manaPaid', of: { ref: 'iterating' } })) return null;
  if (Object.keys(c).some((k) => !['op', 'who', 'count', 'token'].includes(k))) return null;
  if (!list.slice(0, i).some((x) => same(x, PAY_MANA_EACH))) return null;
  const tk = tokenText(c.token, 'a number of', true, cloneState(st));
  return { clauses: [plain(`each player creates ${tk} equal to the amount of mana they paid this way`, { standalone: true })], consumed: 1 };
}

export function foldEdhJ366(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return tokensForManaPaid(list, i, st);
}
