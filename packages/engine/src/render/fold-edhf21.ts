/**
 * edh-f-21 (group F, round edh-f-21): the folds of its templates (parser/templates/zz-cloud/edh-f-21.json), called from render/fold.ts#foldAt. Every fold compares the whole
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

/** The one target opponent of a step list (a `target` player reference whose spec is "target opponent"), or null. */
function targetOpponent(ref: unknown, st: RenderState): { ref: 'target'; id: string } | null {
  const r = ref as { ref?: string; id?: string } | undefined;
  if (r?.ref !== 'target' || typeof r.id !== 'string') return null;
  const spec = st.specs.get(r.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1 || !same(spec.players, { who: 'opponent' })) return null;
  return { ref: 'target', id: r.id };
}
const said = (st: RenderState, id: string): void => { st.used.add(id); st.mentioned.add(`t:${id}`); };

/**
 * `lookExileUpToTwoOpponentTakesOne` (CR 701.20e, 406.1, 701.24a, 110.2, 608.2d; Dubious Challenge, eff.edhf21.lookTop.exileUpToTwoCreatures.opponentMayTakeOne.restYours): you look at
 * the top N cards, exile up to two creature cards of them and shuffle; the target opponent may choose one of the exiled cards and put it onto the battlefield under their control; the
 * exiled cards left enter under your control.
 */
function lookExileUpToTwoOpponentTakesOne(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 6);
  const [l, c, , , m] = steps;
  if (steps.length !== 6 || l?.op !== 'look' || c?.op !== 'chooseObjects' || m?.op !== 'may' || typeof l.as !== 'string' || typeof c.as !== 'string' || l.at.ref !== 'topCards') return null;
  const who = targetOpponent(m.who, st);
  const n = l.at.count;
  const t = m.do[0];
  if (who === null || typeof n !== 'number' || n < 2 || t?.op !== 'chooseObjects' || typeof t.as !== 'string') return null;
  const exiled = { ref: 'each', filter: { is: b(c.as), zone: 'exile' } };
  if (!same(steps, [
    { op: 'look', who: YOU, at: { ref: 'topCards', player: YOU, count: n }, as: l.as },
    { op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { is: b(l.as), zone: 'library', types: ['Creature'] } }, min: 0, max: 2, as: c.as },
    { op: 'move', what: b(c.as), to: { zone: 'exile' } },
    { op: 'shuffle', who: YOU },
    { op: 'may', who, do: [{ op: 'chooseObjects', who, from: exiled, min: 1, max: 1, as: t.as }, { op: 'move', what: b(t.as), to: { zone: 'battlefield', controller: who } }] },
    { op: 'move', what: exiled, to: { zone: 'battlefield', controller: YOU } },
  ])) return null;
  said(st, who.id);
  return { clauses: [plain(`look at the top ${numWord(n)} cards of your library, exile up to two creature cards from among them, then shuffle. Target opponent may choose one of the exiled cards and put it onto the battlefield under their control. Put the rest onto the battlefield under your control`, { standalone: true })], consumed: 6 };
}

/**
 * `numberAndColorExactCount` (CR 608.2d, 107.1, 105.1, 701.20a; Scrying Glass, eff.edhf21.chooseNumberAndColor.opponentReveals.exactCount.draw): you choose a number of at least 1 and a
 * color; the target opponent reveals their hand; if exactly that many cards of that color are in it, you draw.
 */
function numberAndColorExactCount(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 4);
  const [cn, cc, r, f] = steps;
  if (steps.length !== 4 || cn?.op !== 'chooseValue' || cc?.op !== 'chooseValue' || r?.op !== 'reveal' || f?.op !== 'if') return null;
  const who = targetOpponent(r.who, st);
  const d = f.then.length === 1 && f.then[0]!.op === 'draw' ? f.then[0]! : undefined;
  if (who === null || d === undefined || typeof d.count !== 'number') return null;
  if (!same(steps, [
    { op: 'chooseValue', who: YOU, what: 'number', min: 1, as: cn.as, link: 'chosenNumber' },
    { op: 'chooseValue', who: YOU, what: 'color', as: cc.as, link: 'color' },
    { op: 'reveal', who, what: { ref: 'each', filter: { zone: 'hand', owner: who } } },
    { op: 'if', cond: { cond: 'compare', left: { q: 'count', of: { ref: 'each', filter: { chosen: { link: 'color', quality: 'color' }, zone: 'hand', owner: who, isCard: true } } }, op: '==', right: { q: 'chosenNumber', link: 'chosenNumber' } }, then: [{ op: 'draw', who: YOU, count: d.count }] },
  ])) return null;
  said(st, who.id);
  const cards = d.count === 1 ? 'a card' : `${numWord(d.count)} cards`;
  return { clauses: [plain(`choose a number greater than 0 and a color. Target opponent reveals their hand. If that opponent reveals exactly the chosen number of cards of the chosen color, you draw ${cards}`, { standalone: true })], consumed: 4 };
}

/**
 * `revealOpponentExilesNonlandFreeCast` (CR 701.20a, 608.2d, 406.1, 118.9; Allure of the Unknown, eff.edhf21.revealTop.opponentExilesNonland.restHand.opponentMayCastFree): you reveal the
 * top N cards and choose an opponent; that opponent exiles one nonland card of them; the other revealed cards go to your hand; that opponent may cast the exiled card without paying
 * its mana cost.
 */
function revealOpponentExilesNonlandFreeCast(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const steps = list.slice(i, i + 6);
  const [r, v, c] = steps;
  if (steps.length !== 6 || r?.op !== 'reveal' || v?.op !== 'chooseValue' || c?.op !== 'chooseObjects' || typeof r.as !== 'string' || typeof v.as !== 'string' || typeof c.as !== 'string' || r.what.ref !== 'topCards') return null;
  const n = r.what.count;
  if (typeof n !== 'number' || n < 2) return null;
  const who = b(v.as);
  const rest = (f: object): object => ({ ref: 'each', filter: { is: b(r.as!), zone: 'library', ...f } });
  if (!same(steps, [
    { op: 'reveal', who: YOU, what: { ref: 'topCards', player: YOU, count: n }, as: r.as },
    { op: 'chooseValue', who: YOU, what: 'opponent', as: v.as },
    { op: 'chooseObjects', who, from: rest({ notTypes: ['Land'] }), min: 1, max: 1, as: c.as },
    { op: 'move', what: b(c.as), to: { zone: 'exile' } },
    { op: 'move', what: rest({}), to: { zone: 'hand' } },
    { op: 'cast', who, what: b(c.as), free: true, optional: true },
  ])) return null;
  return { clauses: [plain(`reveal the top ${numWord(n)} cards of your library. An opponent exiles a nonland card from among them, then you put the rest into your hand. That opponent may cast the exiled card without paying its mana cost`, { standalone: true })], consumed: 6 };
}

export function foldEdhF21(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return lookExileUpToTwoOpponentTakesOne(list, i, st) ?? numberAndColorExactCount(list, i, st) ?? revealOpponentExilesNonlandFreeCast(list, i, st);
}
