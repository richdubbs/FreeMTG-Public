/**
 * Commander round edh-b-44: the folds of the steps its templates build (render/fold.ts#foldAt tries `foldEdhB44` among the other slices' own folds). A fold applies only when every
 * part is exactly what the idiom says. CR cites are from the Comprehensive Rules text of 2026-09-25.
 *
 * `youThenOpponentsChoose` (CR 608.2c, 608.2d, 101.4, 406.1; Sculpted Sunburst, eff.edhb44.choose.youThenOpponents.lesserPower.exileNotChosen): "Choose a creature you control, then each
 * opponent chooses a creature they control with equal or lesser power. If you chose a creature this way, exile each creature not chosen by any player this way.": your choice, and when
 * you made one (ruling 2022-06-10: with no creature to choose, nothing is exiled) each opponent's choice among their permanents whose power is not more than your choice's, then the exile
 * of every permanent of the description that no player chose. The opponents' choices are written inside the condition: without your choice they change nothing.
 */
import type { EffectStep, ObjectFilter } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const keysAre = (x: object, keys: readonly string[]): boolean => Object.keys(x).every((k) => keys.includes(k));

function youThenOpponentsChoose(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, c] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseObjects' || c?.op !== 'if') return null;
  if (!keysAre(a, ['op', 'who', 'from', 'min', 'max', 'as']) || !same(a.who, { ref: 'you' }) || a.min !== 1 || a.max !== 1 || a.as !== 'chosen') return null;
  const af = a.from.ref === 'each' && 'filter' in a.from ? (a.from.filter as ObjectFilter) : undefined;
  if (af === undefined || !keysAre(af, ['anyOf', 'controller']) || af.controller !== 'you' || af.anyOf?.length !== 1) return null;
  const mine = { ref: 'bound', name: 'chosen' };
  if (!keysAre(c, ['op', 'cond', 'then']) || !same(c.cond, { cond: 'exists', of: mine }) || c.then.length !== 2) return null;
  const [b, x] = [c.then[0]!, c.then[1]!];
  if (b.op !== 'chooseObjects' || !keysAre(b, ['op', 'who', 'from', 'min', 'max', 'perPlayer', 'as']) || !same(b.who, { ref: 'iterating' }) || b.min !== 1 || b.max !== 1 || b.as !== 'chosen2'
    || !same(b.perPlayer, { ref: 'each', who: 'opponent' })) return null;
  const bf = b.from.ref === 'each' && 'filter' in b.from ? (b.from.filter as ObjectFilter) : undefined;
  if (bf === undefined || !keysAre(bf, ['anyOf', 'controller', 'power']) || bf.anyOf?.length !== 1 || !same(bf.controller, { ref: 'iterating' })
    || !same(bf.power, { op: '<=', value: { q: 'stat', stat: 'power', of: mine } })) return null;
  if (x.op !== 'move' || !keysAre(x, ['op', 'what', 'to']) || !same(x.to, { zone: 'exile' }) || x.what.ref !== 'each' || !('filter' in x.what)) return null;
  const xf = x.what.filter as ObjectFilter;
  if (!keysAre(xf, ['anyOf', 'not']) || xf.anyOf?.length !== 1 || !same(xf.not, { is: { ref: 'union', of: [mine, { ref: 'bound', name: 'chosen2' }] } })) return null;
  const [f, g, h] = [af.anyOf[0]!, bf.anyOf[0]!, xf.anyOf[0]!];
  // each description is a plain one of permanents (no zone, no controller of its own: the sentence says whose they are)
  if ([f, g, h].some((d) => d.zone !== undefined || d.controller !== undefined || d.owner !== undefined || d.is !== undefined || d.power !== undefined)) return null;
  const [fa, ga] = [K.np(f, st, { det: 'a' }), K.np(g, st, { det: 'a' })];
  const each = K.np(h, st, { det: 'none', plural: false });
  return { clauses: [plain(`choose ${fa} you control, then each opponent chooses ${ga} they control with equal or lesser power. if you chose ${fa} this way, exile each ${each} not chosen by any player this way`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-b-44 (render/fold.ts#foldAt). */
export function foldEdhB44(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return youThenOpponentsChoose(list, i, st);
}
