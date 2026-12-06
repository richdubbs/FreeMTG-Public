/**
 * edh-f-26 (group F, round edh-f-26): the folds of its templates (parser/templates/zz-cloud/edh-f-26.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep, TokenDef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { tokenText } from './steps-zones';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const b = (name: string): object => ({ ref: 'bound', name });
const YOU = { ref: 'you' };
const IT = { ref: 'iterating' };
const names = (steps: readonly (EffectStep | undefined)[]): string[] | null => {
  const out = steps.map((s) => (s as { as?: unknown } | undefined)?.as);
  return out.every((n): n is string => typeof n === 'string') ? out : null;
};

/**
 * `searchThreeTwoOne` (CR 701.23a, 701.20a, 202.3, 608.2c; Firemind's Foresight, eff.edhf26.search.byManaValue.threeTwoOne.shuffle): three searches of your library, for an instant
 * card with mana value 3, then 2, then 1, each revealed and put into your hand; then you shuffle.
 */
function searchThreeTwoOne(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 7);
  const n = names([steps[0], steps[2], steps[4]]);
  if (steps.length !== 7 || n === null) return null;
  const pair = (mv: number, name: string): object[] => [
    { op: 'search', who: YOU, zone: 'library', filter: { types: ['Instant'], manaValue: { op: '==', value: mv } }, max: 1, reveal: true, as: name },
    { op: 'move', what: b(name), to: { zone: 'hand' } },
  ];
  if (!same(steps, [...pair(3, n[0]!), ...pair(2, n[1]!), ...pair(1, n[2]!), { op: 'shuffle', who: YOU }])) return null;
  return { clauses: [plain('search your library for an instant card with mana value 3, reveal it, and put it into your hand. Then repeat this process for instant cards with mana values 2 and 1. Then shuffle', { standalone: true })], consumed: 7 };
}

/**
 * `discardDrawReturnByManaValue` (CR 701.9a, 121.1, 608.2c, 608.2d, 202.3; Queen Kayla bin-Kroog, eff.edhf26.discardHand.drawThatMany.chooseDiscardedByManaValue.return): you discard
 * your hand and draw that many cards; you may choose one artifact or creature card with mana value 1 among the cards discarded this way that are in a graveyard, likewise for 2 and
 * 3; the chosen cards return to the battlefield together.
 */
function discardDrawReturnByManaValue(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 6);
  const n = names([steps[0], steps[2], steps[3], steps[4]]);
  if (steps.length !== 6 || n === null) return null;
  const pick = (mv: number, name: string): object => ({ op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { is: b(n[0]!), zone: 'graveyard', types: ['Artifact', 'Creature'], manaValue: { op: '==', value: mv } } }, min: 0, max: 1, as: name });
  if (!same(steps, [
    { op: 'discard', who: YOU, count: 'hand', as: n[0] },
    { op: 'draw', who: YOU, count: { q: 'resultCount', step: n[0] } },
    pick(1, n[1]!), pick(2, n[2]!), pick(3, n[3]!),
    { op: 'move', what: { ref: 'union', of: [b(n[1]!), b(n[2]!), b(n[3]!)] }, to: { zone: 'battlefield', controller: YOU } },
  ])) return null;
  return { clauses: [plain('discard all the cards in your hand, then draw that many cards. You may choose an artifact or creature card with mana value 1 you discarded this way, then do the same for artifact or creature cards with mana values 2 and 3. Return those cards to the battlefield', { standalone: true })], consumed: 6 };
}

/**
 * `chooseUpToKickedPhaseOut` (CR 702.33d, 608.2d, 702.26a; Temporal Firestorm, eff.edhf26.chooseUpToKicked.creaturesPlaneswalkers.phaseOut): you choose up to as many creatures
 * and planeswalkers you control as the spell was kicked; they phase out.
 */
function chooseUpToKickedPhaseOut(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 2);
  const n = names([steps[0]]);
  if (steps.length !== 2 || n === null) return null;
  if (!same(steps, [
    { op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { types: ['Creature', 'Planeswalker'], controller: 'you' } }, min: 0, max: { q: 'kickCount' }, as: n[0] },
    { op: 'phaseOut', what: b(n[0]!) },
  ])) return null;
  return { clauses: [plain('choose up to X creatures and/or planeswalkers you control, where X is the number of times ~ was kicked. Those permanents phase out', { standalone: true })], consumed: 2 };
}

/**
 * `lookRevealUpToTwoByConvokers` (CR 701.20e, 701.20a, 702.51a, 202.3; Knight-Errant of Eos, eff.edhf26.lookTop.revealUpToTwoCreatures.manaValueConvokers.hand.shuffle): you look at the
 * top N cards, may reveal up to two creature cards of them whose mana value is at most the number of creatures that convoked the source, put those into your hand and shuffle.
 */
function lookRevealUpToTwoByConvokers(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 5);
  const l = steps[0];
  const n = names([steps[0], steps[1]]);
  if (steps.length !== 5 || n === null || l?.op !== 'look' || l.at.ref !== 'topCards') return null;
  const count = l.at.count;
  if (typeof count !== 'number' || count < 2) return null;
  if (!same(steps, [
    { op: 'look', who: YOU, at: { ref: 'topCards', player: YOU, count }, as: n[0] },
    { op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { is: b(n[0]!), zone: 'library', types: ['Creature'], manaValue: { op: '<=', value: { q: 'count', of: { ref: 'convokers' } } } } }, min: 0, max: 2, as: n[1] },
    { op: 'reveal', who: YOU, what: b(n[1]!) },
    { op: 'move', what: b(n[1]!), to: { zone: 'hand' } },
    { op: 'shuffle', who: YOU },
  ])) return null;
  return { clauses: [plain(`look at the top ${numWord(count)} cards of your library. You may reveal up to two creature cards with mana value X or less from among them, where X is the number of creatures that convoked ~. Put the revealed cards into your hand, then shuffle`, { standalone: true })], consumed: 5 };
}

const greatest = (filter: object): object => ({ op: '==', value: { q: 'stat', stat: 'manaValue', of: { ref: 'each', filter: { ...filter, controller: IT } }, agg: 'max' } });

/**
 * `eachOpponentReturnsGreatest` (CR 202.3, 608.2d, 101.4, 701.9a; Dispersal, eff.edhf26.eachOpponent.returnsGreatestManaValueNonland.thenDiscards): each opponent chooses one nonland
 * permanent they control whose mana value is the greatest among the permanents they control; those return to their owners' hands; then each opponent discards.
 */
function eachOpponentReturnsGreatest(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 3);
  const n = names([steps[0]]);
  const d = steps[2];
  if (steps.length !== 3 || n === null || d?.op !== 'discard' || typeof d.count !== 'number' || d.count < 1) return null;
  const opponents = { ref: 'each', who: 'opponent' };
  if (!same(steps, [
    { op: 'chooseObjects', who: IT, from: { ref: 'each', filter: { notTypes: ['Land'], controller: IT, manaValue: greatest({}) } }, min: 1, max: 1, perPlayer: opponents, as: n[0] },
    { op: 'move', what: b(n[0]!), to: { zone: 'hand' } },
    { op: 'discard', who: opponents, count: d.count },
  ])) return null;
  const cards = d.count === 1 ? 'a card' : `${numWord(d.count)} cards`;
  return { clauses: [plain(`each opponent returns a nonland permanent they control with the greatest mana value among permanents they control to its owner's hand, then discards ${cards}`, { standalone: true })], consumed: 3 };
}

/**
 * `eachPlayerSacrificesGreatestUnlessPays` (CR 202.3, 608.2d, 101.4, 118.12, 701.21a; Tariff, eff.edhf26.eachPlayer.sacrificesGreatestManaValueCreature.unlessPaysItsManaCost): each
 * player chooses one creature they control whose mana value is the greatest among their creatures; each player in turn sacrifices theirs unless they pay its mana cost.
 */
function eachPlayerSacrificesGreatestUnlessPays(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 2);
  const n = names([steps[0], steps[1]]);
  if (steps.length !== 2 || n === null) return null;
  const players = { ref: 'each', who: 'player' };
  const one = { ref: 'each', filter: { is: b(n[0]!), controller: IT } };
  if (!same(steps, [
    { op: 'chooseObjects', who: IT, from: { ref: 'each', filter: { types: ['Creature'], controller: IT, manaValue: greatest({ types: ['Creature'] }) } }, min: 1, max: 1, perPlayer: players, as: n[0] },
    { op: 'forEach', over: players, as: n[1], do: [{ op: 'pay', who: IT, cost: {}, manaCostOf: one, else: [{ op: 'sacrifice', what: one, byControllers: true }] }] },
  ])) return null;
  return { clauses: [plain("each player sacrifices the creature they control with the greatest mana value unless they pay that creature's mana cost. If two or more creatures a player controls are tied for greatest, that player chooses one", { standalone: true })], consumed: 2 };
}

/**
 * `exileThriceRepeatTokens` (CR 406.1, 608.2c, 111.1; Rally the Horde, eff.edhf26.exileTopThrice.repeatWhileLastNonland.tokensPerNonland): you exile the top card of your library
 * three times; the three exiles are done again until the third card exiled in a run is a land card (or a run exiles nothing); then one token for each nonland card exiled in
 * all the runs. The step that names the cards of a run offers no choice (all of them are taken).
 */
function exileThriceRepeatTokens(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 2);
  const [r, c] = steps;
  if (steps.length !== 2 || r?.op !== 'repeat' || c?.op !== 'createToken' || r.do.length !== 4 || r.gather === undefined || typeof r.gather.of !== 'string') return null;
  const n = names(r.do.slice(0, 3));
  if (n === null) return null;
  const exile = (name: string): object => ({ op: 'move', what: { ref: 'topCards', player: YOU, count: 1 }, to: { zone: 'exile' }, as: name });
  const run = { ref: 'union', of: n.map(b) };
  const all = { q: 'count', of: run };
  if (!same(steps, [
    { op: 'repeat', times: 1, do: [...n.map(exile), { op: 'chooseObjects', who: YOU, from: run, min: all, max: all, as: r.gather.of }], process: true, until: { cond: 'matches', object: b(n[2]!), filter: { types: ['Land'] } }, gather: { as: r.gather.as, of: r.gather.of } },
    { op: 'createToken', who: YOU, count: { q: 'count', of: { ref: 'each', filter: { is: b(r.gather.as), zone: 'exile', notTypes: ['Land'] } } }, token: c.token },
  ])) return null;
  const token = tokenText(c.token as TokenDef, 1, false, st);
  return { clauses: [plain(`exile the top card of your library. Exile the top card of your library. Exile the top card of your library. If the last card exiled isn't a land card, repeat this process. Create ${token} for each nonland card exiled this way`, { standalone: true })], consumed: 2 };
}

export function foldEdhF26(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return searchThreeTwoOne(list, i) ?? discardDrawReturnByManaValue(list, i) ?? chooseUpToKickedPhaseOut(list, i) ?? lookRevealUpToTwoByConvokers(list, i) ?? eachOpponentReturnsGreatest(list, i)
    ?? eachPlayerSacrificesGreatestUnlessPays(list, i) ?? exileThriceRepeatTokens(list, i, st);
}
