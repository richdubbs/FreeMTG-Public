/**
 * edhk27 (Commander group E, part K=2): the fold of its template eff.edhk27.exileUntil.castOnePutOneBottomRest (parser/templates/zz-cloud/edh-k-27.json), called from
 * render/fold.ts#foldAt.
 *
 * `castOnePutOneBottomRest` (CR 406.1, 601.2, 118.9, 608.2c-d, 401.4; Invasion of Alara and its rulings 2023-04-14): "Exile cards from the top of your library until you exile two nonland cards
 * with mana value 4 or less. You may cast one of those two cards without paying its mana cost. Put one of them into your hand. Then put the other cards exiled this way on the bottom of your
 * library in a random order." The cards exiled besides the two stay in the group "the other cards"; the one of the two that is neither cast nor put into the hand stays in exile. Exactly the
 * five steps the template builds.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const YOU = { ref: 'you' };
const HIT = { ref: 'bound', name: 'hit' };

export function foldEdhK27(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b, c, d, e] = [list[i], list[i + 1], list[i + 2], list[i + 3], list[i + 4]];
  if (a?.op !== 'exileUntil' || b?.op !== 'cast' || c?.op !== 'chooseObjects' || d?.op !== 'move' || e?.op !== 'move') return null;
  if ([a, b, c, d, e].some((s) => s.guard !== undefined)) return null;
  if (!same(a.who, YOU) || a.as !== 'hit' || a.exiled !== 'all' || a.total !== undefined || a.link !== undefined || typeof a.count !== 'number' || !Number.isInteger(a.count) || a.count !== 2) return null;
  if (!same(b.who, YOU) || !same(b.what, HIT) || b.free !== true || b.optional !== true || !same(b.select, { max: 1 }) || b.as !== undefined) return null;
  const inExile = { ref: 'each', filter: { is: HIT, zone: 'exile' } };
  if (!same(c.who, YOU) || !same(c.from, inExile) || c.min !== 1 || c.max !== 1 || c.as !== 'kept') return null;
  if (!same(d.what, { ref: 'bound', name: 'kept' }) || !same(d.to, { zone: 'hand' })) return null;
  if (!same(e.what, { ref: 'each', filter: { is: { ref: 'bound', name: 'all' }, not: { is: HIT }, zone: 'exile' } }) || !same(e.to, { zone: 'library', position: 'bottom', order: 'random' })) return null;
  const plural = K.np({ ...a.filter, zone: 'library' }, st, { det: 'none', plural: true, noZone: true });
  const text = `exile cards from the top of your library until you exile ${numWord(a.count)} ${plural}. you may cast one of those ${numWord(a.count)} cards without paying its mana cost. put one of them into your hand. then put the other cards exiled this way on the bottom of your library in a random order`;
  return { clauses: [plain(text, { standalone: true })], consumed: 5 };
}
