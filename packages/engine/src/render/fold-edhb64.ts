/**
 * Commander round edh-b-64: the folds of the steps its templates build (render/fold.ts#foldAt tries `foldEdhB64` among the other slices' own folds). A fold applies only when every
 * part is exactly what the idiom says. CR cites are from the Comprehensive Rules text of 2026-09-25.
 *
 * `isAnIslandWhileCounter` (CR 305.7, 611.2b, 613.1d; Quicksilver Fountain, rulings 2004-12-01; eff.edhb64.obj.isAnIsland.whileItHasCounter): "That land is an Island for as long as it
 * has a flood counter on it.": the land type of one object set to Island (layer 4) for as long as that same object has a counter of the kind, whatever happens to the source.
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { numWord, withArticle } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function isAnIslandWhileCounter(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'effect' || Object.keys(a).some((k) => !['op', 'duration', 'effects', 'sentence'].includes(k)) || a.effects.length !== 1) return null;
  const d = a.duration as { d?: string; object?: ObjRef; as?: string; counter?: string } | undefined;
  const e = a.effects[0]!;
  if (d?.d !== 'whileObject' || d.as !== 'counter' || typeof d.counter !== 'string' || Object.keys(d).length !== 4 || e.s !== 'continuous' || Object.keys(e).some((k) => !['s', 'affects', 'mods'].includes(k))) return null;
  // edh-j-620 (eff.edhj620.obj.isASwamp.whileItHasCounter; Cyclopean Tomb): the same idiom for a Swamp
  const landType = same(e.mods, [{ layer: 4, subtypes: { set: ['Island'] } }]) ? 'an island' : same(e.mods, [{ layer: 4, subtypes: { set: ['Swamp'] } }]) ? 'a swamp' : null;
  if (!same(e.affects, d.object) || landType === null) return null;
  const who = K.obj(d.object!, st, 'subject');
  if (who.plural) return null;
  return { clauses: [plain(`${who.text} is ${landType} for as long as it has ${withArticle(`${d.counter} counter`)} on it`, { standalone: true })], consumed: 1 };
}

/**
 * `removeAllFromThem` (CR 603.4, 608.2c, 122.1; Quicksilver Fountain): after the intervening "if all lands on the battlefield are Islands", the removal of every counter of a kind from
 * every land is "remove all flood counters from them" (parser/lower/ability.ts reads "them" as the lands of that condition).
 */
function removeAllFromThem(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'removeCounters' || list.length !== 1 || !same({ ...a, sentence: undefined }, { op: 'removeCounters', from: { ref: 'each', filter: { types: ['Land'] } }, kind: a.kind, count: 'all' })) return null;
  if (!same(st.interveningIf, { cond: 'not', of: { cond: 'exists', of: { ref: 'each', filter: { types: ['Land'], not: { subtypes: ['Island'] } } } } })) return null;
  return { clauses: [plain(`remove all ${a.kind} counters from them`, { standalone: true })], consumed: 1 };
}

/**
 * `returnUnlessControllerHasYouDraw` (CR 115.1, 608.2c, 101.4, 121.1; Decoy Gambit, rulings 2020-04-17; eff.edhb64.eachOpp.chooseTarget.returnUnlessControllerHasYouDraw): after "For
 * each opponent, choose up to one target creature that player controls" (render/program.ts#chosenFirst, joined with ", then" for exactly this shape), "return that creature to its owner's
 * hand unless its controller has you draw a card": each opponent in turn order chooses whether their targeted creature stays (the pick is "you draw a card"), then you draw a card for
 * each pick, then every other targeted creature returns to its owner's hand at the same time. Only that exact shape, to the end of the list.
 */
export function returnsUnlessControllerHasYouDraw(list: readonly EffectStep[], i: number): ObjRef | null {
  const [fe, dr, mv] = [list[i], list[i + 1], list[i + 2]];
  if (fe?.op !== 'forEach' || dr?.op !== 'draw' || mv?.op !== 'move' || list.length !== i + 3 || fe.gather === undefined) return null;
  const only = fe.do[0];
  const T = only?.op === 'chooseObjects' && only.from.ref === 'each' ? only.from.filter?.is : undefined;
  if (T?.ref !== 'target') return null;
  const it = { ref: 'iterating' };
  const g = { ref: 'bound', name: fe.gather };
  if (!same({ ...fe, sentence: undefined }, { op: 'forEach', over: { ref: 'each', who: 'opponent' }, as: fe.as, gather: fe.gather, do: [{ op: 'chooseObjects', who: it, from: { ref: 'each', filter: { is: T, controller: it } }, min: 0, max: 'any', as: fe.gather }] })) return null;
  if (!same({ ...dr, sentence: undefined }, { op: 'draw', who: { ref: 'you' }, count: { q: 'count', of: g } })) return null;
  if (!same({ ...mv, sentence: undefined }, { op: 'move', what: { ref: 'each', filter: { is: T, not: { is: g } } }, to: { zone: 'hand' } })) return null;
  return T;
}

function returnUnlessControllerHasYouDraw(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const T = returnsUnlessControllerHasYouDraw(list, i);
  if (T === null || T.ref !== 'target') return null;
  const spec = st.specs.get(T.id);
  if (spec === undefined || (spec as { perOpponent?: true }).perOpponent !== true || spec.min !== 0 || spec.max !== 1) return null;
  K.obj(T, st, 'object'); // (the targets are read, as every step that names them reads them)
  return { clauses: [plain("return that creature to its owner's hand unless its controller has you draw a card", { standalone: true })], consumed: 3 };
}

/**
 * `secretlyChooseOwnAndOtherDestroy` (CR 608.2d, 101.4, 701.8a; Call to the Void, rulings 2022-06-10; eff.edhb64.eachPlayer.secretlyChooses.ownAndOther.destroy): "Each player secretly
 * chooses a creature they control and a creature they don't control. Then those choices are revealed. Destroy each creature chosen this way.": every player chooses one creature they
 * control, every player chooses one they don't (no choice is said or shown before the destruction: a secret choice does not depend on the order it is asked in), then every creature chosen
 * is destroyed at once (a creature chosen twice, once). Only that exact shape, alone.
 */
function secretlyChooseOwnAndOtherDestroy(list: EffectStep[], i: number): Folded | null {
  const [a, b, d] = [list[i], list[i + 1], list[i + 2]];
  if (i !== 0 || list.length !== 3 || a?.op !== 'forEach' || b?.op !== 'forEach' || d?.op !== 'destroy' || a.gather === undefined || b.gather === undefined || a.gather === b.gather) return null;
  const it = { ref: 'iterating' };
  const loop = (fe: typeof a, f: object, reveal: boolean): object => ({ op: 'forEach', over: { ref: 'each', who: 'player' }, as: fe.as, gather: fe.gather, do: [{ op: 'chooseObjects', who: it, from: { ref: 'each', filter: f }, min: 1, max: 1, as: fe.gather, secret: true }], ...(reveal ? { revealChoices: true } : {}) });
  if (!same({ ...a, sentence: undefined }, loop(a, { types: ['Creature'], controller: it }, false)) || !same({ ...b, sentence: undefined }, loop(b, { types: ['Creature'], not: { controller: it } }, true))) return null;
  if (!same({ ...d, sentence: undefined }, { op: 'destroy', what: { ref: 'each', filter: { anyOf: [{ is: { ref: 'bound', name: a.gather } }, { is: { ref: 'bound', name: b.gather } }] } } })) return null;
  return { clauses: [plain("each player secretly chooses a creature they control and a creature they don't control. then those choices are revealed. destroy each creature chosen this way", { standalone: true })], consumed: 3 };
}

/**
 * `lookEachToGraveyardUnlessYouPayLife` (CR 701.20e, 118.12a, 119.4; Moonlight Bargain; eff.edhb64.lookTop.eachToGraveyardUnlessYouPayLife.restToHand): "Look at the top five cards of
 * your library. For each card, put that card into your graveyard unless you pay 2 life. Then put the rest into your hand.": the payment is offered to you card by card; a card not paid
 * for goes to your graveyard; the cards looked at that are still in your library afterwards go to your hand. Only that exact shape.
 */
function lookEachToGraveyardUnlessYouPayLife(list: EffectStep[], i: number): Folded | null {
  const [l, f, m] = [list[i], list[i + 1], list[i + 2]];
  if (l?.op !== 'look' || f?.op !== 'forEach' || m?.op !== 'move' || typeof (l as { as?: string }).as !== 'string' || l.at.ref !== 'topCards') return null;
  const as = (l as { as?: string }).as!;
  const n = l.at.count;
  const pay = f.do.length === 1 && f.do[0]!.op === 'pay' ? f.do[0]! : undefined;
  const life = pay?.cost.other?.length === 1 && pay.cost.other[0]!.kind === 'payLife' ? pay.cost.other[0]!.amount : undefined;
  if (typeof n !== 'number' || n < 2 || typeof life !== 'number') return null;
  const group = { ref: 'each', filter: { is: { ref: 'bound', name: as }, zone: 'library' } };
  if (!same({ ...l, sentence: undefined }, { op: 'look', who: { ref: 'you' }, at: { ref: 'topCards', player: { ref: 'you' }, count: n }, as })) return null;
  if (!same({ ...f, sentence: undefined }, { op: 'forEach', over: group, as: f.as, do: [{ op: 'pay', who: { ref: 'you' }, cost: { other: [{ kind: 'payLife', amount: life }] }, else: [{ op: 'move', what: { ref: 'bound', name: f.as }, to: { zone: 'graveyard' } }] }] })) return null;
  if (!same({ ...m, sentence: undefined }, { op: 'move', what: group, to: { zone: 'hand' } })) return null;
  return { clauses: [plain(`look at the top ${numWord(n)} cards of your library. For each card, put that card into your graveyard unless you pay ${life} life. Then put the rest into your hand`, { standalone: true })], consumed: 3 };
}

/**
 * `forEachCreatureSearchSameName` (CR 701.23a, 201.2a, 608.2c; Doubling Chant, rulings 2011-09-22; eff.edhb64.forEach.mySearch.sameName.putAll.shuffle): "For each creature you control,
 * you may search your library for a creature card with the same name as that creature. Put those cards onto the battlefield, then shuffle.": one optional search in which at most
 * one creature card is found for each creature you control, by that creature's name as it is now (`search.oneForEachNameOf`); the cards found are put onto the battlefield together; then
 * the shuffle, whether or not you searched.
 */
function forEachCreatureSearchSameName(list: EffectStep[], i: number): Folded | null {
  const [m, sh] = [list[i], list[i + 1]];
  if (m?.op !== 'may' || sh?.op !== 'shuffle' || m.do.length !== 2) return null;
  const search = m.do[0]!;
  if (search.op !== 'search' || typeof search.as !== 'string') return null;
  const group = { ref: 'each', filter: { types: ['Creature'], controller: 'you' } };
  if (!same({ ...m, sentence: undefined }, { op: 'may', who: { ref: 'you' }, do: [
    { op: 'search', who: { ref: 'you' }, zone: 'library', filter: { types: ['Creature'] }, min: 0, max: { q: 'count', of: group }, oneForEachNameOf: group, as: search.as },
    { op: 'move', what: { ref: 'bound', name: search.as }, to: { zone: 'battlefield', controller: { ref: 'you' } } }] })) return null;
  if (!same({ ...sh, sentence: undefined }, { op: 'shuffle', who: { ref: 'you' } })) return null;
  return { clauses: [plain('for each creature you control, you may search your library for a creature card with the same name as that creature. Put those cards onto the battlefield, then shuffle', { standalone: true })], consumed: 2 };
}

/** The folds of edh-b-64 (render/fold.ts#foldAt). */
export function foldEdhB64(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return isAnIslandWhileCounter(list, i, st) ?? removeAllFromThem(list, i, st) ?? returnUnlessControllerHasYouDraw(list, i, st) ?? secretlyChooseOwnAndOtherDestroy(list, i) ?? lookEachToGraveyardUnlessYouPayLife(list, i) ?? forEachCreatureSearchSameName(list, i);
}
