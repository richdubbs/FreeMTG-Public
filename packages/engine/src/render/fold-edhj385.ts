/**
 * Commander replacement worker, round edh-j-385: the fold of the step its template builds (render/fold.ts#foldAt tries `foldEdhJ385` after edh-d-46's folds). A fold applies only when
 * every part is exactly what the idiom says. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const IT = { ref: 'iterating' };

/**
 * "Each player who controls four or fewer lands may search their library for up to X basic land cards and put them onto the battlefield, where X is five minus the number of lands they
 * control." (Natural Balance; CR 109.4, 101.4, 608.2e, 701.23a, 107.3): the players with at most four lands each find up to five less their land count. Exactly that loop
 * (eff.edhj385.eachPlayerFewLands.mayFetchBasics.fiveMinus).
 */
function eachPlayerFewLandsFetchBasics(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const f = list[i];
  if (f?.op !== 'forEach' || f.guard !== undefined || f.as !== 'fewLands' || f.gather !== undefined) return null;
  const expected = {
    op: 'forEach', over: { ref: 'controlsCount', filter: { types: ['Land'] }, atMost: 4 }, as: 'fewLands',
    do: [{ op: 'may', who: IT, do: [
      { op: 'search', who: IT, zone: 'library', filter: { supertypes: ['Basic'], types: ['Land'] }, min: 0, max: { q: 'math', op: '-', args: [5, { q: 'count', of: { ref: 'each', filter: { types: ['Land'], controller: IT } } }] }, as: 'search' },
      { op: 'move', what: { ref: 'bound', name: 'search' }, to: { zone: 'battlefield', controller: IT } },
    ] }],
  };
  if (!same(f, expected)) return null;
  return { clauses: [plain('each player who controls four or fewer lands may search their library for up to x basic land cards and put them onto the battlefield, where x is five minus the number of lands they control', { standalone: true })], consumed: 1 };
}

/** The folds of edh-j-385 (render/fold.ts#foldAt). */
export function foldEdhJ385(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachPlayerFewLandsFetchBasics(list, i, st);
}
