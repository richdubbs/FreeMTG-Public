/**
 * edh-f-11 (group F, round edh-f-11): the folds of its templates (parser/templates/zz-cloud/edh-f-11.json), called from render/fold.ts#foldAt.
 *
 * `exilesHandFaceDownReturnsNextEndStep` (CR 406.3, 603.7a, 513.1, 400.3; Suppress, eff.edhf11.player.exilesHandFaceDown.returnsNextEndStep): "Target player exiles all cards from
 * their hand face down. At the beginning of the end step of that player's next turn, that player returns those cards to their hand.": every card of one player's hand is exiled face
 * down; a delayed trigger at the end step of that player's next turn (a later turn) returns exactly those cards to their owner's hand. Only that shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { tokenText } from './steps-zones';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function exilesHandFaceDownReturnsNextEndStep(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  const d = list[i + 1];
  if (m?.op !== 'move' || d?.op !== 'delay' || typeof m.as !== 'string' || m.what.ref !== 'each' || !('filter' in m.what)) return null;
  const who = (m.what.filter as { owner?: unknown }).owner;
  if (typeof who !== 'object' || who === null) return null;
  // review: ONE player only (a target, a player named before): for "each opponent" one delayed trigger could not wait for each player's own next turn, so that wording is refused
  if ((who as { ref?: string }).ref === 'each') return null;
  if (!same(m, { op: 'move', what: { ref: 'each', filter: { zone: 'hand', owner: who, isCard: true } }, to: { zone: 'exile', faceDown: true }, as: m.as })) return null;
  const { capture: _capture, ...rest } = d as unknown as Record<string, unknown>;
  if (!same(rest, { op: 'delay', when: { at: 'step', step: 'end', whose: who, turn: 'later' }, do: [{ op: 'move', what: { ref: 'bound', name: m.as }, to: { zone: 'hand' } }] })) return null;
  const subj = K.player(who as never, st, 'subject');
  if (subj.person === 'pl' || subj.person === 'you') return null;
  return { clauses: [plain(`${subj.text} exiles all cards from their hand face down. At the beginning of the end step of that player's next turn, that player returns those cards to their hand`, { standalone: true })], consumed: 2 };
}

/**
 * `anyNumberOfTargetPlayersMayEachSearch` (CR 115.1, 701.23a, 608.2d, 110.2; Turtle Tracks, eff.edhf11.anyNumberTargetPlayers.mayEachSearch.bfTheirControl): "Any number of target players
 * may each search their library for a basic land card, put it onto the battlefield under their control, then shuffle.": for each of the target players, that player may search their
 * own library for one card of the description, put it onto the battlefield under their own control and shuffle. Only that shape.
 */
function anyNumberOfTargetPlayersMayEachSearch(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const f = list[i];
  if (f?.op !== 'forEach' || f.over.ref !== 'target' || typeof f.as !== 'string') return null;
  const spec = st.specs.get(f.over.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 0 || spec.max !== 'any' || !same(spec.players, { who: 'any' })) return null;
  const it = { ref: 'iterating' };
  const may = f.do.length === 1 ? f.do[0]! : undefined;
  if (may?.op !== 'may' || !same(may.who, it) || may.do.length !== 3) return null;
  const [s, m, sh] = may.do;
  if (s?.op !== 'search' || typeof s.as !== 'string' || s.filter === undefined) return null;
  if (!same(f, { op: 'forEach', over: f.over, as: f.as, do: [{ op: 'may', who: it, do: [{ op: 'search', who: it, zone: 'library', filter: s.filter, max: 1, as: s.as }, { op: 'move', what: { ref: 'bound', name: s.as }, to: { zone: 'battlefield', controller: it } }, { op: 'shuffle', who: it }] }] })) return null;
  if (m === undefined || sh === undefined) return null;
  st.used.add(f.over.id);
  st.mentioned.add(`t:${f.over.id}`);
  const what = K.np({ ...s.filter, zone: 'library' }, st, { det: 'a', noZone: true });
  return { clauses: [plain(`any number of target players may each search their library for ${what}, put it onto the battlefield under their control, then shuffle`, { standalone: true })], consumed: 1 };
}

/**
 * `eachPlayerRevealsTopLandsTappedExilesRest` (CR 701.20a, 101.4, 110.2, 406.1; Clear the Land, eff.edhf11.eachPlayer.revealsTop.landsTapped.exilesRest): "Each player reveals the top five
 * cards of their library, puts all land cards revealed this way onto the battlefield tapped, and exiles the rest.": each player in turn reveals the top N cards of their own library,
 * puts the land cards among them onto the battlefield tapped under their own control and exiles the other revealed cards. Only that shape.
 */
function eachPlayerRevealsTopLandsTappedExilesRest(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const f = list[i];
  if (f?.op !== 'forEach' || typeof f.as !== 'string' || f.do.length !== 3) return null;
  const it = { ref: 'iterating' };
  const r = f.do[0]!;
  if (r.op !== 'reveal' || typeof r.as !== 'string' || r.what.ref !== 'topCards') return null;
  const n = r.what.count;
  const group = { ref: 'bound', name: r.as };
  if (!same(f, { op: 'forEach', over: { ref: 'each', who: 'player' }, as: f.as, do: [
    { op: 'reveal', who: it, what: { ref: 'topCards', player: it, count: n }, as: r.as },
    { op: 'move', what: { ref: 'each', filter: { is: group, types: ['Land'], zone: 'library' } }, to: { zone: 'battlefield', controller: it, tapped: true } },
    { op: 'move', what: { ref: 'each', filter: { is: group, zone: 'library' } }, to: { zone: 'exile' } },
  ] })) return null;
  if (typeof n !== 'number' || n < 2) return null;
  return { clauses: [plain(`each player reveals the top ${numWord(n)} cards of their library, puts all land cards revealed this way onto the battlefield tapped, and exiles the rest`, { standalone: true })], consumed: 1 };
}

/**
 * `eachPlayerMayRevealThenTokens` (CR 701.20a, 101.4, 111.1, 608.2c; Kamahl's Summons, eff.edhf11.eachPlayer.mayRevealAnyNumber.thenTokenForEach): "Each player may reveal any number of
 * creature cards from their hand. Then each player creates a 2/2 green Bear creature token for each card they revealed this way.": each player in turn chooses any number of creature
 * cards of their own hand and reveals them; then each player creates one token for each card they themselves revealed. Only that shape.
 */
function eachPlayerMayRevealThenTokens(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const f = list[i];
  const c = list[i + 1];
  if (f?.op !== 'forEach' || c?.op !== 'createToken' || typeof f.as !== 'string' || typeof f.gather !== 'string') return null;
  const it = { ref: 'iterating' };
  const shown = { ref: 'bound', name: f.gather };
  const all = { ref: 'each', who: 'player' };
  if (!same(f, { op: 'forEach', over: all, as: f.as, gather: f.gather, do: [
    { op: 'chooseObjects', who: it, from: { ref: 'each', filter: { zone: 'hand', owner: it, types: ['Creature'], isCard: true } }, min: 0, max: 'any', as: f.gather },
    { op: 'reveal', who: it, what: shown },
  ] })) return null;
  if (!same(c, { op: 'createToken', who: all, count: { q: 'count', of: { ref: 'each', filter: { is: shown, owner: it, zone: 'hand' } } }, token: c.token })) return null;
  return { clauses: [plain(`each player may reveal any number of creature cards from their hand. Then each player creates ${tokenText(c.token, 1, false, st)} for each card they revealed this way`, { standalone: true })], consumed: 2 };
}

/**
 * `chooseTargetDrawAnotherPlayerMayGainControl` (CR 115.1, 121.1, 608.2d, 613.1b; Stardew Valley, eff.edhf11.chooseTargetPermanent.draw.anotherPlayerMayGainControl): "Choose target
 * permanent you control. Draw a card, then another player of your choice may gain control of that permanent.": you draw, you choose one other player, and that player may take control
 * of the target permanent for good. Only that shape.
 */
function chooseTargetDrawAnotherPlayerMayGainControl(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [d, c, m] = [list[i], list[i + 1], list[i + 2]];
  if (d?.op !== 'draw' || c?.op !== 'chooseValue' || m?.op !== 'may' || typeof c.as !== 'string' || typeof d.count !== 'number') return null;
  const chosen = { ref: 'bound', name: c.as };
  const e = m.do.length === 1 && m.do[0]!.op === 'effect' ? m.do[0]! : undefined;
  const fx = e?.effects.length === 1 && e.effects[0]!.s === 'continuous' ? e.effects[0]! : undefined;
  const target = fx?.affects;
  if (target === undefined || target.ref !== 'target') return null;
  const spec = st.specs.get(target.id);
  if (spec === undefined || spec.kind !== 'object' || spec.min !== 1 || spec.max !== 1 || !same(spec.filter, { controller: 'you' })) return null;
  if (!same(d, { op: 'draw', who: { ref: 'you' }, count: d.count }) || !same(c, { op: 'chooseValue', who: { ref: 'you' }, what: 'player', exclude: ['you'], as: c.as })) return null;
  if (!same(m, { op: 'may', who: chosen, do: [{ op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: target, mods: [{ layer: 2, controller: chosen }] }] }] })) return null;
  st.used.add(target.id);
  st.mentioned.add(`t:${target.id}`);
  const cards = d.count === 1 ? 'a card' : `${numWord(d.count)} cards`;
  return { clauses: [plain(`choose target permanent you control. Draw ${cards}, then another player of your choice may gain control of that permanent`, { standalone: true })], consumed: 3 };
}

export function foldEdhF11(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return exilesHandFaceDownReturnsNextEndStep(list, i, st) ?? anyNumberOfTargetPlayersMayEachSearch(list, i, st) ?? eachPlayerRevealsTopLandsTappedExilesRest(list, i, st) ?? eachPlayerMayRevealThenTokens(list, i, st) ?? chooseTargetDrawAnotherPlayerMayGainControl(list, i, st);
}
