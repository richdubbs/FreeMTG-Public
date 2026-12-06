/**
 * nau-dune-1: folds for templates in parser/templates/zz-cloud/nau-dune-1.json, called from render/fold.ts#foldAt.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const an = (w: string): string => `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w}`;

/**
 * `tapAndGoadOppTarget` (CR 115.1, 701.26a, 701.15a; Reverend Mother Jessica):
 * "for each opponent, tap <OppTarget> and goad it", when no later step of the list names those targets again.
 */
function tapAndGoadOppTarget(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'tap' || b?.op !== 'action' || b.action !== 'goad' || a.guard !== undefined || b.guard !== undefined || a.as !== undefined || b.as !== undefined) return null;
  if (!same(b.who, { ref: 'you' }) || !same(a.what, b.subject) || a.what.ref !== 'target') return null;
  // A later step that names the same targets ("Goad those creatures. Until your next turn, whenever any of those creatures ...") needs the two instructions said as
  // separate sentences, so the group is named once and referred to later; the folded "and goad it" names no group.
  const target = JSON.stringify(a.what);
  if (list.slice(i + 2).some((s) => JSON.stringify(s).includes(target))) return null;
  const spec = st.specs.get(a.what.id);
  if (spec?.kind !== 'object' || spec.perOpponent !== true) return null;
  const objText = K.obj(a.what, st, 'object').text;
  const normalized = objText.replace(/ with (.+?) (\uE000[^\uE002]*that player controls[^\uE002]*\uE002|that player controls)/, ' $2 with $1');
  return { clauses: [plain(`for each opponent, tap ${normalized} and goad it`, { standalone: true })], consumed: 2 };
}

/**
 * `destroyedPlayersSearchLandOrSubtype` (CR 701.8a, 701.23a, 701.24a; Shai-Hulud):
 * "For each player who controlled a permanent destroyed this way, search your library for a basic land card or a <Subtype> card. Put those cards onto the battlefield tapped, then shuffle."
 */
function destroyedPlayersSearchLandOrSubtype(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  const m = list[i + 1];
  const sh = list[i + 2];
  if (s?.op !== 'search' || m?.op !== 'move' || sh?.op !== 'shuffle') return null;
  if (s.guard !== undefined || m.guard !== undefined || sh.guard !== undefined) return null;
  if (!same(s.who, { ref: 'you' }) || s.zone !== 'library' || !same(sh.who, { ref: 'you' })) return null;
  if (typeof s.max !== 'object' || s.max.q !== 'resultCount' || s.max.distinctControllers !== true) return null;
  if (!same(m.what, { ref: 'bound', name: s.as }) || !same(m.to, { zone: 'battlefield', controller: { ref: 'you' }, tapped: true })) return null;
  const anyOf = s.filter.anyOf;
  if (!Array.isArray(anyOf) || anyOf.length !== 2) return null;
  if (!same(anyOf[0], { supertypes: ['Basic'], types: ['Land'] })) return null;
  const sub = anyOf[1]?.subtypes;
  if (!Array.isArray(sub) || sub.length !== 1 || Object.keys(anyOf[1]!).length !== 1) return null;
  const stName = sub[0]!;
  return {
    clauses: [plain(`for each player who controlled a permanent destroyed this way, search your library for a basic land card or ${an(stName)} card. put those cards onto the battlefield tapped, then shuffle`, { standalone: true })],
    consumed: 3,
  };
}

/**
 * `forEachExiledNonlandLoseLifeAndPlot` (CR 608.2c, 119.3, 702.170c; Mohiam, Imperial Truthsayer):
 * "For each nonland card exiled this way, its owner loses life equal to its mana value and it becomes plotted."
 */
function forEachExiledNonlandLoseLifeAndPlot(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const f = list[i];
  if (f?.op !== 'forEach' || f.guard !== undefined) return null;
  if (f.over.ref !== 'each' || !('filter' in f.over)) return null;
  const fl = f.over.filter;
  if (fl.is?.ref !== 'bound' || fl.zone !== 'exile' || !same(fl.notTypes, ['Land']) || fl.isCard !== true) return null;
  if (f.do.length !== 2) return null;
  const [l, d] = f.do;
  const bound = { ref: 'bound', name: f.as };
  if (!same(l, { op: 'loseLife', who: { ref: 'ownerOf', object: bound }, amount: { q: 'stat', stat: 'manaValue', of: bound } })) return null;
  if (!same(d, { op: 'designateObject', what: bound, designation: 'plotted' })) return null;
  return {
    clauses: [plain('for each nonland card exiled this way, its owner loses life equal to its mana value and it becomes plotted', { standalone: true })],
    consumed: 1,
  };
}

/** The folds of nau-dune-1 (render/fold.ts#foldAt). */
export function foldNauDune1(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return tapAndGoadOppTarget(list, i, st) ?? destroyedPlayersSearchLandOrSubtype(list, i, st) ?? forEachExiledNonlandLoseLifeAndPlot(list, i, st);
}
