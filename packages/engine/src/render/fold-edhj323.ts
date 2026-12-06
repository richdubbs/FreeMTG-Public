/**
 * edh-j-323 (replacement round of group B/D): the folds of its templates, called from render/fold.ts#foldAt. CR cites are from memory: unverified.
 *
 * `drawThenEveryoneThenDrawnThisWay` (CR 121.1, 603.7, 603.2, 603.3d; Explosion of Riches, template eff.edhj323.whenever.cardDrawnThisWay.thenEffects): three consecutive instructions, you
 * draw a card, each other player may draw a card, then a delayed trigger of this resolution for each card drawn that deals damage to a player the game picks at random among your
 * opponents: "Draw a card, then each other player may draw a card. Whenever a card is drawn this way, ~ deals N damage to target opponent chosen at random from among your opponents." Only
 * that exact shape; anything else renders as before.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function drawThenEveryoneThenDrawnThisWay(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  const c = list[i + 2];
  if (a?.op !== 'draw' || b?.op !== 'may' || c?.op !== 'delay') return null;
  if (a.guard !== undefined || a.as !== undefined || b.guard !== undefined || b.as !== undefined || c.guard !== undefined || c.as !== undefined) return null;
  if (!same(a.who, { ref: 'you' }) || a.count !== 1 || a.upTo !== undefined || a.revealDrawn !== undefined) return null;
  const others = { ref: 'each', who: 'otherPlayer' };
  if (!same(b.who, others) || b.do.length !== 1) return null;
  const bd = b.do[0]!;
  if (bd.op !== 'draw' || bd.guard !== undefined || bd.as !== undefined || !same(bd.who, { ref: 'iterating' }) || bd.count !== 1 || bd.upTo !== undefined || bd.revealDrawn !== undefined) return null;
  if (!same(c.when, { at: 'event', event: { ev: 'draw' } }) || c.thisResolution !== true || c.once !== undefined || c.batch !== undefined || c.wholeBatch !== undefined || c.duration !== undefined || c.capture !== undefined) return null;
  const t = c.targets?.[0];
  if (c.targets?.length !== 1 || t === undefined || t.kind !== 'player' || t.random !== true || t.min !== 1 || t.max !== 1 || !same(t.players, { who: 'opponent' })) return null;
  if (c.do.length !== 1) return null;
  const d = c.do[0]!;
  if (d.op !== 'damage' || d.guard !== undefined || d.as !== undefined || !same(d.source, { ref: 'self' }) || !same(d.to, { ref: 'target', id: t.id }) || typeof d.amount !== 'number') return null;
  st.used.add(t.id);
  return { clauses: [plain(`draw 1 card, then each other player may draw 1 card. whenever 1 card is drawn this way, ~ deals ${d.amount} damage to target opponent chosen at random from among your opponents`)], consumed: 3 };
}

/**
 * `revealEachOpponentChoosesDifferentNonland` (CR 101.4, 701.20a, 608.2d, 401.4; Manifold Insights, template eff.edhj323.revealTop.startingNextOpp.eachChoosesDifferentNonland.toHand.restBottomRandom):
 * reveal the top cards of your library, each opponent in turn order from the next one chooses a different nonland card of them, the chosen cards go into your hand and the rest on the
 * bottom of the library in a random order. Only that exact shape.
 */
function revealEachOpponentChoosesDifferentNonland(list: EffectStep[], i: number): Folded | null {
  const [a, b, c, d] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
  if (a?.op !== 'reveal' || b?.op !== 'chooseObjects' || c?.op !== 'move' || d?.op !== 'move' || typeof a.as !== 'string' || typeof b.as !== 'string') return null;
  if (a.guard !== undefined || b.guard !== undefined || c.guard !== undefined || d.guard !== undefined || a.to !== undefined || a.anyNumber !== undefined) return null;
  if (!same(a.who, { ref: 'you' }) || a.what.ref !== 'topCards' || !same(a.what.player, { ref: 'you' }) || typeof a.what.count !== 'number') return null;
  const seen = { ref: 'bound', name: a.as };
  if (!same(b.who, { ref: 'each', who: 'opponent' }) || !same(b.startingWith, { ref: 'you' }) || b.min !== 1 || b.max !== 1 || b.unchosen !== true) return null;
  if (!same(b.from, { ref: 'each', filter: { is: seen, zone: 'library', notTypes: ['Land'] } })) return null;
  if (!same(c.what, { ref: 'bound', name: b.as }) || !same(c.to, { zone: 'hand' })) return null;
  if (!same(d.what, { ref: 'each', filter: { is: seen, zone: 'library' } }) || !same(d.to, { zone: 'library', position: 'bottom', order: 'random' })) return null;
  return { clauses: [plain(`reveal the top ${a.what.count} cards of your library. starting with the next opponent in turn order, each opponent chooses a different nonland card from among them. put the chosen cards into your hand and the rest on the bottom of your library in a random order`)], consumed: 4 };
}

/** The folds of edh-j-323 beyond the draw (render/fold.ts#foldAt). */
export function foldEdhJ323(list: EffectStep[], i: number): Folded | null {
  return revealEachOpponentChoosesDifferentNonland(list, i);
}
