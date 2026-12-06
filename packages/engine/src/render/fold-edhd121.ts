/**
 * edh-d-121 (Commander group D, own round 2026-11-10): the fold of its template (parser/templates/zz-cloud/edh-d-121.json), called from render/fold.ts#foldAt. As every fold,
 * it applies only when every part is exactly what the idiom says. No value import of render/fold.ts (an import cycle).
 */
import type { EffectStep, ObjectFilter } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { bind } from './steps-util';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Stitcher Geralf (CR 701.17a, 608.2c, 608.2d, 406.1; template eff.edhd121.exile.upTo.putIntoGraveyardsThisWay, parser/lower/milled-this-way.ts): after a mill that names what it
 * milled, "Exile up to two creature cards put into graveyards this way.": your choice of up to N of the milled cards of a description still in a graveyard, and their exile; the
 * cards exiled are "exiled this way" afterwards. Exactly those two steps, right after that mill.
 */
function exileMilled(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [mill, c, m] = [list[i - 1], list[i], list[i + 1]];
  if (i === 0 || mill?.op !== 'mill' || typeof mill.as !== 'string' || c?.op !== 'chooseObjects' || m?.op !== 'move') return null;
  if (c.from.ref !== 'each' || c.from.filter.types === undefined || c.from.filter.types.length === 0 || typeof c.as !== 'string') return null;
  const types = c.from.filter.types;
  if (!same(c, { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { types, is: { ref: 'bound', name: mill.as }, zone: 'graveyard' } }, min: 0, max: c.max, as: c.as })) return null;
  const { as: exiledAs, ...move } = m as typeof m & { as?: string };
  if (!same(move, { op: 'move', what: { ref: 'bound', name: c.as }, to: { zone: 'exile' } })) return null;
  if (typeof c.max === 'string') return null; // "any number" is another wording
  const n = K.qty(c.max, st);
  const noun = K.np({ types, isCard: true, zone: 'graveyard' } as ObjectFilter, st, { det: 'none', plural: true, noZone: true });
  if (exiledAs !== undefined) bind(st, exiledAs, { nouns: ['card'], plural: true, zone: 'exile', thisWay: 'exiled this way', alts: ['the exiled cards'] });
  return { clauses: [plain(`exile up to ${n} ${noun} put into graveyards this way`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-d-121 (render/fold.ts#foldAt). */
export function foldEdhD121(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return exileMilled(list, i, st);
}
