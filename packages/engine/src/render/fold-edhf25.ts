/**
 * edh-f-25 (Commander group F, round edh-f-25): the folds of its templates (parser/templates/zz-cloud/edh-f-25.json), called from render/fold.ts#foldAt.
 *
 * `mayExileAnotherThenCountersOnSharing` (CR 603.12, 608.2d, 205.3m; Resplendent Marshal, eff.edhf25.mayExileAnotherCreatureCard.whenYouDo.countersOnSharing): "you may exile another
 * creature card from your graveyard. When you do, put a +1/+1 counter on each creature you control other than ~ that shares a creature type with the exiled card.": an optional
 * exile of one chosen creature card other than the object itself, and a reflexive trigger that reads that card. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { cloneState, type RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function mayExileAnotherThenCountersOnSharing(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const [m, r] = [list[i], list[i + 1]];
  if (m?.op !== 'may' || r?.op !== 'reflexive' || m.as !== 'musteredMay') return null;
  if (!same(m, { op: 'may', who: { ref: 'you' }, do: [
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { types: ['Creature'], zone: 'graveyard', owner: 'you', isCard: true, other: true } }, min: 1, max: 1, as: 'mustered' },
    { op: 'move', what: { ref: 'bound', name: 'mustered' }, to: { zone: 'exile' } },
  ], as: 'musteredMay' })) return null;
  const c = r.do[0];
  if (r.do.length !== 1 || c?.op !== 'putCounters' || typeof c.kind !== 'string' || !same(r, { op: 'reflexive', when: { did: 'musteredMay' }, targets: [], do: [
    { op: 'putCounters', on: { ref: 'each', filter: { types: ['Creature'], controller: 'you', other: true, sharesWith: { with: { ref: 'bound', name: 'mustered' }, quality: 'creatureType' } } }, kind: c.kind, count: 1 },
  ] })) return null;
  const an = /^[aeiou]/i.test(c.kind) ? 'an' : 'a';
  return { clauses: [plain(`you may exile another creature card from your graveyard. when you do, put ${an} ${c.kind} counter on each creature you control other than ~ that shares a creature type with the exiled card`, { standalone: true })], consumed: 2 };
}

const NONLAND_EXILED = { q: 'count', of: { ref: 'each', filter: { is: { ref: 'bound', name: 'tithedOut' }, notTypes: ['Land'], zone: 'exile' } } };

/**
 * `eachPlayerExilesThenCounters` (CR 603.12, 608.2d, 101.4; Augusta, Order Returned, eff.edhf25.eachPlayer.exilesCard.graveyard.whenNonland.thatManyCounters): "each player exiles a
 * card from their graveyard. When one or more nonland cards are exiled this way, put that many +1/+1 counters on target attacking creature.": each player exiles one card of their
 * own graveyard; if at least one of the exiled cards is no land, a reflexive trigger puts as many counters as there are such cards on one target. Only that exact shape.
 */
function eachPlayerExilesThenCounters(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, m, r] = [list[i], list[i + 1], list[i + 2]];
  if (c?.op !== 'chooseObjects' || m?.op !== 'move' || r?.op !== 'reflexive' || c.as !== 'tithed') return null;
  if (!same(c, { op: 'chooseObjects', who: { ref: 'iterating' }, perPlayer: { ref: 'each', who: 'player' }, from: { ref: 'each', filter: { zone: 'graveyard', owner: { ref: 'iterating' }, isCard: true } }, min: 1, max: 1, as: 'tithed' })) return null;
  if (!same(m, { op: 'move', what: { ref: 'bound', name: 'tithed' }, to: { zone: 'exile' }, as: 'tithedOut' })) return null;
  const p = r.do[0];
  if (r.do.length !== 1 || p?.op !== 'putCounters' || typeof p.kind !== 'string') return null;
  // the target's own words (`text`, kept by the parser for the announcement) are not part of the shape
  if (!same({ ...r, targets: r.targets.map(({ text: _t, ...t }) => t) }, { op: 'reflexive', when: { did: 'tithedOut', if: { cond: 'compare', left: NONLAND_EXILED, op: '>=', right: 1 } }, targets: [{ id: 't0', kind: 'object', min: 1, max: 1, filter: { attacking: true, types: ['Creature'] } }],
    do: [{ op: 'putCounters', on: { ref: 'target', id: 't0' }, kind: p.kind, count: NONLAND_EXILED }] })) return null;
  const target = K.obj({ ref: 'target', id: 't0' }, st, 'object').text; // said through the kernel, so the target counts as announced
  return { clauses: [plain(`each player exiles a card from their graveyard. when one or more nonland cards are exiled this way, put that many ${p.kind} counters on ${target}`, { standalone: true })], consumed: 3 };
}

/** True while `playerPutsCardUnderTheirControl` runs the step's own renderer (so that run does not come back to the fold). */
let insideGeneric = false;

/**
 * `playerPutsCardUnderTheirControl` (CR 110.2, 608.2c; The Beamtown Bullies, eff.edhf25.player.putsCard.battlefield.underTheirControl): "Target opponent whose turn it is puts target
 * nonlegendary creature card from your graveyard onto the battlefield under their control.": the move of one object onto the battlefield under the control of the player the sentence
 * names as its subject, a targeted player. Only that exact shape (a name the anaphora pass gives the moved object is allowed).
 */
function playerPutsCardUnderTheirControl(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  if (m?.op !== 'move' || m.what.ref !== 'target' || Object.keys(m).some((k) => !['op', 'what', 'to', 'as'].includes(k))) return null;
  const c = m.to.controller;
  // a targeted object put onto the battlefield under the control of a TARGETED player: no other card of the index has that shape (the cards that say "under their control" of an
  // owner or a group have other controllers), so the template's wording is the only one
  if (m.to.zone !== 'battlefield' || Object.keys(m.to).length !== 2 || c === undefined || typeof c === 'string' || c.ref !== 'target') return null;
  if (insideGeneric) return null;
  // the words are worked out on a copy of the state; the step's own renderer then runs on the real state, only for what it records about the moved object (so the next
  // sentence's "it" is said as after any other move), and its words are dropped
  const fresh = cloneState(st);
  const text = `${K.player(c, fresh, 'subject').text} puts ${K.obj(m.what, fresh, 'object').text} onto the battlefield under their control`;
  insideGeneric = true;
  try { K.steps([m], st); } finally { insideGeneric = false; }
  return { clauses: [plain(text)], consumed: 1 };
}

/** The folds of edh-f-25 (render/fold.ts#foldAt). */
export function foldEdhF25(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return mayExileAnotherThenCountersOnSharing(list, i, st) ?? eachPlayerExilesThenCounters(list, i, st) ?? playerPutsCardUnderTheirControl(list, i, st);
}
