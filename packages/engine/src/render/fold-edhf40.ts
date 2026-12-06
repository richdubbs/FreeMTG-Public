/**
 * edh-f-40 (Commander group F, round edh-f-40): the folds of its templates (parser/templates/zz-cloud/edh-f-40.json), called from render/fold.ts#foldAt.
 *
 * `controllerSacrificesOneReturnOther` (CR 115.1, 608.2c-d, 701.21a; Barrin's Spite, eff.edhf40.theirController.choosesAndSacrificesOneOf + eff.edhf40.return.rest.ownersHand):
 * "Their controller chooses and sacrifices one of them. Return the other to its owner's hand.", after the targets were announced in a sentence of their own ("Choose two target
 * creatures controlled by the same player."): their controller's choice of one of the targets, its sacrifice, and the return of the target not chosen. Only that exact shape.
 *
 * `opponentChoosesOneHandOtherBattlefield` (CR 115.1, 608.2c-d, 603.7; Wake to Slaughter, eff.edhf40.opponentChoosesOne.thatToHand.otherToBattlefield.hasteExile): "An opponent
 * chooses one of them. Return that card to your hand. Return the other to the battlefield under your control. It gains haste. Exile it at the beginning of the next end step.",
 * after "Choose up to two target creature cards in your graveyard.". Only that exact shape.
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

/** The same JSON, whatever the order of the keys. */
const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/** "Choose <the targets>. " when no sentence before announced them (the targets' own sentence, CR 601.2c): said through the kernel, so they count as announced. */
function announce(t: ObjRef, st: RenderState): string {
  return t.ref === 'target' && st.mentioned.has(`t:${t.id}`) ? '' : `choose ${K.obj(t, st, 'object').text}. `;
}

function controllerSacrificesOneReturnOther(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, s, m] = [list[i], list[i + 1], list[i + 2]];
  if (c?.op !== 'chooseObjects' || s?.op !== 'sacrifice' || m?.op !== 'move' || c.who.ref !== 'controllerOf' || c.who.object.ref !== 'target') return null;
  const t = c.who.object;
  if (!same(c, { op: 'chooseObjects', who: { ref: 'controllerOf', object: t }, from: { ref: 'each', filter: { is: t } }, min: 1, max: 1, as: c.as })) return null;
  if (!same(s, { op: 'sacrifice', what: { ref: 'bound', name: c.as }, byControllers: true })) return null; // sacrificed by its own controller (CR 701.21a)
  if (!same(m, { op: 'move', what: { ref: 'each', filter: { is: t, not: { is: { ref: 'bound', name: c.as } } } }, to: { zone: 'hand' } })) return null;
  const spec = st.specs.get(t.id);
  if (spec?.sameController !== true || spec.min !== 2 || spec.max !== 2) return null; // two targets of one controller
  const lead = announce(t, st);
  return { clauses: [plain(`${lead}their controller chooses and sacrifices 1 of them. return the other to its owner's hand`, { standalone: true })], consumed: 3 };
}

function opponentChoosesOneHandOtherBattlefield(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, h, b, e, x] = [list[i], list[i + 1], list[i + 2], list[i + 3], list[i + 4]];
  if (c?.op !== 'chooseObjects' || h?.op !== 'move' || b?.op !== 'move' || e?.op !== 'effect' || x?.op !== 'delay' || c.from.ref !== 'each' || c.from.filter.is?.ref !== 'target') return null;
  const t = c.from.filter.is;
  const chosen = { ref: 'bound', name: 'chosen' };
  const woken = { ref: 'bound', name: 'woken' };
  if (!same([c, h, b, e, x], [
    { op: 'chooseObjects', who: { ref: 'anOpponent' }, from: { ref: 'each', filter: { is: t, zone: 'graveyard' } }, min: 1, max: 1, as: 'chosen' },
    { op: 'move', what: chosen, to: { zone: 'hand' } },
    { op: 'move', what: { ref: 'each', filter: { is: t, not: { is: chosen }, zone: 'graveyard' } }, to: { zone: 'battlefield', controller: { ref: 'you' } }, as: 'woken' },
    { op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: woken, mods: [{ layer: 6, add: [{ kind: 'keyword', keyword: 'haste', text: 'haste' }] }] }] },
    { op: 'delay', when: { at: 'step', step: 'end', next: true }, do: [{ op: 'move', what: woken, to: { zone: 'exile' } }], capture: ['woken'] },
  ])) return null;
  const spec = st.specs.get(t.id) as { max?: unknown; filter?: { zone?: unknown; owner?: unknown } } | undefined;
  if (spec?.max !== 2 || spec.filter?.zone !== 'graveyard' || spec.filter.owner !== 'you') return null; // up to two cards of your graveyard
  const lead = announce(t, st);
  return { clauses: [plain(`${lead}1 opponent chooses 1 of them. return that card to your hand. return the other to the battlefield under your control. it gains haste. exile it at the beginning of the next end step`, { standalone: true })], consumed: 5 };
}

/**
 * `putOnTheirLibraryThatPlayerDraws` (CR 115.1, 401.4, 603.7; Lodestone Bauble, eff.edhf40.putOnTop.theirLibrary.anyOrder.thatPlayerDrawsNextUpkeep): "Put up to four target basic
 * land cards from a player's graveyard on top of their library in any order. That player draws a card at the beginning of the next turn's upkeep.": targets of ONE player's
 * graveyard go on top of that player's (their owner's) library in an order that player chooses, and that player draws at the next turn's upkeep. Only that exact shape.
 */
function putOnTheirLibraryThatPlayerDraws(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [m, d] = [list[i], list[i + 1]];
  if (m?.op !== 'move' || d?.op !== 'delay' || m.what.ref !== 'target') return null;
  if (!same([m, d], [{ op: 'move', what: m.what, to: { zone: 'library', position: 'top', order: 'chosen' } },
    { op: 'delay', when: { at: 'step', step: 'upkeep', next: true, turn: 'next' }, do: [{ op: 'draw', who: { ref: 'ownerOf', object: m.what }, count: 1 }] }])) return null;
  const spec = st.specs.get(m.what.id) as { sameOwner?: unknown; filter?: { zone?: unknown; owner?: unknown } } | undefined;
  if (spec?.sameOwner !== true || spec.filter?.zone !== 'graveyard' || spec.filter.owner !== undefined) return null; // cards of ONE player's graveyard: "their" and "that player" are its owner
  const what = K.obj(m.what, st, 'object').text;
  return { clauses: [plain(`put ${what} on top of their library in any order. that player draws 1 card at the beginning of the next turn's upkeep`, { standalone: true })], consumed: 2 };
}

/**
 * `returnThoseOrOpponentKeepsTwo` (CR 115.1, 608.2c-d; Deliver Unto Evil, eff.edhf40.ifCond.returnThose.otherwiseOpponentChoosesTwo.restToHand): "If you control a Bolas
 * planeswalker, return those cards to your hand. Otherwise, an opponent chooses two of them. Leave the chosen cards in your graveyard and put the rest into your hand.", after
 * "Choose up to four target cards in your graveyard.": all the targets return if the condition holds; otherwise an opponent chooses two that stay and the others return.
 */
function returnThoseOrOpponentKeepsTwo(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const f = list[i];
  if (f?.op !== 'if' || f.then.length !== 1 || f.then[0]!.op !== 'move' || f.then[0]!.what.ref !== 'target') return null;
  const t = f.then[0]!.what;
  const kept = { ref: 'bound', name: 'kept' };
  if (!same(f, { op: 'if', cond: f.cond, then: [{ op: 'move', what: t, to: { zone: 'hand' } }], else: [
    { op: 'chooseObjects', who: { ref: 'anOpponent' }, from: { ref: 'each', filter: { is: t, zone: 'graveyard' } }, min: 2, max: 2, as: 'kept' },
    { op: 'move', what: { ref: 'each', filter: { is: t, not: { is: kept }, zone: 'graveyard' } }, to: { zone: 'hand' } }] })) return null;
  const spec = st.specs.get(t.id) as { max?: unknown; filter?: { zone?: unknown; owner?: unknown } } | undefined;
  if (spec === undefined || spec.max === 1 || spec.filter?.zone !== 'graveyard' || spec.filter.owner !== 'you') return null; // several cards of your graveyard
  const lead = announce(t, st);
  return { clauses: [plain(`${lead}if ${K.cond(f.cond, st)}, return those cards to your hand. otherwise, 1 opponent chooses 2 of them. leave the chosen cards in your graveyard and put the rest into your hand`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-f-40 (render/fold.ts#foldAt). */
export function foldEdhF40(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return controllerSacrificesOneReturnOther(list, i, st) ?? opponentChoosesOneHandOtherBattlefield(list, i, st) ?? putOnTheirLibraryThatPlayerDraws(list, i, st) ?? returnThoseOrOpponentKeepsTwo(list, i, st);
}
