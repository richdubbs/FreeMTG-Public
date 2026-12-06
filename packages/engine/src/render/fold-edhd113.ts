/**
 * edh-d-113 (Commander group D, own round 2026-11-08): the folds of its templates (parser/templates/zz-cloud/edh-d-113.json), called from render/fold.ts#foldAt. As every
 * fold, one applies only when every part is exactly what the idiom says. No value import of render/fold.ts (an import cycle).
 */
import type { EffectStep, ObjectFilter } from '../types/ability';
import { formatManaCost, type ManaCost } from '../types/mana';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Verdant Mastery (CR 701.23a, 701.20a, 118.9, 608.2c, 608.2d; template eff.edhd113.search.giftIfPaid.twoTapped.restHand): "Search your library for up to four basic land cards and reveal
 * them. Put one of them onto the battlefield tapped under an opponent's control if the {3}{G} cost was paid. Put two of them onto the battlefield tapped under your control and the rest into
 * your hand. Then shuffle.": the six steps the template builds, exactly.
 */
function searchGiftIfPaid(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [s, g, c, k, r, sh] = [list[i], list[i + 1], list[i + 2], list[i + 3], list[i + 4], list[i + 5]];
  if (s?.op !== 'search' || g?.op !== 'if' || c?.op !== 'chooseObjects' || k?.op !== 'move' || r?.op !== 'move' || sh?.op !== 'shuffle') return null;
  if (s.as !== 'search' || typeof s.max !== 'number' || s.max < 3) return null;
  if (!same(s, { op: 'search', who: { ref: 'you' }, zone: 'library', filter: s.filter, min: 0, max: s.max, reveal: true, as: 'search' })) return null;
  const inLib = { ref: 'each', filter: { is: { ref: 'bound', name: 'search' }, zone: 'library' } };
  const cond = g.cond as { cond?: string; via?: string; viaCost?: ManaCost };
  if (!same(Object.keys(g).sort(), ['cond', 'op', 'then']) || cond.cond !== 'wasCast' || cond.via !== 'alternative' || cond.viaCost === undefined || Object.keys(cond).length !== 3) return null;
  if (!same(g.then, [
    { op: 'chooseObjects', who: { ref: 'you' }, from: inLib, min: 1, max: 1, as: 'gift' },
    { op: 'move', what: { ref: 'bound', name: 'gift' }, to: { zone: 'battlefield', controller: { ref: 'anOpponent' }, tapped: true } },
  ])) return null;
  if (!same(c, { op: 'chooseObjects', who: { ref: 'you' }, from: inLib, min: 2, max: 2, as: 'kept' })) return null;
  if (!same(k, { op: 'move', what: { ref: 'bound', name: 'kept' }, to: { zone: 'battlefield', controller: { ref: 'you' }, tapped: true } })) return null;
  if (!same(r, { op: 'move', what: { ref: 'each', filter: { is: { ref: 'bound', name: 'search' }, not: { is: { ref: 'bound', name: 'kept' } }, zone: 'library' } }, to: { zone: 'hand' } })) return null;
  if (!same(sh, { op: 'shuffle', who: { ref: 'you' } })) return null;
  const np = K.np({ ...(s.filter as ObjectFilter), zone: 'library' }, st, { det: 'none', plural: true, noZone: true });
  const text = `search your library for up to ${numWord(s.max)} ${np} and reveal them. put one of them onto the battlefield tapped under an opponent's control if the ${formatManaCost(cond.viaCost)} cost was paid. put two of them onto the battlefield tapped under your control and the rest into your hand. then shuffle`;
  return { clauses: [plain(text, { standalone: true })], consumed: 6 };
}

/** The folds of edh-d-113 (render/fold.ts#foldAt). */
export function foldEdhD113(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return searchGiftIfPaid(list, i, st);
}
