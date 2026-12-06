/**
 * edh-f-31 (group F, round edh-f-31): the folds of its templates (parser/templates/zz-cloud/edh-f-31.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const b = (name: string): object => ({ ref: 'bound', name });
const YOU = { ref: 'you' };
const names = (steps: readonly (EffectStep | undefined)[]): string[] | null => {
  const out = steps.map((s) => (s as { as?: unknown } | undefined)?.as);
  return out.every((n): n is string => typeof n === 'string') ? out : null;
};
const PERMANENT = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Land', 'Planeswalker'];
const BASIC_LAND_TYPES = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];
const said = (st: RenderState, id: string): void => { st.used.add(id); st.mentioned.add(`t:${id}`); };

/**
 * `shufflePermanentsRevealThatMany` (CR 701.24a, 701.20a, 608.2c, 303.4f; Glimpse of Tomorrow, eff.edhf31.shufflePermanents.revealThatMany.permanentsThenAuras.restBottom): the
 * permanents you own go into your library, which is shuffled; that many cards are revealed from its top; the non-Aura permanent cards among them enter the battlefield, then the
 * Aura cards, and the other revealed cards go to the bottom in a random order.
 */
function shufflePermanentsRevealThatMany(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 6);
  const n = names([steps[0], steps[2]]);
  if (steps.length !== 6 || n === null) return null;
  const revealed = (f: object): object => ({ ref: 'each', filter: { is: b(n[1]!), zone: 'library', ...f } });
  if (!same(steps, [
    { op: 'move', what: { ref: 'each', filter: { owner: 'you' } }, to: { zone: 'library', owner: YOU }, as: n[0] },
    { op: 'shuffle', who: YOU },
    { op: 'reveal', who: YOU, what: { ref: 'topCards', player: YOU, count: { q: 'resultCount', step: n[0] } }, as: n[1] },
    { op: 'move', what: revealed({ notSubtypes: ['Aura'], types: PERMANENT }), to: { zone: 'battlefield', controller: YOU } },
    { op: 'move', what: revealed({ subtypes: ['Aura'] }), to: { zone: 'battlefield', controller: YOU } },
    { op: 'move', what: revealed({}), to: { zone: 'library', position: 'bottom', order: 'random' } },
  ])) return null;
  return { clauses: [plain('shuffle all permanents you own into your library, then reveal that many cards from the top of your library. Put all non-Aura permanent cards revealed this way onto the battlefield, then do the same for Aura cards, then put the rest on the bottom of your library in a random order', { standalone: true })], consumed: 6 };
}

/**
 * `searchBasicTypeLandsLookDomain` (CR 701.23a, 305.6, 701.20e; Slimefoot's Survey, eff.edhf31.searchBasicLandTypeLands.tapped.lookDomain.upToOneTop.restBottom): you search for up
 * to two land cards that have a basic land type and put them onto the battlefield tapped, shuffle, look at as many cards as there are basic land types among your lands, keep up
 * to one on top and put the others on the bottom in a random order.
 */
function searchBasicTypeLandsLookDomain(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 7);
  const n = names([steps[0], steps[3], steps[4]]);
  if (steps.length !== 7 || n === null) return null;
  const domain = { q: 'math', op: '+', args: BASIC_LAND_TYPES.map((t) => ({ q: 'math', op: 'min', args: [1, { q: 'count', of: { ref: 'each', filter: { types: ['Land'], controller: 'you', subtypes: [t] } } }] })) };
  if (!same(steps, [
    { op: 'search', who: YOU, zone: 'library', filter: { types: ['Land'], subtypes: BASIC_LAND_TYPES }, min: 0, max: 2, as: n[0] },
    { op: 'move', what: b(n[0]!), to: { zone: 'battlefield', controller: YOU, tapped: true } },
    { op: 'shuffle', who: YOU },
    { op: 'look', who: YOU, at: { ref: 'topCards', player: YOU, count: domain }, as: n[1] },
    { op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { is: b(n[1]!), zone: 'library' } }, min: 0, max: 1, as: n[2] },
    { op: 'move', what: b(n[2]!), to: { zone: 'library', position: 'top', order: 'chosen' } },
    { op: 'move', what: { ref: 'each', filter: { is: b(n[1]!), not: { is: b(n[2]!) }, zone: 'library' } }, to: { zone: 'library', position: 'bottom', order: 'random' } },
  ])) return null;
  return { clauses: [plain('search your library for up to two land cards that each have a basic land type, put them onto the battlefield tapped, then shuffle. Look at the top X cards of your library, where X is the number of basic land types among lands you control. Put up to one of them on top of your library and the rest on the bottom of your library in a random order', { standalone: true })], consumed: 7 };
}

/**
 * `mayLookPutKin` (CR 701.20e, 608.2d, 205.3m; Call to the Kindred, eff.edhf31.mayLookTop.mayPutCreatureSharingTypeWithEnchanted.restBottom): you may look at the top N cards; if you
 * do, you may put one creature card of them that shares a creature type with the enchanted creature onto the battlefield, and the others go to the bottom in an order you choose.
 */
function mayLookPutKin(list: EffectStep[], i: number): Folded | null {
  const m = list[i];
  if (m?.op !== 'may' || m.do.length !== 4) return null;
  const l = m.do[0];
  const n = names([m.do[0], m.do[1]]);
  if (n === null || l?.op !== 'look' || l.at.ref !== 'topCards') return null;
  const count = l.at.count;
  if (typeof count !== 'number' || count < 2) return null;
  if (!same(m, { op: 'may', who: YOU, do: [
    { op: 'look', who: YOU, at: { ref: 'topCards', player: YOU, count }, as: n[0] },
    { op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { is: b(n[0]!), zone: 'library', types: ['Creature'], sharesWith: { with: { ref: 'attachedTo' }, quality: 'creatureType' } } }, min: 0, max: 1, as: n[1] },
    { op: 'move', what: b(n[1]!), to: { zone: 'battlefield', controller: YOU } },
    { op: 'move', what: { ref: 'each', filter: { is: b(n[0]!), not: { is: b(n[1]!) }, zone: 'library' } }, to: { zone: 'library', position: 'bottom', order: 'chosen' } },
  ] })) return null;
  return { clauses: [plain(`you may look at the top ${numWord(count)} cards of your library. If you do, you may put a creature card that shares a creature type with enchanted creature from among them onto the battlefield, then you put the rest of those cards on the bottom of your library in any order`, { standalone: true })], consumed: 1 };
}

/**
 * `exchangeGreatestManaValue` (CR 701.12a, 701.12b, 202.3, 608.2d; Juxtapose, eff.edhf31.youAndTargetPlayer.exchangeGreatestManaValue.creaturesThenArtifacts): you and the target
 * player each choose one creature you control whose mana value is the greatest among your creatures and exchange control of them; then the same for artifacts.
 */
function exchangeGreatestManaValue(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 6);
  const n = names([steps[0], steps[1], steps[3], steps[4]]);
  const c = steps[1];
  if (steps.length !== 6 || n === null || c?.op !== 'chooseObjects') return null;
  const who = c.who as { ref?: string; id?: string };
  if (who.ref !== 'target' || typeof who.id !== 'string') return null;
  const spec = st.specs.get(who.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1 || !same(spec.players, { who: 'any' })) return null;
  const them = { ref: 'target', id: who.id };
  const greatest = (by: object, controller: unknown, types: string[], name: string): object =>
    ({ op: 'chooseObjects', who: by, from: { ref: 'each', filter: { types, controller, manaValue: { op: '==', value: { q: 'stat', stat: 'manaValue', of: { ref: 'each', filter: { types, controller } }, agg: 'max' } } } }, min: 1, max: 1, as: name });
  if (!same(steps, [
    greatest(YOU, 'you', ['Creature'], n[0]!), greatest(them, them, ['Creature'], n[1]!), { op: 'exchange', a: b(n[0]!), b: b(n[1]!), what: 'control' },
    greatest(YOU, 'you', ['Artifact'], n[2]!), greatest(them, them, ['Artifact'], n[3]!), { op: 'exchange', a: b(n[2]!), b: b(n[3]!), what: 'control' },
  ])) return null;
  said(st, who.id);
  return { clauses: [plain('you and target player exchange control of the creature you each control with the greatest mana value. Then exchange control of artifacts the same way. If two or more permanents a player controls are tied for greatest, their controller chooses one of them', { standalone: true })], consumed: 6 };
}

/**
 * `revealUntilCreatureTwiceItsSize` (CR 701.20a, 613.4b, 608.2h; Amplifire, eff.edhf31.revealUntilCreature.baseTwiceItsPowerToughness.untilYourNextTurn.revealedBottom): you reveal
 * cards until a creature card; until your next turn the source's base power and toughness are twice that card's; the revealed cards go to the bottom in a random order.
 */
function revealUntilCreatureTwiceItsSize(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 3);
  const r = steps[0];
  if (steps.length !== 3 || r?.op !== 'revealUntil' || typeof r.as !== 'string' || typeof r.revealed !== 'string') return null;
  const twice = (stat: string): object => ({ q: 'math', op: '*', args: [2, { q: 'stat', stat, of: b(r.as!) }] });
  if (!same(steps, [
    { op: 'revealUntil', who: YOU, filter: { types: ['Creature'] }, as: r.as, revealed: r.revealed },
    { op: 'if', cond: { cond: 'compare', left: { q: 'count', of: b(r.as) }, op: '>=', right: 1 }, then: [{ op: 'effect', duration: { d: 'untilNextTurn', whose: YOU }, effects: [{ s: 'continuous', affects: { ref: 'self' }, mods: [{ layer: '7b', power: twice('power'), toughness: twice('toughness') }] }] }] },
    { op: 'move', what: { ref: 'each', filter: { is: b(r.revealed), zone: 'library' } }, to: { zone: 'library', position: 'bottom', order: 'random' } },
  ])) return null;
  return { clauses: [plain("reveal cards from the top of your library until you reveal a creature card. Until your next turn, ~'s base power becomes twice that card's power and its base toughness becomes twice that card's toughness. Put the revealed cards on the bottom of your library in a random order", { standalone: true })], consumed: 3 };
}

export function foldEdhF31(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return shufflePermanentsRevealThatMany(list, i) ?? searchBasicTypeLandsLookDomain(list, i) ?? mayLookPutKin(list, i) ?? exchangeGreatestManaValue(list, i, st) ?? revealUntilCreatureTwiceItsSize(list, i);
}
