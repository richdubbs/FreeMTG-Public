/**
 * edh-f-16 (group F, round edh-f-16): the folds of its templates (parser/templates/zz-cloud/edh-f-16.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 *
 * `eachPlayerKeepsUpToShufflesRest` (CR 101.4, 608.2d, 701.24a; Worldpurge, eff.edhf16.eachPlayer.keepsUpTo.shufflesRest): "Each player chooses up to seven cards in their hand, then
 * shuffles the rest into their library.": each player in turn chooses up to N cards of their own hand; every other card of that hand goes into their library, which is shuffled.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const IT = { ref: 'iterating' };
const ALL = { ref: 'each', who: 'player' };

function eachPlayerKeepsUpToShufflesRest(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const f = list[i];
  if (f?.op !== 'forEach' || typeof f.as !== 'string' || f.do.length !== 3) return null;
  const c = f.do[0]!;
  if (c.op !== 'chooseObjects' || typeof c.as !== 'string' || typeof c.max !== 'number' || c.max < 2) return null;
  if (!same(f, { op: 'forEach', over: ALL, as: f.as, do: [
    { op: 'chooseObjects', who: IT, from: { ref: 'each', filter: { zone: 'hand', owner: IT } }, min: 0, max: c.max, as: c.as },
    { op: 'move', what: { ref: 'each', filter: { zone: 'hand', owner: IT, not: { is: { ref: 'bound', name: c.as } } } }, to: { zone: 'library' } },
    { op: 'shuffle', who: IT },
  ] })) return null;
  return { clauses: [plain(`each player chooses up to ${numWord(c.max)} cards in their hand, then shuffles the rest into their library`, { standalone: true })], consumed: 1 };
}

/**
 * `revealEachToHandUnlessOpponentPaysLife` (CR 701.20a, 118.12, 119.4, 406.1; Sword-Point Diplomacy, eff.edhf16.revealTop.eachToHandUnlessOpponentPaysLife.exileRest): "Reveal the top
 * three cards of your library. For each of those cards, put that card into your hand unless any opponent pays 3 life. Then exile the rest.": for each revealed card the opponents are
 * offered the payment in turn until one pays; a card nobody paid for goes to your hand; the revealed cards still in your library afterwards are exiled.
 */
function revealEachToHandUnlessOpponentPaysLife(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const [r, f, m] = [list[i], list[i + 1], list[i + 2]];
  if (r?.op !== 'reveal' || f?.op !== 'forEach' || m?.op !== 'move' || typeof r.as !== 'string' || typeof f.as !== 'string' || r.what.ref !== 'topCards') return null;
  const n = r.what.count;
  const pay = f.do.length === 1 && f.do[0]!.op === 'pay' ? f.do[0]! : undefined;
  const life = pay?.cost.other?.length === 1 && pay.cost.other[0]!.kind === 'payLife' ? pay.cost.other[0]!.amount : undefined;
  if (typeof n !== 'number' || n < 2 || typeof life !== 'number') return null;
  const group = { ref: 'each', filter: { is: { ref: 'bound', name: r.as }, zone: 'library' } };
  if (!same(r, { op: 'reveal', who: { ref: 'you' }, what: { ref: 'topCards', player: { ref: 'you' }, count: n }, as: r.as })) return null;
  if (!same(f, { op: 'forEach', over: group, as: f.as, do: [{ op: 'pay', who: { ref: 'each', who: 'opponent' }, cost: { other: [{ kind: 'payLife', amount: life }] }, else: [{ op: 'move', what: { ref: 'bound', name: f.as }, to: { zone: 'hand' } }] }] })) return null;
  if (!same(m, { op: 'move', what: group, to: { zone: 'exile' } })) return null;
  return { clauses: [plain(`reveal the top ${numWord(n)} cards of your library. For each of those cards, put that card into your hand unless any opponent pays ${life} life. Then exile the rest`, { standalone: true })], consumed: 3 };
}

/**
 * `opponentHandOnLibrarySearchThatMany` (CR 401.4, 701.23a, 400.3, 701.24a; Head Games, eff.edhf16.opponentHandOnLibrary.searchThatMany.theirHand.shuffle): "Target opponent puts the cards
 * from their hand on top of their library. Search that player's library for that many cards. The player puts those cards into their hand, then shuffles.": the target opponent's whole
 * hand goes on top of their library; you search that library for exactly as many cards as were put there; those cards go to their owner's hand and that player shuffles.
 */
function opponentHandOnLibrarySearchThatMany(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [m, s, h, sh] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
  if (m?.op !== 'move' || s?.op !== 'search' || h?.op !== 'move' || sh?.op !== 'shuffle' || typeof m.as !== 'string' || typeof s.as !== 'string' || s.owner?.ref !== 'target') return null;
  const who = s.owner;
  const spec = st.specs.get(who.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1 || !same(spec.players, { who: 'opponent' })) return null;
  // (review: "that many" is the cards that reached the library, not one a replacement effect put elsewhere, CR 614.6)
  // `which: {}`: the move reports only what reached its destination (effects/handlers/zones-move.ts), and the count with a filter reads that report (effects/eval.ts#resultCount)
  const n = { q: 'resultCount', step: m.as, which: {} };
  if (!same(m, { op: 'move', what: { ref: 'each', filter: { zone: 'hand', owner: who } }, to: { zone: 'library', position: 'top' }, as: m.as })) return null;
  if (!same(s, { op: 'search', who: { ref: 'you' }, zone: 'library', owner: who, filter: {}, min: n, max: n, as: s.as })) return null;
  if (!same(h, { op: 'move', what: { ref: 'bound', name: s.as }, to: { zone: 'hand' } }) || !same(sh, { op: 'shuffle', who })) return null;
  st.used.add(who.id);
  st.mentioned.add(`t:${who.id}`);
  return { clauses: [plain("target opponent puts the cards from their hand on top of their library. Search that player's library for that many cards. The player puts those cards into their hand, then shuffles", { standalone: true })], consumed: 4 };
}

/**
 * `revealLibraryOpponentChoosesThreeKinds` (CR 701.20a, 608.2d, 205.2a, 701.24a; Guided Passage, eff.edhf16.revealLibrary.opponentChoosesThreeKinds.hand.shuffle): "Reveal the cards in
 * your library. An opponent chooses from among them a creature card, a land card, and a noncreature, nonland card. You put the chosen cards into your hand. Then shuffle.": you reveal
 * your library, you choose an opponent, that opponent chooses one card of each of the three kinds from it (each that exists), those cards go to your hand, you shuffle.
 */
function revealLibraryOpponentChoosesThreeKinds(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const steps = list.slice(i, i + 7);
  const v = steps[1];
  if (steps.length !== 7 || v?.op !== 'chooseValue' || typeof v.as !== 'string') return null;
  const who = { ref: 'bound', name: v.as };
  const lib = (f: object): object => ({ ref: 'each', filter: { zone: 'library', owner: 'you', ...f } });
  const [a, b, c] = [steps[2]!, steps[3]!, steps[4]!].map((x) => (x.op === 'chooseObjects' ? x.as : undefined));
  if (typeof a !== 'string' || typeof b !== 'string' || typeof c !== 'string') return null;
  if (!same(steps, [
    { op: 'reveal', who: { ref: 'you' }, what: { ref: 'each', filter: { zone: 'library', owner: 'you' } } },
    { op: 'chooseValue', who: { ref: 'you' }, what: 'opponent', as: v.as },
    { op: 'chooseObjects', who, from: lib({ types: ['Creature'] }), min: 1, max: 1, as: a },
    { op: 'chooseObjects', who, from: lib({ types: ['Land'] }), min: 1, max: 1, as: b },
    { op: 'chooseObjects', who, from: lib({ notTypes: ['Creature', 'Land'] }), min: 1, max: 1, as: c },
    { op: 'move', what: { ref: 'union', of: [{ ref: 'bound', name: a }, { ref: 'bound', name: b }, { ref: 'bound', name: c }] }, to: { zone: 'hand' } },
    { op: 'shuffle', who: { ref: 'you' } },
  ])) return null;
  return { clauses: [plain('reveal the cards in your library. An opponent chooses from among them a creature card, a land card, and a noncreature, nonland card. You put the chosen cards into your hand. Then shuffle', { standalone: true })], consumed: 7 };
}

/**
 * `discardAnyNumberThenChooseThatManyNonland` (CR 701.9a, 701.20a, 608.2c, 608.2d; Last Rites, eff.edhf16.discardAnyNumber.targetReveals.chooseThatManyNonland.discards): "Discard any
 * number of cards. Target player reveals their hand, then you choose a nonland card from it for each card discarded this way. That player discards those cards.": you discard the cards
 * you choose; the target player reveals their hand; you choose as many nonland cards of it as you discarded (as many as there are, if fewer); that player discards exactly those.
 */
function discardAnyNumberThenChooseThatManyNonland(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, d, r, p, x] = list.slice(i, i + 5);
  if (c?.op !== 'chooseObjects' || d?.op !== 'discard' || r?.op !== 'reveal' || p?.op !== 'chooseObjects' || x?.op !== 'discard') return null;
  if (typeof c.as !== 'string' || typeof d.as !== 'string' || typeof p.as !== 'string' || r.who.ref !== 'target') return null;
  const who = r.who;
  const spec = st.specs.get(who.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1 || !same(spec.players, { who: 'any' })) return null;
  const b = (name: string): object => ({ ref: 'bound', name });
  const n = { q: 'resultCount', step: d.as };
  if (!same([c, d, r, p, x], [
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { zone: 'hand', owner: 'you' } }, min: 0, max: 'any', as: c.as },
    { op: 'discard', who: { ref: 'you' }, count: { q: 'count', of: b(c.as) }, filter: { is: b(c.as) }, as: d.as },
    { op: 'reveal', who, what: { ref: 'each', filter: { zone: 'hand', owner: who } } },
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { zone: 'hand', owner: who, notTypes: ['Land'] } }, min: n, max: n, as: p.as },
    { op: 'discard', who, count: { q: 'count', of: b(p.as) }, filter: { is: b(p.as) } },
  ])) return null;
  st.used.add(who.id);
  st.mentioned.add(`t:${who.id}`);
  return { clauses: [plain('discard any number of cards. Target player reveals their hand, then you choose a nonland card from it for each card discarded this way. That player discards those cards', { standalone: true })], consumed: 5 };
}

export function foldEdhF16(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachPlayerKeepsUpToShufflesRest(list, i, st) ?? revealEachToHandUnlessOpponentPaysLife(list, i, st) ?? opponentHandOnLibrarySearchThatMany(list, i, st) ?? revealLibraryOpponentChoosesThreeKinds(list, i, st) ?? discardAnyNumberThenChooseThatManyNonland(list, i, st);
}
