/**
 * edh-j-165 folds of its templates (parser/templates/zz-cloud/edh-j-165.json), called from render/fold.ts#foldAt. Every fold compares the whole step JSON, so the card's words are
 * printed for that program only. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 * CR cites are from memory: unverified.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const ITER = { ref: 'iterating' };
const BOUND = { ref: 'bound', name: 'c' };

/**
 * `eachPlayerNameRevealTopHandElseBottom` (CR 608.2d, 701.16a, 401.3; Conundrum Sphinx, eff.edhj165.eachPlayer.nameRevealTop.handElseBottom): "Each player chooses a card name. Then each
 * player reveals the top card of their library. If the card a player revealed has the name they chose, that player puts it into their hand. If it doesn't, that player puts it on the
 * bottom of their library.": for each player in turn order, the player names a card, reveals the top card of their library and puts it into their hand when it has the name, else on the
 * bottom. The program runs the naming and the reveal player by player; each player's choice and card are their own, so the outcome is that of the rulings' order; only what a player knows when naming, and the order of reveal triggers, differ.
 */
function eachPlayerNameRevealTopHandElseBottom(list: EffectStep[], i: number): Folded | null {
  const s = list[i];
  if (s?.op !== 'forEach' || s.gather !== undefined) return null;
  if (!same(s.over, { ref: 'each', who: 'player' }) || s.do.length !== 3) return null;
  const [n, r, f] = s.do as [EffectStep, EffectStep, EffectStep];
  if (n.op !== 'chooseValue' || typeof n.as !== 'string' || !same(n, { op: 'chooseValue', who: ITER, what: 'cardName', as: n.as, link: 'cardName' })) return null;
  if (!same(r, { op: 'reveal', who: ITER, what: { ref: 'topCards', player: ITER, count: 1 }, as: 'c' })) return null;
  if (!same(f, { op: 'if', cond: { cond: 'matches', object: BOUND, filter: { chosen: { link: 'cardName', quality: 'cardName' } } }, then: [{ op: 'move', what: BOUND, to: { zone: 'hand' } }], else: [{ op: 'move', what: BOUND, to: { zone: 'library', position: 'bottom' } }] })) return null;
  return {
    clauses: [
      plain('each player chooses a card name', { standalone: true }),
      plain('then each player reveals the top card of their library', { standalone: true }),
      plain('if the card a player revealed has the name they chose, that player puts it into their hand', { standalone: true }),
      plain("if it doesn't, that player puts it on the bottom of their library", { standalone: true }),
    ],
    consumed: 1,
  };
}

export function foldEdhJ165(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  return eachPlayerNameRevealTopHandElseBottom(list, i);
}
