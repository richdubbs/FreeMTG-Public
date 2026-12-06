/**
 * edh-j-515: the folds of its templates (parser/templates/zz-cloud/edh-j-515.json), called from render/fold.ts#foldAt.
 *
 * Phyrexian Portal (CR 700.3, 700.3a, 700.3c-d, 701.20e, 608.2d, 701.23a): "If your library has ten or more cards in it, target opponent looks at the top ten cards of your library and
 * separates them into two face-down piles. Exile one of those piles. Search the other pile for a card, put it into your hand, then shuffle the rest of that pile into your library."
 *   `separatesTwoFaceDown`   the guarded look and the guarded separation of exactly those cards into two face-down piles (`piles.bothFaceDown`), one sentence with the player as subject
 *   `exilesOneOfThose`       the move of the pile the separation bound as its chosen pile into exile
 *   `searchesOtherPile`      the search of the pile the separation bound as its other pile, the found card into your hand, then the shuffle of your library
 * Only those shapes: a `bothFaceDown` separation is built by these templates alone. Oracle's words only (no new equivalence: render/equivalence.ts#ALT_SITES).
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { acting, plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const isBound = (ref: ObjRef | undefined, name: string | undefined): boolean => name !== undefined && ref?.ref === 'bound' && ref.name === name;

function separatesTwoFaceDown(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'look' || b?.op !== 'piles' || b.bothFaceDown !== true || a.as === undefined || a.guard === undefined || JSON.stringify(a.guard) !== JSON.stringify(b.guard)) return null;
  if (a.at.ref !== 'topCards' || a.at.player.ref !== 'you' || !isBound(b.cards, a.as) || JSON.stringify(b.separator) !== JSON.stringify(a.who) || b.chooser.ref !== 'you' || a.rebind !== undefined) return null;
  const cond = K.cond(a.guard, st);
  const look = K.clause({ ...a, guard: undefined }, st);
  if (look.pred === undefined) return null;
  return { clauses: [plain(`if ${cond}, ${look.sub} and separates them into two face-down piles`)], consumed: 2 };
}

function exilesOneOfThose(list: EffectStep[], i: number): Folded | null {
  const m = list[i];
  if (m?.op !== 'move' || m.guard !== undefined || m.until !== undefined || m.by !== undefined || m.as !== undefined || JSON.stringify(m.to) !== '{"zone":"exile"}' || m.what.ref !== 'bound') return null;
  const name = m.what.name;
  if (!list.slice(0, i).some((x) => x.op === 'piles' && x.bothFaceDown === true && x.chosen === name)) return null;
  return { clauses: [acting('you', 'exile one of those piles', 'you exile one of those piles')], consumed: 1 };
}

function searchesOtherPile(list: EffectStep[], i: number): Folded | null {
  const s = list[i];
  const m = list[i + 1];
  const sh = list[i + 2];
  if (s?.op !== 'search' || m?.op !== 'move' || sh?.op !== 'shuffle' || s.guard !== undefined || m.guard !== undefined || sh.guard !== undefined) return null;
  if (s.who.ref !== 'you' || s.zone !== 'library' || s.max !== 1 || s.min !== undefined || s.owner !== undefined || sh.who.ref !== 'you' || !isBound(m.what, s.as) || m.until !== undefined || m.by !== undefined) return null;
  if (JSON.stringify(m.to) !== '{"zone":"hand"}' || Object.keys(s.filter).join() !== 'is' || s.filter.is?.ref !== 'bound') return null;
  const name = s.filter.is.name;
  if (!list.slice(0, i).some((x) => x.op === 'piles' && x.bothFaceDown === true && x.other === name)) return null;
  const imp = 'search the other pile for a card, put it into your hand, then shuffle the rest of that pile into your library';
  return { clauses: [acting('you', imp, `you ${imp}`)], consumed: 3 };
}

export function foldEdhJ515(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return separatesTwoFaceDown(list, i, st) ?? exilesOneOfThose(list, i) ?? searchesOtherPile(list, i);
}
