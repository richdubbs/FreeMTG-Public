/**
 * edh-f-22 (group F): the folds of its templates (parser/templates/zz-cloud/edh-f-22.json), called from render/fold.ts#foldAtPlain. Each applies only when every part is exactly
 * what the idiom says. A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep, ObjRef, PlayerRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
export type { ObjRef, PlayerRef };

/**
 * `payAnyLifeTheyRevealYouExileOne` (CR 118.4, 701.20a, 608.2c-d, 406.1; Vizkopa Confessor, eff.edhf22.payAnyLife.theyRevealThatMany.youExileOne): "pay any amount of life. Target
 * opponent reveals that many cards from their hand. You choose one of them and exile it.": you pay life (any amount you can, zero included); the player chooses that many cards of
 * their hand (all of it when it holds fewer) and reveals them; you choose one of the revealed cards and it is exiled.
 */
function payAnyLifeTheyRevealYouExileOne(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const b = list[i + 1];
  if (list[i]?.op !== 'pay' || b?.op !== 'chooseObjects') return null;
  const p = b.who;
  const you = { ref: 'you' };
  const n = { q: 'resultCount', step: 'confessed' };
  const shape = [
    { op: 'pay', who: you, cost: { other: [{ kind: 'payLife', amount: 1 }] }, anyAmount: true, as: 'confessed' },
    { op: 'chooseObjects', who: p, from: { ref: 'each', filter: { zone: 'hand', owner: p } }, min: n, max: n, as: 'confessShown' },
    { op: 'reveal', who: p, what: { ref: 'bound', name: 'confessShown' } },
    { op: 'chooseObjects', who: you, from: { ref: 'each', filter: { is: { ref: 'bound', name: 'confessShown' }, zone: 'hand' } }, min: 1, max: 1, as: 'confessPick' },
    { op: 'move', what: { ref: 'bound', name: 'confessPick' }, to: { zone: 'exile' } },
  ];
  if (!same(list.slice(i, i + 5), shape)) return null;
  const who = K.player(p as PlayerRef, st, 'subject').text;
  return { clauses: [plain('pay any amount of life', { standalone: true }), plain(`${who} reveals that many cards from their hand`, { standalone: true }), plain('you choose one of them and exile it', { standalone: true })], consumed: 5 };
}

/**
 * `mayRevealTopIfSharesTypeCounter` (CR 701.20a, 205.1, 701.6a, 601.2, 608.2c; Swindler's Scheme, eff.edhf22.mayRevealTop.ifSharesType.counter.theyMayCastIt): "you may reveal the top
 * card of your library. If it shares a card type with that spell, counter that spell and that opponent may cast the revealed card without paying its mana cost.": in a trigger on an
 * opponent's cast; the revealed card is bound, compared with the spell of the event, and the spell's controller may then cast it.
 */
function mayRevealTopIfSharesTypeCounter(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const you = { ref: 'you' };
  const seen = { ref: 'bound', name: 'swindled' };
  const spell = { ref: 'event', role: 'spell' };
  const shape = [
    { op: 'may', who: you, do: [{ op: 'reveal', who: you, what: { ref: 'topCards', player: you, count: 1 }, as: 'swindled' }] },
    { op: 'if', cond: { cond: 'matches', object: seen, filter: { sharesWith: { with: spell, quality: 'cardType' } } },
      then: [{ op: 'counter', what: spell }, { op: 'cast', who: { ref: 'event', role: 'player' }, what: seen, free: true, optional: true }] },
  ];
  if (!same(list.slice(i, i + 2), shape)) return null;
  const t = st.trigger ?? [];
  if (t.length !== 1 || t[0]!.ev !== 'cast' || (t[0] as { player?: unknown }).player !== 'opponent') return null;
  return { clauses: [plain('you may reveal the top card of your library', { standalone: true }), plain('if it shares a card type with that spell, counter that spell and that opponent may cast the revealed card without paying its mana cost', { standalone: true })], consumed: 2 };
}

/**
 * `opponentChoosesExiledBottomOtherReturns` (CR 608.2c-d, 118.3, 401.4; Coin of Fate, eff.edhf22.opponentChoosesExiled.bottom.otherReturnsTapped): "An opponent chooses one of the
 * exiled cards. You put that card on the bottom of your library and return the other to the battlefield tapped.": the cards exiled to pay the cost (`costExiled`); an opponent picks
 * one, it goes to the bottom of your library, and every other one of them still in exile enters the battlefield tapped under your control.
 */
function opponentChoosesExiledBottomOtherReturns(list: EffectStep[], i: number): Folded | null {
  const paid = { ref: 'costExiled' };
  const pick = { ref: 'bound', name: 'fated' };
  const shape = [
    { op: 'chooseObjects', who: { ref: 'anOpponent' }, from: { ref: 'each', filter: { is: paid, zone: 'exile' } }, min: 1, max: 1, as: 'fated' },
    { op: 'move', what: pick, to: { zone: 'library', position: 'bottom' } },
    { op: 'move', what: { ref: 'each', filter: { is: paid, not: { is: pick }, zone: 'exile' } }, to: { zone: 'battlefield', controller: { ref: 'you' }, tapped: true } },
  ];
  if (!same(list.slice(i, i + 3), shape)) return null;
  return { clauses: [plain('an opponent chooses one of the exiled cards', { standalone: true }), plain('you put that card on the bottom of your library and return the other to the battlefield tapped', { standalone: true })], consumed: 3 };
}

/**
 * `revealHandEachBlueInstantDiscardUnlessPay` (CR 701.20a, 118.12, 701.9a, 608.2c; Sirocco, eff.edhf22.revealsHand.eachBlueInstant.discardUnlessPay4Life): "Target player reveals their
 * hand. For each blue instant card revealed this way, that player discards that card unless they pay 4 life.": one payment decision for each such card, in turn; the card is
 * discarded when its 4 life is not paid.
 */
function revealHandEachBlueInstantDiscardUnlessPay(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'reveal') return null;
  const p = a.who;
  const shape = [
    { op: 'reveal', who: p, what: { ref: 'each', filter: { zone: 'hand', owner: p } }, as: 'siroccoSeen' },
    { op: 'forEach', over: { ref: 'each', filter: { is: { ref: 'bound', name: 'siroccoSeen' }, types: ['Instant'], colors: ['U'], zone: 'hand' } }, as: 'gust',
      do: [{ op: 'pay', who: p, cost: { other: [{ kind: 'payLife', amount: 4 }] }, else: [{ op: 'discard', who: p, count: 1, filter: { is: { ref: 'bound', name: 'gust' } } }] }] },
  ];
  if (!same(list.slice(i, i + 2), shape)) return null;
  return { clauses: [plain(`${K.player(p as PlayerRef, st, 'subject').text} reveals their hand`, { standalone: true }), plain('for each blue instant card revealed this way, that player discards that card unless they pay 4 life', { standalone: true })], consumed: 2 };
}

const FOLDS: readonly ((list: EffectStep[], i: number, st: RenderState) => Folded | null)[] = [
  revealHandEachBlueInstantDiscardUnlessPay,
  (list, i) => opponentChoosesExiledBottomOtherReturns(list, i),
  mayRevealTopIfSharesTypeCounter,
  payAnyLifeTheyRevealYouExileOne,
];

export function foldEdhF22(list: EffectStep[], i: number, st: RenderState): Folded | null {
  void plain; void K; void same;
  for (const f of FOLDS) { const r = f(list, i, st); if (r !== null) return r; }
  return null;
}
