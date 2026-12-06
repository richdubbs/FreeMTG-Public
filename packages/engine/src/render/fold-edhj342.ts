/**
 * edh-j-342 (Commander round edh-j-342): the folds of its templates (parser/templates/zz-cloud/edh-j-342.json), called from render/fold.ts#foldAt. As every fold, one applies only
 * when every part is exactly what the idiom says. No value import of render/fold.ts (an import cycle).
 *
 * `exileDiscardedIf` (CR 701.9a, 608.2c, 608.2h, 400.7; Leonardo da Vinci, template eff.edhj342.ifDiscarded.exileIt): "If the discarded card was a land card, exile it from your graveyard.":
 * the step right before discards one card of yours, bound by its `as`; exactly one `if` on that card's description with one `move` of it to exile.
 */
import type { EffectStep, ObjectFilter } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { copyExceptText } from './copy-except';
import { NoRenderer } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function exileDiscardedIf(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  const d = list[i - 1];
  if (s?.op !== 'if' || s.else !== undefined || s.intervening !== undefined || d?.op !== 'discard' || typeof d.as !== 'string' || d.count !== 1 || !same(d.who, { ref: 'you' })) return null; // only your own discard: the card is then in your graveyard (CR 400.7)
  const c = s.cond;
  if (c.cond !== 'matches' || !same(c.object, { ref: 'bound', name: d.as }) || c.filter.isCard !== true || c.filter.types === undefined) return null;
  const { isCard: _i, ...rest } = c.filter as ObjectFilter;
  if (!same(Object.keys(rest), ['types']) || rest.types?.length !== 1) return null;
  const exile = { op: 'move', what: { ref: 'bound', name: d.as }, to: { zone: 'exile' }, as: 'exiledDiscard' };
  const word = rest.types![0]!.toLowerCase();
  const held = `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word} card`;
  const head = `if the discarded card was ${held}, exile it from your graveyard`;
  if (s.then.length === 1 && same(s.then[0], exile)) return { clauses: [plain(head, { standalone: true })], consumed: 1 };
  // "If you do, create a token that's a copy of it, except ...": the next sentence is the copy of the exiled card, done only when it was exiled
  const [mv, again] = s.then;
  if (s.then.length !== 2 || !same(mv, exile) || again?.op !== 'if' || again.else !== undefined || !same(again.cond, { cond: 'did', step: 'exiledDiscard' }) || again.then.length !== 1) return null;
  const cp = again.then[0];
  if (cp?.op !== 'copy' || !same(Object.keys(cp).sort(), ['except', 'op', 'result', 'what', 'who']) || cp.result !== 'token' || !same(cp.who, { ref: 'you' }) || !same(cp.what, { ref: 'bound', name: 'exiledDiscard' }) || !Array.isArray(cp.except)) return null;
  let exc: string;
  try {
    exc = copyExceptText(cp.except, () => { throw new NoRenderer('no general wording'); });
  } catch (e) {
    if (e instanceof NoRenderer) return null;
    throw e;
  }
  return { clauses: [plain(`${head}. if you do, create a token that's a copy of it, except ${exc}`, { standalone: true })], consumed: 1 };
}

export function foldEdhJ342(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return exileDiscardedIf(list, i, st);
}
