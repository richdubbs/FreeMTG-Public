/**
 * edh-e-99 (Commander group E, top-30,000 leftovers): the folds of its templates (parser/templates/zz-cloud/edh-e-99.json), called from render/fold.ts#foldAt. Each applies only
 * when every part is exactly what the idiom says.
 *
 * `fewerLandsTokensDifference` (CR 305.1, 111.1, 608.2c, 107.1; Waking the Trolls, eff.edhe99.ifFewerLands.tokensDifference): "if <player> control(s) fewer lands than you, create a number of
 * <tokens> equal to the difference": when that player controls fewer lands than you, you create as many tokens as your lands exceed theirs.
 */
import type { EffectStep, PlayerRef, Quantity } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { tokenText } from './steps-zones';
import { alt } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function fewerLandsTokensDifference(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || s.guard !== undefined || s.else !== undefined || s.cond.cond !== 'compare' || s.cond.op !== '<' || s.then.length !== 1) return null;
  const left = s.cond.left as { q?: string; of?: { filter?: { controller?: unknown } } };
  if (left.q !== 'count' || left.of?.filter?.controller === undefined) return null;
  const p = left.of.filter.controller as PlayerRef;
  const lands = (controller: unknown): Quantity => ({ q: 'count', of: { ref: 'each', filter: { types: ['Land'], controller } } }) as unknown as Quantity;
  if (!same(s.cond.left, lands(p)) || !same(s.cond.right, lands('you'))) return null;
  const t = s.then[0]!;
  if (t.op !== 'createToken' || t.guard !== undefined || t.as !== undefined || !same(t.who, { ref: 'you' })) return null;
  if (!same(t.count, { q: 'math', op: '-', args: [lands('you'), lands(p)] })) return null;
  if (Object.keys(t).some((k) => !['op', 'who', 'count', 'token'].includes(k))) return null;
  const who = K.player(p, st, 'subject');
  // a target player named before is "that player controls" or "they control" (family singular-they)
  // only a player named before (the review: "each opponent" / "an opponent" have no single count to compare)
  if (who.they !== true || who.person !== 'sg') return null;
  const subject = alt(`${who.text} controls`, 'they control');
  return { clauses: [plain(`if ${subject} fewer lands than you, create ${tokenText(t.token, 'a number of', true, st)} equal to the difference`, { standalone: true })], consumed: 1 };
}

export function foldEdhE99(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return fewerLandsTokensDifference(list, i, st);
}
