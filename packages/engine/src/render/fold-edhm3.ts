/**
 * edh-m-3 (Commander group E, part 3): the folds of its readings, called from render/fold.ts#foldAt. Each applies only when every part is exactly what the idiom says. No value
 * import of render/fold.ts (an import cycle).
 *
 * `youChooseOneRevealedPutIntoTheirGraveyard` (CR 701.20a, 608.2c-d, 400.3, 404.1; Balshan Beguiler): "That player reveals the top two cards of their library. You choose one of those cards and put
 * it into their graveyard.": the step after another player's reveal of the top cards of their library, your choice of exactly one of those cards, and its move to a graveyard (each card goes
 * to its owner's graveyard, so the revealing player's, "their graveyard"). Only a player other than you, who revealed the top cards of their own library.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function youChooseOneRevealedPutIntoTheirGraveyard(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [r, a, b] = [list[i - 1], list[i], list[i + 1]];
  if (i < 1 || r?.op !== 'reveal' || a?.op !== 'chooseObjects' || b?.op !== 'move' || r.as === undefined || a.as === undefined) return null;
  if (r.guard !== undefined || a.guard !== undefined || b.guard !== undefined || r.to !== undefined || r.who.ref === 'you') return null;
  if (r.what.ref !== 'topCards' || !same(r.what.player, r.who) || r.what.allButBottom !== undefined) return null;
  if (!same(a.who, { ref: 'you' }) || a.min !== 1 || a.max !== 1 || a.random !== undefined || a.perPlayer !== undefined || a.groupLimit !== undefined || a.distinct !== undefined) return null;
  if (!same(a.from, { ref: 'each', filter: { is: { ref: 'bound', name: r.as }, zone: 'library' } })) return null;
  if (!same(b.what, { ref: 'bound', name: a.as }) || !same(b.to, { zone: 'graveyard' }) || b.until !== undefined || b.as !== undefined || b.link !== undefined || b.remember !== undefined) return null;
  if (st.info.get(`b:${r.as}`)?.revealedTop !== true) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"${a.as}"`) || JSON.stringify(x).includes(`"${r.as}"`))) return null;
  return { clauses: [plain('you choose one of those cards and put it into their graveyard', { standalone: true })], consumed: 2 };
}

/** The folds of edh-m-3 (render/fold.ts#foldAt). */
export function foldEdhM3(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return youChooseOneRevealedPutIntoTheirGraveyard(list, i, st);
}
