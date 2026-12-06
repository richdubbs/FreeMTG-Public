/**
 * edh-f-27 (group F): the folds of its templates (parser/templates/zz-cloud/edh-f-27.json), called from render/fold.ts#foldAtPlain. Each applies only when every part is exactly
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
 * `ownerShufflesInExilesTop` (CR 608.2c, 701.24a, 406.1, 601.2, 118.9; Audacious Swap, eff.edhf27.ownerShufflesIn.exilesTop.landOrMayCast): "The owner of target nonenchantment
 * permanent shuffles it into their library, then exiles the top card of their library. If it's a land card, they put it onto the battlefield. Otherwise, they may cast it without
 * paying its mana cost.": every player reference is the owner of the object as it last existed.
 */
function ownerShufflesInExilesTop(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'move') return null;
  const o = a.what;
  const owner = { ref: 'ownerOf', object: o };
  const card = { ref: 'bound', name: 'swapped' };
  const shape = [
    { op: 'move', what: o, to: { zone: 'library', owner } },
    { op: 'shuffle', who: owner },
    { op: 'move', what: { ref: 'topCards', player: owner, count: 1 }, to: { zone: 'exile' }, as: 'swapped' },
    { op: 'if', cond: { cond: 'matches', object: card, filter: { types: ['Land'], isCard: true } },
      then: [{ op: 'move', what: card, to: { zone: 'battlefield', controller: owner } }],
      else: [{ op: 'cast', who: owner, what: card, free: true, optional: true }] },
  ];
  if (!same(list.slice(i, i + 4), shape)) return null;
  return { clauses: [
    plain(`the owner of ${K.obj(o, st, 'object').text} shuffles it into their library, then exiles the top card of their library`, { standalone: true }),
    plain("if it's a land card, they put it onto the battlefield", { standalone: true }),
    plain('otherwise, they may cast it without paying its mana cost', { standalone: true }),
  ], consumed: 4 };
}

/**
 * `handOnTopSearchThatMany` (CR 401.4, 701.23a, 701.23d, 608.2c; Jester's Mask, eff.edhf27.handOnTop.searchThatMany.theyPutIntoHand): "Target opponent puts the cards from their hand
 * on top of their library. Search that player's library for that many cards. That player puts those cards into their hand, then shuffles.": the player's whole hand goes on top of
 * their library in the order they choose; you search that library for exactly that many cards (any cards: they must be found, CR 701.23d); those become the player's hand; shuffle.
 */
function handOnTopSearchThatMany(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'move' || a.what.ref !== 'each') return null;
  const p = (a.what.filter as { owner?: unknown }).owner;
  const n = { q: 'resultCount', step: 'masked' };
  const shape = [
    { op: 'move', what: { ref: 'each', filter: { zone: 'hand', owner: p } }, to: { zone: 'library', position: 'top', order: 'chosen', arrangedBy: p }, as: 'masked' },
    { op: 'search', who: { ref: 'you' }, zone: 'library', owner: p, filter: {}, min: n, max: n, as: 'jest' },
    { op: 'move', what: { ref: 'bound', name: 'jest' }, to: { zone: 'hand' } },
    { op: 'shuffle', who: p },
  ];
  if (p === undefined || !same(list.slice(i, i + 4), shape)) return null;
  return { clauses: [
    plain(`${K.player(p as PlayerRef, st, 'subject').text} puts the cards from their hand on top of their library`, { standalone: true }),
    plain("search that player's library for that many cards", { standalone: true }),
    plain('that player puts those cards into their hand, then shuffles', { standalone: true }),
  ], consumed: 4 };
}

/**
 * `exileItExileTopPlayOneOfThose` (CR 608.2c, 406.1, 611.2a, 601.2, 305.1; Flameskull, eff.edhf27.exileIt.ifYouDo.exileTop.playOneOfThose): "exile it. If you do, exile the top card
 * of your library. Until the end of your next turn, you may play one of those cards.": in a dies trigger; the dead card is exiled from the graveyard; if it was, the top card of
 * your library is exiled too and one permission covers both cards, for one play only (`single`).
 */
function exileItExileTopPlayOneOfThose(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const you = { ref: 'you' };
  const shape = [
    { op: 'move', what: { ref: 'event', role: 'subject' }, to: { zone: 'exile' }, as: 'skull' },
    { op: 'if', cond: { cond: 'did', step: 'skull' }, then: [
      { op: 'move', what: { ref: 'topCards', player: you, count: 1 }, to: { zone: 'exile' }, as: 'skullTop' },
      { op: 'effect', duration: { d: 'endOfNextTurn', whose: you }, effects: [{ s: 'permit', who: you, action: 'play', of: { is: { ref: 'each', filter: { anyOf: [{ is: { ref: 'bound', name: 'skull' } }, { is: { ref: 'bound', name: 'skullTop' } }], zone: 'exile' } } }, single: true }] },
    ] },
  ];
  if (!same(list.slice(i, i + 2), shape)) return null;
  const t = st.trigger ?? [];
  if (t.length !== 1 || t[0]!.ev !== 'zoneChange' || (t[0] as { from?: string; to?: string }).from !== 'battlefield' || (t[0] as { to?: string }).to !== 'graveyard') return null;
  return { clauses: [plain('exile it', { standalone: true }), plain('if you do, exile the top card of your library', { standalone: true }), plain('until the end of your next turn, you may play one of those cards', { standalone: true })], consumed: 2 };
}

/**
 * `uncastSpellsToHandRestBottomRandom` (CR 608.2c, 406.1, 401.4; Muse Vortex, eff.edhf27.exiledUncastInstantsSorceries.toHand.restBottomRandom): after a cast step among the cards an
 * earlier step exiled (bound `them`): "Then put the exiled instant and sorcery cards that weren't cast this way into your hand and the rest on the bottom of your library in a random
 * order.": the instant and sorcery cards of them still in exile (a cast card has left exile) go to your hand, then every other one still in exile to the bottom at random.
 */
function uncastSpellsToHandRestBottomRandom(list: EffectStep[], i: number): Folded | null {
  const them = { ref: 'bound', name: 'them' };
  const shape = [
    { op: 'move', what: { ref: 'each', filter: { is: them, types: ['Instant', 'Sorcery'], zone: 'exile' } }, to: { zone: 'hand' } },
    { op: 'move', what: { ref: 'each', filter: { is: them, zone: 'exile' } }, to: { zone: 'library', position: 'bottom', order: 'random' } },
  ];
  if (list[i - 1]?.op !== 'cast' || !same(list.slice(i, i + 2), shape)) return null;
  return { clauses: [plain("then put the exiled instant and sorcery cards that weren't cast this way into your hand and the rest on the bottom of your library in a random order", { standalone: true })], consumed: 2 };
}

/**
 * `searchAuraCouldEnchantSelf` (CR 701.23a, 303.4f, 608.2c, 701.20a; Auratouched Mage, eff.edhf27.searchAuraCouldEnchantSelf.attachedIfStillHere.elseHand): "search your library for
 * an Aura card that could enchant it. If ~ is still on the battlefield, put that Aura card onto the battlefield attached to it. Otherwise, reveal the Aura card and put it into your
 * hand. Then shuffle."
 */
function searchAuraCouldEnchantSelf(list: EffectStep[], i: number): Folded | null {
  const you = { ref: 'you' };
  const self = { ref: 'self' };
  const found = { ref: 'bound', name: 'touched' };
  const shape = [
    { op: 'search', who: you, zone: 'library', filter: { subtypes: ['Aura'], couldEnchant: self }, max: 1, as: 'touched' },
    { op: 'if', cond: { cond: 'exists', of: self },
      then: [{ op: 'move', what: found, to: { zone: 'battlefield', controller: you, attachedTo: self } }],
      else: [{ op: 'reveal', who: you, what: found }, { op: 'move', what: found, to: { zone: 'hand' } }] },
    { op: 'shuffle', who: you },
  ];
  if (!same(list.slice(i, i + 3), shape)) return null;
  return { clauses: [
    plain('search your library for an aura card that could enchant it', { standalone: true }),
    plain('if ~ is still on the battlefield, put that aura card onto the battlefield attached to it', { standalone: true }),
    plain('otherwise, reveal the aura card and put it into your hand', { standalone: true }),
    plain('then shuffle', { standalone: true }),
  ], consumed: 3 };
}

const FOLDS: readonly ((list: EffectStep[], i: number, st: RenderState) => Folded | null)[] = [
  (list, i) => searchAuraCouldEnchantSelf(list, i),
  (list, i) => uncastSpellsToHandRestBottomRandom(list, i),
  exileItExileTopPlayOneOfThose,
  handOnTopSearchThatMany,
  ownerShufflesInExilesTop,
];

export function foldEdhF27(list: EffectStep[], i: number, st: RenderState): Folded | null {
  void plain; void K; void same;
  for (const f of FOLDS) { const r = f(list, i, st); if (r !== null) return r; }
  return null;
}
