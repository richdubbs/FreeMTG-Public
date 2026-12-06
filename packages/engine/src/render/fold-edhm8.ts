/**
 * edh-m-8 (Commander group E, part 8): the folds of its templates (parser/templates/zz-cloud/edh-m-8.json), called from render/fold.ts#foldAt. Each applies only when every
 * part is exactly what the idiom says, with no guard, name, duration or link on any step.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const plainMove = (s: EffectStep | undefined): s is Extract<EffectStep, { op: 'move' }> =>
  s?.op === 'move' && s.guard === undefined && s.as === undefined && s.until === undefined && s.link === undefined && s.remember === undefined;

/**
 * `putAllRevealedGraveyardRestBottomRandom` (CR 701.20a, 608.2c, 401.4, 404.1; The Fourteenth Doctor, eff.edhm8.putAll.revealed.graveyard.restBottomRandom): "Put all Doctor cards revealed
 * this way into your graveyard and the rest on the bottom of your library in a random order.": the revealed cards of the description still in the library go to their owner's graveyard (the
 * cards of your library are yours), every other revealed card still in the library goes to the bottom of the library in a random order. Only those two moves, in that order.
 */
function putAllRevealedGraveyardRestBottomRandom(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (!plainMove(a) || !plainMove(b) || a.what.ref !== 'each' || b.what.ref !== 'each') return null;
  if (!same(a.to, { zone: 'graveyard' }) || !same(b.to, { zone: 'library', position: 'bottom', order: 'random' })) return null;
  const fa = a.what.filter;
  const fb = b.what.filter;
  if (fa.is?.ref !== 'bound' || fb.is?.ref !== 'bound' || fa.is.name !== fb.is.name || !same({ ...fb, is: undefined }, { zone: 'library', is: undefined })) return null;
  if (fa.zone !== 'library' || fa.anyOf === undefined || fa.anyOf.length !== 1 || !same({ ...fa, anyOf: undefined, is: undefined }, { zone: 'library', anyOf: undefined, is: undefined })) return null;
  if (st.info.get(`b:${fa.is.name}`)?.thisWay !== 'revealed this way') return null;
  const them = K.obj(a.what, st, 'object');
  if (!them.plural) return null;
  return { clauses: [plain(`put ${them.text} into your graveyard and the rest on the bottom of your library in a random order`, { standalone: true })], consumed: 2 };
}

export function foldEdhM8(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return putAllRevealedGraveyardRestBottomRandom(list, i, st);
}
