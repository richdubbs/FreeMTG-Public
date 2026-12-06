/**
 * Commander round edh-j-322: the folds of the steps its templates build (render/fold.ts#foldAt tries `foldEdhJ322`). A fold applies only when every part is exactly what the idiom says.
 * CR cites are from memory, unverified.
 *
 * `chooseThenSearchSameName` (CR 701.23a, 201.2a, 608.2c, 608.2d; Clarion Ultimatum; eff.edhj322.chooseN.forEachMySearch.sameName.putTapped.shuffle): "Choose five permanents you control. For
 * each of those permanents, you may search your library for a card with the same name as that permanent. Put those cards onto the battlefield tapped, then shuffle.": the choice, one optional
 * search that finds at most one card for each permanent chosen (by its name as it is now), the cards put onto the battlefield tapped together, then the shuffle.
 *
 * `forEachTargetOpponentPermanentSearch` (CR 701.23a, 201.2a, 608.2c, 110.2a; Dichotomancy; eff.edhj322.forEachTargetOppPermanent.searchTheirs.sameName.putUnderYourControl): "For each tapped
 * nonland permanent target opponent controls, search that player's library for a card with the same name as that permanent. Put those cards onto the battlefield under your control, then that
 * player shuffles.": you search that opponent's library, finding at most one card for each such permanent; the cards enter under your control; that opponent shuffles.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function chooseThenSearchSameName(list: EffectStep[], i: number): Folded | null {
  const [c, m, sh] = [list[i], list[i + 1], list[i + 2]];
  if (c?.op !== 'chooseObjects' || m?.op !== 'may' || sh?.op !== 'shuffle' || m.do.length !== 2 || typeof c.as !== 'string' || typeof c.min !== 'number') return null;
  const n = c.min;
  const found = m.do[0]!;
  if (found.op !== 'search' || typeof found.as !== 'string') return null;
  const group = { ref: 'bound', name: c.as };
  if (!same({ ...c, sentence: undefined }, { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { controller: 'you' } }, min: n, max: n, as: c.as })) return null;
  if (!same({ ...m, sentence: undefined }, { op: 'may', who: { ref: 'you' }, do: [
    { op: 'search', who: { ref: 'you' }, zone: 'library', filter: {}, min: 0, max: { q: 'count', of: group }, oneForEachNameOf: group, as: found.as },
    { op: 'move', what: { ref: 'bound', name: found.as }, to: { zone: 'battlefield', controller: { ref: 'you' }, tapped: true } }] })) return null;
  if (!same({ ...sh, sentence: undefined }, { op: 'shuffle', who: { ref: 'you' } })) return null;
  return { clauses: [plain(`choose ${numWord(n)} permanents you control. For each of those permanents, you may search your library for a card with the same name as that permanent. Put those cards onto the battlefield tapped, then shuffle`, { standalone: true })], consumed: 3 };
}

function forEachTargetOpponentPermanentSearch(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [s, mv, sh] = [list[i], list[i + 1], list[i + 2]];
  if (s?.op !== 'search' || mv?.op !== 'move' || sh?.op !== 'shuffle' || typeof s.as !== 'string') return null;
  const target = s.owner;
  if (target === undefined || target.ref !== 'target') return null;
  const group = { ref: 'each', filter: { tapped: true, notTypes: ['Land'], controller: target } };
  if (!same({ ...s, sentence: undefined }, { op: 'search', who: { ref: 'you' }, owner: target, zone: 'library', filter: {}, min: 0, max: { q: 'count', of: group }, oneForEachNameOf: group, as: s.as })) return null;
  if (!same({ ...mv, sentence: undefined }, { op: 'move', what: { ref: 'bound', name: s.as }, to: { zone: 'battlefield', controller: { ref: 'you' } } })) return null;
  if (!same({ ...sh, sentence: undefined }, { op: 'shuffle', who: target })) return null;
  return { clauses: [plain(`for each tapped nonland permanent ${K.player(target, st, 'subject').text} controls, ` + "search that player's library for a card with the same name as that permanent. Put those cards onto the battlefield under your control, then that player shuffles", { standalone: true })], consumed: 3 };
}

/** The folds of edh-j-322 (render/fold.ts#foldAt). */
export function foldEdhJ322(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseThenSearchSameName(list, i) ?? forEachTargetOpponentPermanentSearch(list, i, st);
}
