/**
 * edh-f-17 (group F): the folds of its templates (parser/templates/zz-cloud/edh-f-17.json), called from render/fold.ts#foldAtPlain. Each applies only when every part is exactly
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
 * `chooseExiledExileLibraryChosenOnTop` (CR 406.3, 608.2c-d, 401.4; Mirror of Fate, eff.edhf17.chooseExiled.exileLibrary.chosenOnTop): "Choose up to seven face-up exiled cards you
 * own. Exile all the cards from your library, then put the chosen cards on top of your library.": the choice, the library exiled, then the chosen cards put on top in the order their
 * owner chooses.
 */
function chooseExiledExileLibraryChosenOnTop(list: EffectStep[], i: number): Folded | null {
  const you = { ref: 'you' };
  const shape = [
    { op: 'chooseObjects', who: you, from: { ref: 'each', filter: { isCard: true, owner: 'you', zone: 'exile', faceDown: false } }, min: 0, max: 7, as: 'mirrored' },
    { op: 'move', what: { ref: 'each', filter: { zone: 'library', owner: 'you', isCard: true } }, to: { zone: 'exile' } },
    { op: 'move', what: { ref: 'bound', name: 'mirrored' }, to: { zone: 'library', position: 'top', order: 'chosen' } },
  ];
  if (!same(list.slice(i, i + 3), shape)) return null;
  return { clauses: [plain('choose up to seven face-up exiled cards you own', { standalone: true }), plain('exile all the cards from your library, then put the chosen cards on top of your library', { standalone: true })], consumed: 3 };
}

/**
 * `exileTopIfCreatureSelfGetsItsPT` (CR 608.2c, 208.1, 613.4c; Bioplasm, eff.edhf17.exileTop.ifCreature.selfGetsItsPT): "exile the top card of your library. If it's a creature card,
 * ~ gets +X/+Y until end of turn, where X is the exiled creature card's power and Y is its toughness.": the exiled card is bound; if it is a creature card the object gets its power
 * and its toughness as a bonus until end of turn (the values are fixed as the effect is made, CR 608.2h).
 */
function exileTopIfCreatureSelfGetsItsPT(list: EffectStep[], i: number): Folded | null {
  const card = { ref: 'bound', name: 'plasm' };
  const stat = (s: string): unknown => ({ q: 'stat', stat: s, of: card });
  const shape = [
    { op: 'move', what: { ref: 'topCards', player: { ref: 'you' }, count: 1 }, to: { zone: 'exile' }, as: 'plasm' },
    { op: 'if', cond: { cond: 'matches', object: card, filter: { types: ['Creature'], isCard: true } },
      then: [{ op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'continuous', affects: { ref: 'self' }, mods: [{ layer: '7c', power: stat('power'), toughness: stat('toughness') }] }] }] },
  ];
  if (!same(list.slice(i, i + 2), shape)) return null;
  return { clauses: [plain('exile the top card of your library', { standalone: true }), plain("if it's a creature card, ~ gets +x/+y until end of turn, where x is the exiled creature card's power and y is its toughness", { standalone: true })], consumed: 2 };
}

/**
 * `returnThoseNextEndLandsTapped` (CR 603.7, 608.2c, 614.1c; Silver Surfer, Cosmic Voyager, eff.edhf17.returnThose.nextEnd.landsEnterTapped): "Return those cards to the battlefield
 * under their owner's control at the beginning of the next end step. If a land enters this way, it enters tapped.": the delayed trigger returns the bound cards; the ones that are
 * land cards as they are before the move enter tapped (`statusIf`).
 */
function returnThoseNextEndLandsTapped(list: EffectStep[], i: number): Folded | null {
  const s = list[i];
  if (s?.op !== 'delay' || s.do.length !== 1 || s.do[0]!.op !== 'move') return null;
  const what = s.do[0]!.what;
  if (what.ref !== 'bound') return null;
  const shape = { op: 'delay', when: { at: 'step', step: 'end', next: true }, capture: [what.name],
    do: [{ op: 'move', what, to: { zone: 'battlefield', controller: 'owner', tapped: true, statusIf: { types: ['Land'] } } }] };
  if (!same(s, shape)) return null;
  return { clauses: [plain("return those cards to the battlefield under their owner's control at the beginning of the next end step", { standalone: true }), plain('if a land enters this way, it enters tapped', { standalone: true })], consumed: 1 };
}

/**
 * `putHitLoseLifeRestBottomRandom` (CR 608.2c, 202.3, 119.3, 401.4; Jhoira, Weatherlight Corsair, eff.edhf17.putHit.loseLifeItsManaValue.restBottomRandom): after a reveal-until step
 * that binds the found card as `hit` and every revealed card as `revealed` (eff.trek13.they.revealUntil): "You put that card onto the battlefield under your control and lose life equal
 * to that permanent's mana value. That player puts the rest of the revealed cards on the bottom of their library in a random order."
 */
function putHitLoseLifeRestBottomRandom(list: EffectStep[], i: number): Folded | null {
  const shape = [
    { op: 'move', what: { ref: 'bound', name: 'hit' }, to: { zone: 'battlefield', controller: { ref: 'you' } }, as: 'jhoiraPut' },
    { op: 'loseLife', who: { ref: 'you' }, amount: { q: 'stat', stat: 'manaValue', of: { ref: 'bound', name: 'jhoiraPut' } } },
    { op: 'move', what: { ref: 'each', filter: { is: { ref: 'bound', name: 'revealed' }, zone: 'library' } }, to: { zone: 'library', position: 'bottom', order: 'random' } },
  ];
  if (!same(list.slice(i, i + 3), shape) || list[i - 1]?.op !== 'revealUntil') return null;
  return { clauses: [plain("you put that card onto the battlefield under your control and lose life equal to that permanent's mana value", { standalone: true }), plain('that player puts the rest of the revealed cards on the bottom of their library in a random order', { standalone: true })], consumed: 3 };
}

/**
 * `upToOneOnTopRestBottomRandom` (CR 401.4, 608.2c-d; Nael, Avizoa Aeronaut, eff.edhf17.dig.upToOneTop.rest.bottomRandom): "Put up to one of them on top of your library and the rest
 * on the bottom in a random order.": you may keep one of the cards you look at on top; every other one goes to the bottom of your library in a random order.
 */
function upToOneOnTopRestBottomRandom(list: EffectStep[], i: number): Folded | null {
  const a = list[i];
  if (a?.op !== 'chooseObjects' || a.from.ref !== 'each') return null;
  const seen = (a.from.filter as { is?: unknown }).is;
  const shape = [
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { is: seen, zone: 'library' } }, min: 0, max: 1, as: 'naelTop' },
    { op: 'move', what: { ref: 'each', filter: { is: seen, not: { is: { ref: 'bound', name: 'naelTop' } }, zone: 'library' } }, to: { zone: 'library', position: 'bottom', order: 'random' } },
  ];
  if (seen === undefined || !same(list.slice(i, i + 2), shape)) return null;
  return { clauses: [plain('put up to one of them on top of your library and the rest on the bottom in a random order', { standalone: true })], consumed: 2 };
}

/** The number of basic land types among lands you control (domain), as parser/holes/qty.ts builds it (CR 305.6). */
const DOMAIN = { q: 'math', op: '+', args: ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].map((t) => ({ q: 'math', op: 'min', args: [1, { q: 'count', of: { ref: 'each', filter: { types: ['Land'], controller: 'you', subtypes: [t] } } }] })) };

/**
 * `thenIfFiveBasicLandTypes` (CR 305.6, 608.2c; Nael, Avizoa Aeronaut, eff.edhf17.thenIf.fiveBasicLandTypes): "Then if there are five basic land types among lands you control,
 * draw a card.": the instructions happen when the domain count is five as this step is reached. The comparison is `==` (five is the most there can be), so the older reading of
 * "five or more basic land types" (`>=`, parser/holes/cond.ts) keeps its own JSON and wording (review finding).
 */
function thenIfFiveBasicLandTypes(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || s.else !== undefined || !same(s.cond, { cond: 'compare', left: DOMAIN, op: '==', right: 5 })) return null;
  if (!same(s, { op: 'if', cond: s.cond, then: s.then })) return null;
  return { clauses: [plain(`then if there are five basic land types among lands you control, ${K.steps(s.then, st, { nested: true })}`, { standalone: true })], consumed: 1 };
}

const FOLDS: readonly ((list: EffectStep[], i: number, st: RenderState) => Folded | null)[] = [
  (list, i) => upToOneOnTopRestBottomRandom(list, i),
  thenIfFiveBasicLandTypes,
  (list, i) => putHitLoseLifeRestBottomRandom(list, i),
  (list, i) => returnThoseNextEndLandsTapped(list, i),
  (list, i) => exileTopIfCreatureSelfGetsItsPT(list, i),
  (list, i) => chooseExiledExileLibraryChosenOnTop(list, i),
];

export function foldEdhF17(list: EffectStep[], i: number, st: RenderState): Folded | null {
  void plain; void K; void same;
  for (const f of FOLDS) { const r = f(list, i, st); if (r !== null) return r; }
  return null;
}
