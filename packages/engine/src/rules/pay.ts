/**
 * Paying costs (CR 601.2g-h, 602.2b, 118). The order is the one the rules give: mana abilities are activated BEFORE the costs
 * are paid, so a permanent can be tapped for mana and THEN sacrificed or returned as part of the same cost.
 *   1. the tap costs: {T} of the source and "tap an untapped creature you control" (those permanents can't make mana any
 *      more, so they are chosen and tapped first);
 *   2. mana abilities are activated and the mana is paid through one cancellable `payCost` decision (CR 601.2g-h);
 *   3. the remaining parts, in order: loyalty counters, life, counters, sacrifice, discard, exile, return to hand.
 * Whenever a part makes the player choose objects, only objects that leave a way to pay the rest are offered
 * (rules/cost-pick.ts), so a listed action never dead-ends. Cancelling reverses the whole action (CR 734.1), including every
 * payment, because the engine re-runs the action from the settled state.
 *
 * Mana payment = (1) activate mana abilities (automatically from the solver's plan, or the ones the
 * player listed), which fills the pool (CR 605.3b), then (2) match the pool against the cost symbols
 * with the same solver, remove the matched units and pay life for Phyrexian symbols paid with life.
 */
import { runMap } from '../core/run-bookkeeping';
import type { ObjectId, PlayerId } from '../types/ids';
import type { ObjectFilter } from '../types/ability';
import { manaValue, type ManaSymbol, type ManaType } from '../types/mana';
import type { BeheldSnapshot, GameObject, GameState, ManaUnit, ObjHandle } from '../types/state';
import { findAbility, type ActivatedInfo } from './abilities';
import { abilityCostModsFor, abilityLifeCost, abilityManaCost, abilitySacrificeParts } from '../statics/costmods';
import type { PayCostDecision } from '../types/decisions';
import { IllegalAction, type Game } from '../core/game';
import { assertAllowed } from './denial';
import { hasPayItsManaCost, payItsManaCostWith, payItsManaPick, effectPlan, canonicalManaSymbols, costText, countX, craftMaterials, filterNoun, hasColorlessSymbol, hasOneOf, hasWaterbend, manaCostText, oneOfPlans, partText, partsDenial, planDenial, planFromCostDef, WATERBEND_TAPS, waterbendCap, waterbendWith, type CostPlan, type PlanPart } from './cost';
import { findAssignment, findAssignmentKeeping, plannedManaPays, sourceStillThere, isExactPart, isPickPart, isRandomPart, isSelfPart, isThresholdPart, pickCandidates, pickCount, pickOptions, sharedCardType, thresholdOf, thresholdTotal, valueOf, type PickPart } from './cost-pick';
import { payPart, putCostCounters } from './pay-parts';
import { cantDo } from './cant';
import { stunInsteadOfUntap } from './status';
import { lifeBudget, payLife } from './life';
import { activateManaAbility, foldPaymentIntoTaps, installManaCostRules } from './mana';
import { payWithOf, solveWithConverters, type ConverterPlan } from './convert';
import { hasOnlyOneWayToPay } from './pay-ways';
import { graveyardPermitUses, permittedObjects, staticAnyColorEverywhere, staticAnyColorForAbility, staticAnyColorWithForAbility, staticAnyTypeForAbility, staticSpendAsColors, staticSpendColorlessOnly } from '../statics/play-permits';
import { colorsOfSymbol, isPhyrexian, lifeColorOf, solve, solveBest, trueCost, type Solution } from './solver';
import { lifeForColors } from './life-for';
import { buildProviders, costKindOf, extraManaModes, harmOf, manaSources, selfHarm, spendAllows, spendOptions, unusableManaSources, type ManaSource, type Provider, type SpendContext } from './sources';
import { outsideManaAbilities, preActivation, preSacrificed } from './mana-pre';
import { turnUpMasked } from './face-down'; // edh-j-675
import { canSee } from '../core/view';
import { charsOfObject, faceChars } from './characteristics';
import { castOptionsOf } from '../actions/cast-options';
import type { CardDef } from '../types/card';
import { withOwnName } from '../util/own-name';

/** The one error for a payment answer naming an object the player can't see; the same words as the activate action's (actions/activate.ts#HIDDEN_ACTIVATE). */
export const HIDDEN_MANA_SOURCE = "That ability can't be activated.";

export interface Paid {
  manaSpent: ManaUnit[];
  lifePaid: number;
  /** edh-d-49 (CR 706.2, 602.2b): the result of the die a `rollDie` part rolled (CostsPaid.rolled, read as the result by the ability's effect). */
  rolled?: number;
  /** edh-top-2 (CR 107.4f, 702.150a): the Phyrexian mana symbols of the mana cost that were paid with life (CostsPaid.phyrexianLife). Absent when none. */
  phyrexianLife?: number;
  /** New objects created by cost payments (the sacrificed card in the graveyard, ...). */
  costObjects: ObjectId[];
  /** FAST3 T18: the permanents sacrificed for a `sacrifice` part, by their battlefield ids (CostsPaid.sacrificed: last known information, CR 608.2h). */
  sacrificed?: ObjectId[];
  /** FAST5X E7: the permanents returned to hand for a `returnToHand` part, by their battlefield ids (CostsPaid.returned, CR 608.2h, 702.190b). */
  returned?: ObjectId[];
  /** T35: the permanents tapped for a `tapUntapped` part (CostsPaid.tapped: "the tapped creature's power", station CR 702.184a). */
  tapped?: ObjectId[];
  /** edh-j-415: the permanents untapped for an `untapTapped` part (CostsPaid.untapped: Benthic Explorers' "that land", CR 701.26b, 118.3). */
  untapped?: ObjectId[];
  /** edh-next-141: the permanents unattached for an `unattach` part of another object than the source (CostsPaid.unattached: "that Equipment's mana value", CR 701.3d). */
  unattached?: ObjectId[];
  /** edh-j-513: the permanents the unattached ones were attached to (CostsPaid.unattachedFrom, CR 608.2h). */
  unattachedFrom?: ObjectId[];
  /**
   * FAST5X E3 INTERFACE CHANGE (additive): the creatures tapped for a crew or saddle cost (a `tapPower` part with `as`), by their battlefield ids: they crewed
   * or saddled the source as they were tapped (CR 702.122b, 702.171c). Absent when there is none.
   */
  tappedAs?: { as: 'crew' | 'saddle'; ids: ObjectId[] }[];
  /**
   * std-rq INTERFACE CHANGE (additive): the creatures tapped for a `tapPower` part without `as` (teamwork's "tap any number of creatures you control with total
   * power N or more", CR 702.194a), by their battlefield ids. Absent when there is none.
   */
  tappedPower?: ObjectId[];
  /** FAST5X E11 (CR 701.4b): what was beheld, as it was then (CostsPaid.beheld). */
  beheld?: BeheldSnapshot[];
  /** std-costs-2 (CR 601.2b): the objects a `chooseObject` part chose, where they were then (CostsPaid.chosenObjects). */
  chosenObjects?: ObjHandle[];
  /** p2-refs-1 (CR 601.2b, 701.20a): the cards a `reveal` part of cards other than ~ revealed, where they were then (CostsPaid.revealed). */
  revealed?: ObjHandle[];
  /** FAST5X E11 (CR 607.2q): the objects a `behold ... and exile it` part exiled, by the part's link (CostsPaid.costLinks). */
  costLinks?: Record<string, ObjHandle[]>;
  /** edh-b-29 (CR 702.72c): the permanents a linked `exileFrom` part took from the battlefield, by the ids they had there, by the part's link. */
  costLinkedFrom?: Record<string, ObjectId[]>;
  /**
   * FAST5X E13 INTERFACE CHANGE (additive): the cards exiled for an `exileFrom` part, by the ids they have IN EXILE (CR 400.7j): `self` is the card the source
   * became ("Exile this permanent": craft returns it, CR 702.167a), `others` the other cards (craft's materials, "the exiled cards used to craft it",
   * CR 702.167c). Absent when nothing was exiled or the exiled object ceased to exist (a token, CR 111.7).
   */
  exiled?: { self?: ObjectId; others: ObjectId[] };
  /** CLOUD C8: the cards discarded for a `discard` part, as handles of the cards they became (CostsPaid.discarded: "the discarded card", CR 400.7j, 608.2h). */
  discarded?: ObjHandle[];
  /** edh-j-328 (CR 701.17a): the cards milled for a `mill` part (CostsPaid.milled: "the milled card"). */
  milled?: ObjHandle[];
  /** edh-j-409 (CR 118.3): the cards a `moveCards` part put into their owners' graveyards (CostsPaid.moved: "that card"). */
  moved?: ObjHandle[];
}

/** The mana spent is exactly the cost's symbols ("{W}{W}" paid with {W}{W}): the log then names the cost alone. */
function spentIsCost(text: string, spent: readonly ManaUnit[]): boolean {
  const cost = text.match(/\{[^}]+\}/g) ?? [];
  if (cost.join('') !== text || cost.length !== spent.length) return false;
  return [...cost].sort().join('') === spent.map((u) => `{${u.type}}`).sort().join('');
}

/**
 * CR 601.2b: the count of an "any number of" cost part is announced with the other variable parts of the cost. Asks one cancellable number per such part, at most
 * the number of objects that still leave the whole cost payable, and returns the plan with the counts fixed.
 */
export function resolveAnyCounts(g: Game, player: PlayerId, sourceId: ObjectId | null, plan: CostPlan, label: string): CostPlan {
  let current = resolveWaterbend(g, player, sourceId, resolvePayItsManaCost(g, player, sourceId, resolveOneOf(g, player, sourceId, plan, label), label), label); // FAST5X E27: the cost chosen first (CR 601.2b); FAST5X E10: which artifacts and creatures pay for a waterbend cost (CR 701.67a)
  for (let i = 0; i < current.other.length; i++) {
    const part = current.other[i]!;
    if (!('any' in part) || !part.any) continue;
    const pick = part as PickPart;
    // FAST5X E13: "N or more" (craft, CR 702.167a) announces at least N
    let max = pickCandidates(g.s, player, sourceId, current, pick).length;
    if (pick.kind === 'sacrifice' && typeof pick.atMost === 'number') max = Math.min(max, pick.atMost); // edh-next-144: "sacrifice up to three permanents" (CR 601.2b, 118.3)
    // edh-next-45 (CR 601.2b, 118.3; Soulblast): "sacrifice all creatures you control" is no choice of a number: every candidate pays
    const min = pick.kind === 'sacrifice' && pick.all === true ? max : pick.kind === 'exileFrom' || pick.kind === 'sacrifice' ? pick.atLeast ?? 0 : 0; // std-mana-1: and "sacrifice one or more"
    const withCount = (n: number): CostPlan => ({ ...current, other: current.other.map((p, j) => (j === i ? ({ ...pick, count: n } as PlanPart) : p)) });
    // edh-next-106 (CR 601.2b, 118.3, 107.1a; Tectonic Split): "sacrifice half the lands you control, rounded up" is no choice of a number: half of the candidates, rounded up
    if (pick.kind === 'sacrifice' && pick.half === 'up') {
      const half = Math.ceil(max / 2);
      if (half > 0 && !findAssignment(g.s, player, sourceId, withCount(half), [], true)) throw new IllegalAction(`You can't pay "${partText(part)}" for ${label}.`, ['CR 601.2b', 'CR 118.3']);
      const fixedHalf = { ...pick, count: half } as PickPart & { any?: boolean };
      delete fixedHalf.any;
      current = { ...current, other: current.other.map((p, j) => (j === i ? (fixedHalf as PlanPart) : p)) };
      continue;
    }
    while (max > min && !findAssignment(g.s, player, sourceId, withCount(max), [], true)) max--;
    if (max < min || (min > 0 && !findAssignment(g.s, player, sourceId, withCount(min), [], true))) throw new IllegalAction(`You can't pay "${partText(part)}" for ${label}.`, ['CR 601.2b', 'CR 118.3']);
    const n = max === min ? min : g.choose({ kind: 'chooseNumber', player, prompt: `How many for "${partText(part)}" (cost of ${label})?`, min, max, cancellable: true, rules: ['CR 601.2b', 'CR 107.3a'] }).n;
    const fixed = { ...pick, count: n } as PickPart & { any?: boolean };
    delete fixed.any;
    current = { ...current, other: current.other.map((p, j) => (j === i ? (fixed as PlanPart) : p)) };
  }
  return current;
}

/**
 * FAST5X E27, CR 601.2b, 602.2b, 118.12a: a choice between costs ("Pay {3} or discard a card"): the player chooses one of the costs they can pay, as the cost is
 * announced (a cost only one option of which can be paid is that option, without asking: there is nothing to choose). Cancellable while activating (CR 734.1);
 * the `pay` op's game makes it non-cancellable during a resolution. Returns the plan with the chosen option in place of the choice; plans without one as they are.
 */
export function resolveOneOf(g: Game, player: PlayerId, sourceId: ObjectId | null, plan: CostPlan, label: string): CostPlan {
  let current = plan;
  const most = Math.max(8, plan.other.length + 1); // edh-e-73 (CR 702.24a): a cumulative upkeep with many age counters has one choice for each
  for (let guard = 0; guard < most && hasOneOf(current); guard++) {
    const part = current.other.find((p) => p.kind === 'oneOf') as Extract<PlanPart, { kind: 'oneOf' }>;
    const options = oneOfPlans(current);
    const fits = options.map((o) => planDenial(g.s, player, sourceId, o) === null);
    const payable = fits.filter(Boolean).length;
    if (payable === 0) throw new IllegalAction(`None of the costs of ${label} (${partText(part)}) can be paid.`, ['CR 118.3', 'CR 601.2b']);
    let k: number;
    if (payable === 1) {
      k = fits.indexOf(true);
      g.log(`${g.player(player).name} pays the only cost of ${label} that can be paid: ${costText(part.options[k]!)}.`, { rules: ['CR 601.2b', 'CR 118.3'], level: 'info' });
    } else {
      const ids = g.choose({
        kind: 'chooseOption', player, prompt: `Choose the cost to pay for ${label}.`, min: 1, max: 1, cancellable: true, rules: ['CR 601.2b', 'CR 118.3'],
        options: part.options.map((o, j) => ({ id: String(j), label: costText(o), ...(fits[j] ? {} : { disabled: "You can't pay this cost." }) })),
      }).ids;
      k = ids.length === 1 ? Number(ids[0]) : -1;
      if (!Number.isInteger(k) || k < 0 || k >= options.length || !fits[k]) throw new IllegalAction(`Choose one of the costs of ${label} that can be paid.`, ['CR 601.2b', 'CR 118.3']);
      g.log(`${g.player(player).name} chooses to pay ${costText(part.options[k]!)} for ${label}.`, { rules: ['CR 601.2b'], level: 'info' });
    }
    current = options[k]!;
  }
  if (hasOneOf(current)) throw new IllegalAction(`The costs of ${label} can't be worked out.`, ['CR 601.2b']);
  return current;
}

/**
 * edh-j-311, CR 601.2b, 601.2f, 118.3, 202.1 (Back from the Brink: "Exile a creature card from your graveyard and pay its mana cost"): the card is chosen as the cost is announced, among the
 * cards the whole cost (its mana cost added) can still be paid with; one such card is taken without asking. Cancellable (CR 734.1). The plan returned has the card chosen and its mana cost in
 * the plan's mana. Plans without such a part are returned as they are.
 */
export function resolvePayItsManaCost(g: Game, player: PlayerId, sourceId: ObjectId | null, plan: CostPlan, label: string): CostPlan {
  const pick = payItsManaPick(plan);
  if (pick === undefined) return plan;
  const taken = new Set(plan.other.flatMap((p) => ('chosen' in p && p.chosen ? p.chosen : [])));
  const options = pickCandidates(g.s, player, sourceId, plan, pick).filter((id) => !taken.has(id) && planDenial(g.s, player, sourceId, payItsManaCostWith(g.s, plan, id)) === null);
  if (options.length === 0) throw new IllegalAction(`You can't pay the cost of ${label}: no card you could exile and pay the mana cost of.`, ['CR 601.2b', 'CR 118.3']);
  const ids = options.length === 1 ? options : g.choose({
    kind: 'chooseObjects', player, options, min: 1, max: 1, cancellable: true, rules: ['CR 601.2b', 'CR 118.3'],
    prompt: `Choose the card to exile and pay the mana cost of for ${label}.`,
  }).ids;
  if (ids.length !== 1 || !options.includes(ids[0]!)) throw new IllegalAction(`Choose one card you can pay the cost of ${label} with.`, ['CR 601.2b', 'CR 118.3']);
  g.log(`${g.player(player).name} exiles ${g.nameOf(ids[0]!)} and pays its mana cost for ${label}.`, { rules: ['CR 601.2b', 'CR 118.3'], level: 'info' });
  return payItsManaCostWith(g.s, plan, ids[0]!);
}

/**
 * FAST5X E10, CR 701.67a-b, 601.2h: "waterbend {N}": for each generic mana in that cost the player may tap an untapped artifact or creature they control rather
 * than pay that mana. The player names the objects (up to N, and no more than the generic mana left in the total cost: 701.67b, a cost reduction may have
 * removed some); at least as many as the rest of the cost needs to stay payable. A permanent tapped for the {T} of the same cost can't be named (it is tapped
 * first, CR 602.2b; rules/cost-pick.ts#pickCandidates), nor an object another part of the cost already uses. The plan returned has no waterbend part: the named
 * objects are a chosen tap part, paid with the other tap costs, and the mana is reduced by as much. Cancellable (CR 734.1). Plans without one are returned as is.
 */
export function resolveWaterbend(g: Game, player: PlayerId, sourceId: ObjectId | null, plan: CostPlan, label: string): CostPlan {
  if (!hasWaterbend(plan)) return plan;
  const taken = new Set(plan.other.flatMap((p) => ('chosen' in p && p.chosen ? p.chosen : [])));
  const options = pickCandidates(g.s, player, sourceId, plan, { kind: 'tapUntapped', filter: WATERBEND_TAPS, count: 1 }).filter((id) => !taken.has(id));
  const max = Math.min(waterbendCap(plan), options.length);
  // the fewest taps that leave the rest of the cost payable (any objects: which ones is checked once they are named)
  let min = 0;
  while (min <= max && planDenial(g.s, player, sourceId, waterbendWith(plan, min)) !== null) min++;
  if (min > max) throw new IllegalAction(`You can't pay the waterbend cost of ${label}.`, ['CR 701.67a', 'CR 118.3']);
  const ids = max === 0 ? [] : min === options.length ? [...options] : g.choose({
    kind: 'chooseObjects', player, options, min, max, cancellable: true, rules: ['CR 701.67a', 'CR 601.2h'],
    prompt: `Waterbend: tap up to ${max} untapped artifact${max === 1 ? '' : 's'} and/or creature${max === 1 ? '' : 's'} you control to pay for {1} each of ${label}${min > 0 ? ` (at least ${min})` : ''}? (none to pay it all with mana)`,
  }).ids;
  if (ids.length < min || ids.length > max || ids.some((id) => !options.includes(id)) || new Set(ids).size !== ids.length) {
    throw new IllegalAction(`Choose from ${min} to ${max} of the untapped artifacts and creatures you control to waterbend for ${label}.`, ['CR 701.67a', 'CR 118.3']);
  }
  const out = waterbendWith(plan, ids.length, ids);
  if (planDenial(g.s, player, sourceId, out) !== null) throw new IllegalAction(`With those choices the rest of the cost of ${label} could not be paid.`, ['CR 118.3', 'CR 601.2h']);
  if (ids.length > 0) g.log(`${g.player(player).name} waterbends for ${label}, tapping ${ids.map((id) => g.nameOf(id)).join(', ')}.`, { rules: ['CR 701.67a'], level: 'info' });
  return out;
}

/** How a payment is asked (WP11 review interface change, additive): `origin` of the `payCost` decision (design 3.8: `optional` for "you may pay ... as it enters"). */
export interface PayOptions {
  origin?: PayCostDecision['origin'];
  /** The value of X was announced for this cost (CR 107.3a): the decision never says `onlyWay`, so the player sees what X costs. */
  announcedX?: boolean;
  /**
   * FAST5X E5 INTERFACE CHANGE (additive): the mana part is paid with these types of mana from the pool, without asking (the automatic payer put them there for a
   * filter ability's cost: rules/mana.ts#ActivateOptions.payWith, rules/convert.ts).
   */
  fromPool?: ManaType[];
  /** The cost changes of the spell being cast (CR 601.2f), shown in the `payCost` decision (`PayCostDecision.costChanges`). */
  costChanges?: PayCostDecision['costChanges'];
}

/** Pay a whole plan. `sourceId` is the permanent the ability belongs to (null for a spell). */
export function payPlan(g: Game, player: PlayerId, sourceId: ObjectId | null, given: CostPlan, label: string, how: PayOptions = {}): Paid {
  // FAST5X E10: a path that did not announce it first (CR 701.67a); FAST5X E27: a choice between costs is chosen first, never paid unresolved (CR 601.2b)
  const plan = resolveWaterbend(g, player, sourceId, resolvePayItsManaCost(g, player, sourceId, resolveOneOf(g, player, sourceId, effectPlan(given, sourceId), label), label), label);
  assertAllowed(partsDenial(g.s, player, sourceId, plan)); // CR 118.3
  const paid: Paid = { manaSpent: [], lifePaid: 0, costObjects: [] };
  const src = sourceId ? g.maybeObj(sourceId) : undefined;

  // 1. Tap costs. They come first because a permanent tapped for a cost can't make mana any more.
  const tapPicks: ObjectId[][] = plan.other.map(() => []);
  plan.other.forEach((part, i) => {
    if (part.kind === 'tapUntapped' || part.kind === 'tapPower' || part.kind === 'untapTapped') tapPicks[i] = choosePicks(g, player, sourceId, plan, tapPicks, i, part, label);
  });
  // FAST5X E20 (CR 701.26a): a tap cost is tapped by the player who pays it (the `tap` action, rules/crime.ts)
  if (plan.tap && src) { turnUpMasked(g, src.id); src.tapped = true; g.emit({ type: 'tapped', objectId: src.id }); g.emit({ type: 'actionPerformed', verb: 'tap', actor: player, objectId: src.id, zone: 'battlefield' }); }
  if (plan.untap && src && !stunInsteadOfUntap(g, src.id)) { src.tapped = false; g.emit({ type: 'untapped', objectId: src.id }); } // CR 122.1d (T20)
  plan.other.forEach((part, i) => {
    if (part.kind === 'tapPower' && part.as !== undefined && tapPicks[i]!.length > 0) (paid.tappedAs ??= []).push({ as: part.as, ids: [...tapPicks[i]!] });
    if (part.kind === 'tapPower' && part.as === undefined && tapPicks[i]!.length > 0) (paid.tappedPower ??= []).push(...tapPicks[i]!); // std-rq
  });
  for (const [i, ids] of tapPicks.entries()) {
    for (const id of ids) {
      const o = g.maybeObj(id);
      // p2-cost-parts-1 (CR 118.3, 701.26b): "Untap two tapped creatures you control"
      if (plan.other[i]?.kind === 'untapTapped') {
        if (!o || !o.tapped) throw new IllegalAction(`${g.nameOf(id)} is not a tapped permanent you can untap to pay for ${label}.`, ['CR 118.3']);
        o.tapped = false;
        g.emit({ type: 'untapped', objectId: id });
        paid.costObjects.push(id);
        (paid.untapped ??= []).push(id); // edh-j-415 (CR 118.3, 701.26b, 608.2h): "the land untapped this way" (ObjRef costUntapped)
        continue;
      }
      if (!o || o.tapped) throw new IllegalAction(`${g.nameOf(id)} is not an untapped permanent you can tap to pay for ${label}.`, ['CR 118.3']);
      turnUpMasked(g, id); // edh-j-675
      o.tapped = true;
      g.emit({ type: 'tapped', objectId: id });
      g.emit({ type: 'actionPerformed', verb: 'tap', actor: player, objectId: id, zone: 'battlefield' }); // FAST5X E20 (CR 701.26a)
      const p = plan.other[i];
      // the permanent tapped is named, as every other cost object; the objects of a payment option (convoke, improvise) were named as they were chosen (rules/payment-options.ts)
      if ((p as { chosen?: unknown } | undefined)?.chosen === undefined && !(p?.kind === 'tapPower' && p.as === 'saddle')) g.log(`${g.player(player).name} taps ${g.nameOf(id)} (cost of ${label}).`, { rules: ['CR 118.3', 'CR 701.26a'], level: 'info' });
      paid.costObjects.push(id);
      if (p?.kind === 'tapUntapped' && p.waterbend !== true) (paid.tapped ??= []).push(id); // FAST5X E10: a waterbend tap pays mana, it is no "tapped creature"
    }
  }

  // What is left to pay once the taps are done: no tap costs, the other parts in their order.
  // CR 601.2h: first the costs that don't involve random elements or moving cards from the library to a public zone, in any order, then the rest.
  const late = (part: PlanPart): boolean => isRandomPart(part) || part.kind === 'mill' || part.kind === 'draw' /* edh-c-48: a card from the library to the hand (CR 601.2h) */;
  const untapped = plan.other.filter((part) => part.kind !== 'tapUntapped' && part.kind !== 'tapPower' && part.kind !== 'untapTapped');
  // CR 601.2h (any order): counters are removed before the permanents of the other parts are sacrificed, exiled or returned, so one permanent can pay both.
  const counters = (part: PlanPart): boolean => part.kind === 'removeCounters';
  const removals = [...untapped.filter((part) => !late(part) && counters(part)), ...untapped.filter((part) => !late(part) && !counters(part)), ...untapped.filter(late)];
  const rest = (from: number): CostPlan => ({ mana: [], tap: false, untap: false, other: removals.slice(from), ...(plan.spend ? { spend: plan.spend } : {}) });

  // 2. Mana (CR 601.2g-h), BEFORE the sacrifices and other removals: a creature can be tapped for mana and then sacrificed.
  //    Only a mana ability that sacrifices its own permanent (Lotus Petal) conflicts with a part that sacrifices that permanent.
  if (plan.mana.length > 0) {
    const exclude = new Set<ObjectId>();
    const found = findAssignmentKeeping(g.s, player, sourceId, { ...rest(0), mana: plan.mana }, [], true);
    const witness = found?.picks;
    for (const id of found?.keep ?? []) exclude.add(id); // CR 601.2h, 118.3: a "remove counters" part needs their counters
    if (witness) {
      const sacrificers = new Set(manaSources(g.s, player, undefined, plan.spend).filter((x) => x.modes.some((m) => m.sacrifices)).map((x) => x.objectId));
      for (const c of extraManaModes(g.s, player, undefined, plan.spend).converters) if (c.sacrifices) sacrificers.add(c.objectId); // FAST5X E5
      for (const ids of witness) for (const id of ids) if (sacrificers.has(id)) exclude.add(id);
    }
    const reserved = removals.reduce((n, part) => n + (part.kind === 'payLife' ? part.amount : 0), 0);
    // a mana ability activated first leaves the objects the parts after the mana still need (CR 118.3)
    const restOk = (t: GameState): boolean => sourceStillThere(g.s, t, sourceId, false) && findAssignment(t, player, sourceId, rest(0), [], false) !== null;
    const r = how.fromPool ? payFromPool(g, player, plan.mana, label, how.fromPool, plan.spend) : payMana(g, player, plan.mana, label, exclude, reserved, plan.spend, how.origin, how.announcedX === true, restOk, how.costChanges);
    paid.manaSpent.push(...r.spent);
    paid.lifePaid += r.life;
    if (r.phyrexian) paid.phyrexianLife = (paid.phyrexianLife ?? 0) + r.phyrexian; // edh-top-2
  }

  // 3. Everything else, one part at a time and in order (a discarded card can be exiled from the graveyard by the next part).
  if (plan.loyalty !== undefined && src && plan.loyalty < 0) {
    src.counters.loyalty = (src.counters.loyalty ?? 0) + plan.loyalty; // CR 606.4
    g.emit({ type: 'countersChanged', target: src.id, counter: 'loyalty', delta: plan.loyalty });
  }
  // WP31 review: putting loyalty counters goes through the counters primitive, which a "can't have counters put on it" effect stops (CR 606.4, 122.6); a +N
  // cost that could not be paid is never counted as paid (CR 614.17b; rules/cost.ts#partsDenial refuses it first).
  // Review of Cloud r3-repl (CR 606.4, 122.6, 614.1a): the loyalty counters a +N cost puts are proposed like the counters of any other cost (rules/pay-parts.ts
  // #putCostCounters, cause 'cost', by the activating player), so "if you would put one or more counters on a permanent" (Innkeeper's Talent) applies to them and
  // "if an EFFECT would put" (Doubling Season) does not (CR 614.16); the "can't" check stays a backstop before them.
  if (plan.loyalty !== undefined && src && plan.loyalty > 0) {
    if (cantDo(g.s, 'haveCountersPut', src.id, undefined, 'loyalty')) throw new IllegalAction(`Loyalty counters can't be put on ${g.nameOf(src.id)}, so the cost of ${label} can't be paid.`, ['CR 606.4', 'CR 614.17b']);
    putCostCounters(g, player, src.id, 'loyalty', plan.loyalty); // FAST5X E21: the activating player puts them (CR 606.4, 122.6)
  }
  removals.forEach((part, i) => {
    let picked: ObjectId[] = [];
    if (isPickPart(part) && !isRandomPart(part)) picked = isSelfPart(part) ? [sourceId!] : choosePicks(g, player, sourceId, rest(i), [], 0, part as PickPart, label);
    payPart(g, player, sourceId, part, picked, label, paid, costKindOf(plan.spend), (plan.spend as { viaAlt?: string } | undefined)?.viaAlt);
  });
  // FAST5X E10, CR 701.67c: the player waterbent once for each waterbend cost paid, however it was paid ("whenever you waterbend", triggers/normalize.ts)
  for (let i = 0; i < (plan.waterbends ?? 0); i++) g.emit({ type: 'actionPerformed', verb: 'waterbend', actor: player });
  return paid;
}

/** Per payment run: the objects to choose for the cost parts of a mana ability the automatic payment activates, in the order they are asked (`choosePicks`). */
const PRESET_PICKS = runMap<ObjectId[][]>();
/** Per payment run: while a mana ability chosen by hand pays its own cost, whether the floating mana left would still pay the payment it was chosen for (`payMana`). */
const HELD_FOR_OUTER = runMap<(left: readonly ManaUnit[]) => boolean>();

/** Ask which objects pay a pick part (CR 118.3); only objects that leave a way to pay the rest are offered. */
function choosePicks(g: Game, player: PlayerId, sourceId: ObjectId | null, plan: CostPlan, chosen: ObjectId[][], index: number, part: PickPart, label: string): ObjectId[] {
  const count = pickCount(part);
  const options = pickOptions(g.s, player, sourceId, plan, index, chosen);
  if (options.length < count) throw new IllegalAction(`You can't pay all of the costs of ${label} at once.`, ['CR 118.3']);
  const threshold = isThresholdPart(part);
  if (!threshold && options.length === count) return [...options]; // no choice to make
  // the automatic payment activating a mana ability it planned (payMana): the objects chosen for it when the payment was checked, while they are still offered
  const preset = PRESET_PICKS.get(g)?.shift();
  if (!threshold && preset !== undefined && preset.length === count && preset.every((id) => options.includes(id))) {
    const forced = plan.other.map((_, i) => (i < index ? chosen[i] ?? [] : i === index ? preset : []));
    if (findAssignment(g.s, player, sourceId, plan, forced, true)) return [...preset];
  }
  const [what, rules] = pickPrompt(part);
  // edh-next-147 (CR 118.3): a threshold sacrifice states its total on the decision (`limit`), so a chooser (a bot too) can see how much power it must reach
  // (CR 118.3, 702.122a, 702.171a, 701.59a): so does every other part whose objects add up to a total of power or mana value: crew and saddle, collect evidence, "exile cards with
  // total mana value N or more", and an exact total. A total of mana symbols or of card types among them is not a sum of either, and states none.
  const stat = !threshold ? undefined
    : part.kind === 'sacrifice' && part.totalPower !== undefined ? 'power' as const
    : part.kind === 'tapPower' ? 'power' as const
    : part.kind === 'collectEvidence' || (part.kind === 'exileFrom' && (part.total !== undefined || part.mvTotal !== undefined)) ? 'manaValue' as const : undefined;
  const limit = stat !== undefined && threshold
    ? { limit: { stat, op: isExactPart(part) ? '==' as const : '>=' as const, value: thresholdOf(part), values: Object.fromEntries(options.map((id) => [id, valueOf(g.s, part, id)])) } } : {};
  const ids = g.choose({
    kind: 'chooseObjects', player, prompt: threshold ? `${what} to pay for ${label}.` : part.kind === 'putCounters' ? putCountersPrompt(part, count, label) : `${craftPrompt(part, count) ?? zoneCountPrompt(what, count) ?? `${what} ${count}${pickNounOf(part, what, count)}`} to pay for ${label}.`, options, min: count, max: threshold ? options.length : count, cancellable: true, rules, ...limit,
  }).ids;
  if (threshold && isExactPart(part)) {
    // std-costs-1 (CR 118.3, 107.3a): exactly the announced total mana value
    const total = ids.reduce((n, id) => n + valueOf(g.s, part, id), 0);
    if (total !== thresholdOf(part)) throw new IllegalAction(`Those permanents have total mana value ${total}; exactly ${thresholdOf(part)} is needed.`, rules);
  } else if (threshold) {
    const total = thresholdTotal(g.s, part, ids); // edh-d-100: a union of card types for `typesAmong`
    const what = part.kind === 'tapPower' || part.kind === 'sacrifice' ? 'creatures have total power' : part.kind === 'exileFrom' && part.typesAmong !== undefined ? 'cards have card types among them' : part.kind === 'exileFrom' && part.mvTotal !== undefined ? 'cards have total mana value' : part.kind === 'exileFrom' ? 'cards have mana symbols of that color' : 'cards have total mana value';
    if (total < thresholdOf(part)) throw new IllegalAction(`Those ${what} ${total}; ${thresholdOf(part)} or more is needed.`, rules);
  }
  if (part.kind === 'exileFrom' && part.shareCardType === true && !sharedCardType(g.s, ids)) throw new IllegalAction('Those choices do not share a card type.', ['CR 702.167a', 'CR 205.2a', 'CR 118.3']);
  const forced = plan.other.map((_, i) => (i < index ? chosen[i] ?? [] : i === index ? ids : []));
  if (!findAssignment(g.s, player, sourceId, plan, forced, true)) {
    throw new IllegalAction('With those choices the rest of the cost could not be paid (they use up mana sources or the same permanents).', ['CR 118.3', 'CR 601.2h']);
  }
  return ids;
}

/** The kind of object a bare-verb pick prompt asks for (" land", " creatures"), from the part's filter; empty when the filter names none (rules/cost.ts#filterNoun). */
/** "Choose a creature you control to put a -1/-1 counter on, to pay for Dawnhand Dissident's ability." (CR 118.3, 122.1) */
function putCountersPrompt(part: Extract<PickPart, { kind: 'putCounters' }>, count: number, label: string): string {
  const noun = filterNoun(part.filter, count) ?? (count === 1 ? 'permanent' : 'permanents');
  const which = count === 1 ? `${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}` : `${count} ${noun}`;
  return `Choose ${which} you control to put ${part.count === 1 ? 'a' : part.count} ${part.counter} counter${part.count === 1 ? '' : 's'} on, to pay for ${label}.`;
}

function pickNounOf(part: PickPart, what: string, count: number): string {
  if (what === 'Discard') return count === 1 ? ' card' : ' cards'; // "Discard 1 card to pay for Thrill of Possibility."
  if (!['Sacrifice', 'Tap', 'Untap', 'Exile', 'Return to your hand'].includes(what)) return ''; // (permanents; a card in a hand or graveyard is named by the zone's own words)
  const f = 'filter' in part ? (part.filter as ObjectFilter | undefined) : undefined;
  // an attacking creature ("Return an unblocked attacker you control to hand", ninjutsu, CR 702.49a, 509.1h): the combat words before the kind of object
  if (f?.attacking === true) {
    const rest = filterNoun({ ...f, attacking: undefined, blocked: undefined }, count);
    return rest === null ? '' : ` ${f.blocked === false ? 'unblocked ' : f.blocked === true ? 'blocked ' : ''}attacking ${rest}`;
  }
  // a tapped or untapped permanent ("returning a tapped creature you control", web-slinging, CR 702.188a): the state word before the kind of object
  if (f?.tapped !== undefined) {
    const rest = filterNoun({ ...f, tapped: undefined }, count) ?? eitherTypeNoun({ ...f, tapped: undefined }, count);
    return rest === null ? '' : ` ${f.tapped ? 'tapped' : 'untapped'} ${rest}`;
  }
  // "Sacrifice another creature" (Woe Strider): "other" before the kind of object
  if (f?.other === true) {
    const rest = filterNoun({ ...f, other: undefined }, count) ?? eitherTypeNoun({ ...f, other: undefined }, count);
    return rest === null ? '' : ` other ${rest}`;
  }
  const noun = filterNoun(f, count) ?? eitherTypeNoun(f, count);
  return noun === null ? '' : ` ${noun}`;
}

/** A filter of two card types and nothing else, as Deadly Dispute's "Sacrifice an artifact or creature": "artifact or creature", "artifacts and/or creatures". */
function eitherTypeNoun(f: ObjectFilter | undefined, count: number): string | null {
  if (f === undefined || f.types?.length !== 2) return null;
  if (Object.keys(f).some((k) => (f as Record<string, unknown>)[k] !== undefined && !['controller', 'types'].includes(k))) return null;
  const [a, b] = f.types.map((t) => t.toLowerCase());
  return count === 1 ? `${a} or ${b}` : `${a}s and/or ${b}s`;
}

/** Craft's pick prompt (CR 702.167a): the count, then the materials the card names ("Exile 1 Pirate from among permanents you control and/or cards in your graveyard"). */
/** CR 118.3, 702.138a: a cost that exiles cards from a zone says the number before the zone ("Exile 4 cards from your graveyard", escape), not after it. */
function zoneCountPrompt(what: string, count: number): string | null {
  const m = /^Exile (from (?:your \w+|a single graveyard|a graveyard))$/.exec(what);
  return m === null ? null : `Exile ${count} card${count === 1 ? '' : 's'} ${m[1]}`;
}

function craftPrompt(part: PickPart, count: number): string | null {
  if (part.kind !== 'exileFrom' || !part.orGraveyard) return null;
  const m = craftMaterials('filter' in part ? (part.filter as ObjectFilter | undefined) : undefined, String(count), count, part.shareCardType === true);
  return m === null ? null : `Exile ${m}`;
}

function pickPrompt(part: PickPart): [string, string[]] {
  switch (part.kind) {
    case 'discard': return ['Discard', ['CR 701.9', 'CR 118.3']];
    case 'sacrifice': return part.totalPower !== undefined ? [`Sacrifice creatures you control with total power ${part.totalPower} or more`, ['CR 701.21', 'CR 118.3', 'CR 208.1']] : ['Sacrifice', ['CR 701.21', 'CR 118.3']]; // edh-next-147: a threshold sacrifice
    case 'unattach': return ['Unattach', ['CR 701.3d', 'CR 118.3']]; // edh-top-15
    case 'returnToHand': return ['Return to your hand', ['CR 118.3']];
    case 'putIntoLibrary': return [part.zone === 'battlefield' ? `Put this permanent on the ${part.position} of its owner's library` : `Put this card from your ${part.zone} on the ${part.position} of your library`, ['CR 401.4', 'CR 118.3']]; // trek-9, edh-d-34
    case 'exileFrom':
      if (part.orGraveyard) return [part.shareCardType === true ? 'Exile from among permanents you control and/or cards in your graveyard that share a card type' : 'Exile from among permanents you control and/or cards in your graveyard', ['CR 702.167a', 'CR 118.3']]; // FAST5X E13
      if (part.total !== undefined) return [`Exile ${part.count} or more permanents you control with total mana value exactly ${part.total}`, ['CR 118.3', 'CR 107.3a']]; // std-costs-1
      if (part.symbolTotal !== undefined) return [`Exile cards from your graveyard with ${part.symbolTotal.atLeast} or more mana symbols of that color among their mana costs`, ['CR 118.3', 'CR 107.4']]; // std-cardcopy-7
      if (part.mvTotal !== undefined) return [`Exile cards from your graveyard with total mana value ${part.mvTotal.atLeast} or greater`, ['CR 118.3', 'CR 202.3']]; // edh-d-100
      if (part.typesAmong !== undefined) return [`Exile cards from your graveyard with ${part.typesAmong.atLeast} or more card types among them`, ['CR 118.3', 'CR 205.2a']]; // edh-d-100
      if (part.kind === 'exileFrom' && part.anyGraveyard === true) return [part.singleGraveyard === true ? 'Exile from a single graveyard' : 'Exile from a graveyard', ['CR 118.3', 'CR 404.1']]; // edh-d-107
      return [part.zone === 'battlefield' ? 'Exile' : `Exile from your ${part.zone}`, ['CR 118.3']];
    case 'tapUntapped': return ['Tap', ['CR 118.3']];
    case 'gainControl': return ['Gain control', ['CR 701.12', 'CR 118.3']]; // edh-k-14
    case 'untapTapped': return ['Untap', ['CR 701.26b', 'CR 118.3']]; // p2-cost-parts-1
    case 'moveCards': if (part.singleGraveyard === true) return ['Put from a single graveyard on the bottom of their owner\'s library', ['CR 404.1', 'CR 401.4', 'CR 118.3']]; /* edh-j-315 */ return [part.to === 'graveyard' ? `Put from ${part.from} into its owner's graveyard` : `Put from your ${part.from} on ${part.to === 'libraryBottom' ? 'the bottom' : 'top'} of your library`, ['CR 400.3', 'CR 401.4', 'CR 118.3']]; // edh-d-54
    case 'tapPower': return [`Tap untapped creatures with total power ${part.power} or more`, [part.as === 'saddle' ? 'CR 702.171a' : 'CR 702.122a', 'CR 118.3']];
    case 'collectEvidence': return [`Exile cards from your graveyard with total mana value ${part.amount} or more`, ['CR 701.59a', 'CR 118.3']];
    case 'reveal': return ['Reveal from your hand', ['CR 701.20a', 'CR 118.3']];
    case 'removeCounters': return [`Choose the permanent to remove ${part.count} ${part.counter === 'any' ? '' : `${part.counter} `}counter${part.count === 1 ? '' : 's'} from`, ['CR 118.3']];
    case 'putCounters': return [`Choose the permanent to put ${part.count} ${part.counter} counter${part.count === 1 ? '' : 's'} on`, ['CR 122.1', 'CR 118.3']];
    case 'behold': return [part.exile ? 'Behold and exile' : 'Behold', ['CR 701.4a', 'CR 118.3']];
    case 'chooseObject': return ['Choose', ['CR 601.2b', 'CR 118.3']]; // std-costs-2
  }
}

/** What the player may activate to pay mana now (CR 605.3a), for the payCost decision. */
export function describeManaSources(g: Game, player: PlayerId, exclude?: ReadonlySet<ObjectId>, spend?: SpendContext): PayCostDecision['manaSources'] {
  const out: PayCostDecision['manaSources'] = [];
  for (const src of manaSources(g.s, player, exclude, spend)) {
    for (const m of src.modes) {
      const produces = [...new Set(m.units.flat())] as ManaType[];
      // one entry per ability: "Add {U} or {C}{U}" is planned as one mode per production (rules/sources.ts), shown once with every type it can make
      const same = out.find((x) => x.objectId === src.objectId && x.abilityKey === m.key);
      if (same) { for (const t of produces) if (!same.produces.includes(t)) same.produces.push(t); delete same.adds; delete same.oneColor; continue; }
      out.push({ objectId: src.objectId, abilityKey: m.key, label: `${src.name}: ${withOwnName(m.info.def.text, src.name)}`, produces, ...(src.snow ? { snow: true as const } : {}), ...(m.units.length > 1 ? { adds: m.units.map((u) => [...new Set(u)] as ManaType[]) } : {}), ...(m.oneType === true && m.units.length > 1 ? { oneColor: true as const } : {}) });
    }
  }
  // FAST5X E5: the mana abilities with more costs (a mana cost, life, other permanents): the player may activate them too (CR 605.3a)
  const extra = extraManaModes(g.s, player, exclude, spend);
  // CR 107.4h, 205.4g: the mana of a snow permanent's ability with more costs (Arcum's Astrolabe's "{1}, {T}") pays {S} too
  const snowOf = (id: ObjectId): { snow?: true } => { const o = g.s.objects[id]; return o !== undefined && charsOfObject(g.s, o).supertypes.includes('Snow') ? { snow: true as const } : {}; };
  for (const c of extra.converters) {
    out.push({
      objectId: c.objectId, abilityKey: c.key, label: `${c.name}: ${withOwnName(c.info.def.text, c.name)}`, produces: [...new Set(c.units.flat())],
      ...(c.units.length > 1 ? { adds: c.units.map((u) => [...new Set(u)]) } : {}), ...(c.cost.length > 0 ? { manaCost: manaCostText(c.cost) } : {}),
      ...(c.oneType === true && c.units.length > 1 ? { oneColor: true as const } : {}), ...snowOf(c.objectId),
    });
  }
  for (const b of extra.byHand) out.push({ objectId: b.objectId, abilityKey: b.key, label: `${b.name}: ${withOwnName(b.info.def.text, b.name)}`, produces: b.produces, ...snowOf(b.objectId) });
  for (const a of outsideManaAbilities(g.s, player, spend)) if (!exclude?.has(a.objectId)) out.push({ objectId: a.objectId, abilityKey: a.key, label: `${a.name}: ${withOwnName(a.text, a.name)}`, produces: a.produces }); // a card in a hand or graveyard (CR 113.6m)
  return out;
}

interface ActivationPlan {
  objectId: ObjectId;
  key: string;
  colors: ManaType[];
}

/** Group the providers a solution uses into one activation per source object. */
function activationsOf(providers: Provider[], used: { providerId: number; type: ManaType }[]): ActivationPlan[] {
  const byObject = new Map<ObjectId, ActivationPlan>();
  for (const u of [...used].sort((a, b) => a.providerId - b.providerId)) {
    const pr = providers[u.providerId]!;
    if (!pr.source) continue;
    let a = byObject.get(pr.source.objectId);
    if (!a) {
      a = { objectId: pr.source.objectId, key: pr.source.keyFor[u.type]!, colors: pr.source.allOptions.map((o) => o[0]!) };
      byObject.set(pr.source.objectId, a);
    }
    a.colors[pr.source.unitIndex] = u.type;
    if (pr.source.oneType) a.colors = a.colors.map(() => u.type); // PAY1: "any one color": the unused units are that color too (CR 106.1b)
  }
  return [...byObject.values()];
}

/**
 * CR 601.2g-h: the automatic payment that spends the sources in `avoid` as little as possible among the payments as good as `plan`. As good: the same real
 * cost to the player (no more life, sacrifice, pain, creature or flexible source), leaving out the small preference for tapping the lands of the color the
 * player has most of and for keeping snow sources for a later {S} (rules/sources.ts#sourceCost, at most 3 each), which a source to avoid outweighs.
 */
function avoiding(plan: Solution, providers: Provider[], avoid: readonly ObjectId[] | undefined, preferSnow: boolean, solveWith: (ps: Provider[]) => Solution | null): Solution {
  if (!avoid || avoid.length === 0) return plan;
  const keep = new Set(avoid);
  if (!plan.used.some((u) => { const id = providers[u.providerId]!.source?.objectId; return id !== undefined && keep.has(id); })) return plan;
  // the same-color preference of each source that makes only one type, as buildProviders gave it
  const types = new Map<ObjectId, Set<ManaType>>();
  for (const pr of providers) if (pr.source) { const t = types.get(pr.source.objectId) ?? new Set<ManaType>(); for (const o of pr.options) t.add(o); types.set(pr.source.objectId, t); }
  const perType = new Map<ManaType, number>();
  for (const t of types.values()) if (t.size === 1) { const [only] = t; perType.set(only!, (perType.get(only!) ?? 0) + 1); }
  const lean = (id: ObjectId): number => { const t = types.get(id); if (!t || t.size !== 1) return 0; const [only] = t; return Math.min(Math.max((perType.get(only!) ?? 1) - 1, 0), 3); };
  const guess = (pr: Provider): number => lean(pr.source!.objectId) - (pr.snow && !preferSnow ? 3 : 0); // the snow source kept for a later {S}: a guess too (the caller avoids snow sources it wants kept)
  const real = providers.map((pr) => (pr.source ? { ...pr, cost: pr.cost + guess(pr), source: { ...pr.source, activationCost: pr.source.activationCost + guess(pr) } } : pr));
  const PENALTY = 3.5; // more than the same-color preference, less than any real difference (a creature: 5, flexibility: 10)
  const priced = providers.map((pr) => (pr.source && keep.has(pr.source.objectId) ? { ...pr, cost: pr.cost + PENALTY, source: { ...pr.source, activationCost: pr.source.activationCost + PENALTY } } : pr));
  const alt = solveWith(priced);
  if (!alt || alt.lifeSymbols.length > plan.lifeSymbols.length || trueCost(alt, real) > trueCost(plan, real)) return plan;
  return alt;
}

/** The colored symbols of a mana cost, by type (a hybrid symbol counts for each of its colors; {C} counts as a type of its own). */
function symbolTypes(cost: readonly ManaSymbol[] | null | undefined): Map<ManaType, number> {
  const own = new Map<ManaType, number>();
  for (const sym of cost ?? []) {
    const types = new Set<ManaType>(colorsOfSymbol(sym));
    if (sym.kind === 'colorless' || sym.kind === 'colorlessHybrid') types.add('C');
    for (const t of types) own.set(t, (own.get(t) ?? 0) + 1);
  }
  return own;
}

/**
 * The colored symbols of the mana costs of the cards in `player`'s hand, by color (a hybrid symbol counts for each of its colors), the card being paid for
 * left out: what the automatic payment keeps sources for (rules/solver.ts#SolveInput.keep), {C} included. The printed faces; a land face asks for nothing.
 * The cards the player may cast from elsewhere count too (CR 601.3): a card in their graveyard with a way to cast it from there (flashback, escape: the colors
 * of that cost; retrace, jump-start, another permission: its mana cost), and a card another permission lets them cast (exile, the top of the library).
 */
function handColors(s: GameState, player: PlayerId, spend: SpendContext | undefined, budget = Infinity): Map<ManaType, number> {
  const out = new Map<ManaType, number>();
  const paying = spend?.kind === 'spell' ? spend.id : undefined;
  const add = (most: ReadonlyMap<ManaType, number>): void => { for (const [t, n] of most) out.set(t, (out.get(t) ?? 0) + n); };
  // each castable face of the card (both halves of a split card, an adventure and its creature): the most it asks of each type
  const ofFaces = (id: ObjectId, cost: (face: CardDef['faces'][number], index: number) => readonly ManaSymbol[] | null | undefined): Map<ManaType, number> => {
    const o = s.objects[id];
    const def = o !== undefined ? s.defs[o.defId] : undefined;
    const most = new Map<ManaType, number>();
    (def?.faces ?? []).forEach((face, i) => {
      if (face.types.includes('Land')) return;
      const c = cost(face, i);
      if (manaValue((c ?? null) as ManaSymbol[] | null) > budget) return; // more mana than the player has left after this payment: nothing to keep a color for
      for (const [t, n] of symbolTypes(c)) most.set(t, Math.max(most.get(t) ?? 0, n));
    });
    return most;
  };
  for (const id of s.zones.hand[player] ?? []) if (id !== paying) add(ofFaces(id, (face) => face.manaCost));
  const elsewhere = new Set<ObjectId>();
  for (const id of s.zones.graveyard[player] ?? []) {
    const o = s.objects[id];
    const def = o !== undefined ? s.defs[o.defId] : undefined;
    if (id === paying || o === undefined || def === undefined || o.kind !== 'card' || def.stub) continue;
    // an alternative cost that casts it from the graveyard: the colors of that cost
    const fromGraveyard = (i: number): readonly ManaSymbol[] | undefined => {
      const alt = castOptionsOf(faceChars(def, i)).alternatives.find((a) => a.from === 'graveyard');
      return alt === undefined ? undefined : alt.cost.mana ?? [];
    };
    const alt = def.faces.map((_, i) => fromGraveyard(i));
    if (alt.some((c) => c !== undefined)) { add(ofFaces(id, (_face, i) => alt[i])); continue; }
    if (def.faces.some((_, i) => graveyardPermitUses(s, player, id, faceChars(def, i)).length > 0)) elsewhere.add(id);
  }
  for (const id of permittedObjects(s, player, false)) if (s.objects[id]?.zone !== 'hand' && s.objects[id]?.zone !== 'graveyard') elsewhere.add(id);
  for (const id of elsewhere) if (id !== paying) add(ofFaces(id, (face) => face.manaCost));
  return out;
}

/** The extra price of the permanent whose ability is being paid for as one of its sources (`payMana`): more than a creature that could attack (rules/sources.ts#sourceCost, 14), less than a pain land (40). */
const OWN_SOURCE_LAST = 30;

/**
 * The permanents of `player` that the spell or ability being paid for targets (CR 601.2c comes before 601.2g, 602.2b): the creature an Equipment is attached to,
 * the land an Aura animates, the creature a pump spell is cast on. The automatic payment taps them last, as it does the ability's own source: an animated land
 * equipped and then tapped for the equip cost could not attack.
 */
function ownTargetsOf(s: GameState, player: PlayerId, spend: SpendContext | undefined): Set<ObjectId> {
  const out = new Set<ObjectId>();
  if (spend === undefined || (spend.kind !== 'spell' && spend.kind !== 'ability') || (spend.kind === 'ability' && spend.mana === true)) return out;
  let paying: GameObject | undefined;
  if (spend.kind === 'spell') paying = s.objects[spend.id];
  else {
    for (let i = s.zones.stack.length - 1; i >= 0 && paying === undefined; i--) {
      const o = s.objects[s.zones.stack[i]!];
      if (o?.stack?.kind === 'activated' && o.stack.sourceId === spend.id && o.controller === player) paying = o;
    }
  }
  if (paying?.zone !== 'stack' || paying.stack === undefined) return out;
  for (const group of paying.stack.targets ?? []) {
    for (const t of group) {
      const o = t.kind === 'object' ? s.objects[t.id] : undefined;
      if (o?.zone === 'battlefield' && o.controller === player) out.add(o.id);
    }
  }
  return out;
}

/**
 * Pay the mana part. `exclude` are permanents another part of the cost will sacrifice (they can't be sacrificed twice);
 * `lifeReserved` is life the other parts will still pay (CR 119.4).
 */
function payMana(g: Game, player: PlayerId, given: ManaSymbol[], label: string, exclude: ReadonlySet<ObjectId>, lifeReserved: number, spend?: SpendContext, origin?: PayCostDecision['origin'], announcedX = false, restOk?: (t: GameState) => boolean, costChanges?: PayCostDecision['costChanges']): { spent: ManaUnit[]; life: number; phyrexian?: number } {
  const symbols = canonicalManaSymbols(given); // CMDF: "{2}{W}", not "{W}{2}" (the base cost then the commander tax, CR 903.8)
  const allows = spendAllows(g.s, player, spend);
  const p = g.player(player);
  const life = Math.max(0, lifeBudget(g.s, player, costKindOf(spend)) - lifeReserved);
  const sources = manaSources(g.s, player, exclude, spend);
  // the permanent whose own ability is being paid for (a man-land animating itself, Inkmoth Nexus) is used after the other sources, before a pain land, a
  // Treasure or anything sacrificed: tapped for its own cost, it could not attack or block (CR 506.3, 509.1a)
  const own = spend?.kind === 'ability' && spend.mana !== true ? spend.id : undefined;
  const targeted = ownTargetsOf(g.s, player, spend);
  const ownLast = (pr: Provider): Provider => (pr.source !== undefined && (pr.source.objectId === own || targeted.has(pr.source.objectId))
    ? { ...pr, cost: pr.cost + OWN_SOURCE_LAST, source: { ...pr.source, activationCost: pr.source.activationCost + OWN_SOURCE_LAST } }
    : pr);
  const allProviders = buildProviders(sources, p.manaPool, undefined, allows).map(ownLast);
  // CR 601.2g-h, 605.3a: the cost of a mana ability the player chose by hand for another payment (Opal Palace's {1}) is paid while that payment's mana floats:
  // the automatic payment spends none of that mana the other payment still needs (`HELD_FOR_OUTER`), it taps another source instead
  const held = spend?.kind === 'ability' && spend.mana === true ? HELD_FOR_OUTER.get(g) : undefined;
  const poolBefore = p.manaPool.length;
  const poolLeftOk = (sol: Solution, ps: Provider[]): boolean => {
    if (!held) return true;
    const used = new Set(sol.used.flatMap((u) => { const i = ps[u.providerId]?.poolIndex; return i === undefined ? [] : [i]; }));
    return held(p.manaPool.filter((_, i) => !used.has(i)));
  };
  const lifeFor = lifeForColors(g.s, player, spend); // edhc5 (CR 118.1): K'rrik; the Defilers
  const opts = { ...spendOptions(spend, staticAnyColorEverywhere(g.s, player), staticSpendAsColors(g.s, player), staticSpendColorlessOnly(g.s, player)), ...(lifeFor ? { lifeFor } : {}) }; // edh-mana-keywords-4: the player's "spend mana as though it were mana of any color"; FAST5X E29 (CR 609.4b): "mana of any type can be spent to cast that spell"; std-rx32: "... of any color"
  const anyType = opts.anyType === true || opts.anyColor === true || opts.anyColorWith !== undefined || opts.anyColorSnow === true || opts.spendAs !== undefined || opts.colorlessExcept !== undefined; // edh-next-140; edh-e-51; edh-j-406
  // which sources pay, never whether they can: the colors the player's other cards ask for are kept for them; for the cards the mana left after this
  // payment could still cast (one unit per untapped source at most and the floating mana, less this cost's mana value) when they ask for any, else for all
  const unitsLeft = sources.reduce((n, x) => n + Math.max(0, ...x.modes.map((m) => m.units.length)), p.manaPool.length) - manaValue(symbols);
  const castable = handColors(g.s, player, spend, unitsLeft);
  const keep = castable.size > 0 ? castable : handColors(g.s, player, spend);
  const providers = ((): Provider[] => {
    if (!held || p.manaPool.length === 0) return allProviders;
    const trial = solveBest({ symbols, providers: allProviders, life, ...opts, keep });
    if (trial !== null && poolLeftOk(trial, allProviders)) return allProviders;
    const fresh = buildProviders(sources, p.manaPool, new Set<number>(), allows).map(ownLast);
    return solveBest({ symbols, providers: fresh, life, ...opts, keep }) !== null ? fresh : allProviders;
  })();
  // the automatic payment never takes its player to 0 life or less with pain (pain lands, City of Brass's trigger) or Phyrexian life while a payment that
  // does not exists; when none does, the player pays by hand (CR 104.3b, 119.4; the choice of sources is the player's, CR 601.2g-h)
  const byId = new Map(sources.map((x) => [x.objectId, x]));
  const harmOfPlan = (sol: Solution, ps: Provider[], byIdNow: ReadonlyMap<ObjectId, ManaSource> = byId): number => {
    const seen = new Set<ObjectId>();
    let n = 2 * sol.lifeSymbols.length;
    for (const u of sol.used) {
      const id = ps[u.providerId]!.source?.objectId;
      if (id === undefined || seen.has(id)) continue;
      seen.add(id);
      const src = byIdNow.get(id);
      if (src) n += harmOf(src, ps[u.providerId]!.source!.keyFor[u.type] ?? '');
    }
    return n;
  };
  const lifeLeft = p.life - lifeReserved;
  const lethal = (sol: Solution, ps: Provider[] = providers): boolean => { const h = harmOfPlan(sol, ps); return h > 0 && lifeLeft - h <= 0; };
  // the providers without the mana that hurts its controller (a pain land's colored mana, Ancient Tomb, City of Brass): the same indices, a hurting unit banned
  const painlessOf = (ps: Provider[], byIdNow: ReadonlyMap<ObjectId, ManaSource> = byId): Provider[] => ps.map((pr) => {
    const src = pr.source ? byIdNow.get(pr.source.objectId) : undefined;
    if (!src || !pr.source) return pr;
    const options = pr.options.filter((t) => harmOf(src, pr.source!.keyFor[t] ?? '') === 0);
    return options.length === pr.options.length ? pr : options.length === 0 ? { ...pr, cost: 1e7 } : { ...pr, options };
  });
  // the permanents a plan sacrifices for their mana (Lotus Petal, a Treasure)
  const sacrificesOf = (sol: Solution, ps: Provider[], byIdNow: ReadonlyMap<ObjectId, ManaSource>): number => {
    const seen = new Set<ObjectId>();
    for (const u of sol.used) {
      const pr = ps[u.providerId]!.source;
      if (pr === undefined || seen.has(pr.objectId)) continue;
      const key = pr.keyFor[u.type];
      if (byIdNow.get(pr.objectId)?.modes.some((m) => m.key === key && m.sacrifices)) seen.add(pr.objectId);
    }
    return seen.size;
  };
  // the names of the permanents a plan sacrifices for their mana, for the payment prompt (CR 605.3a: a Treasure's cost is paid as auto pay activates it)
  const sacrificedNames = (sol: Solution, ps: Provider[]): string[] => {
    const names: string[] = [];
    const seen = new Set<ObjectId>();
    for (const u of sol.used) {
      const pr = ps[u.providerId]!.source;
      if (pr === undefined || seen.has(pr.objectId)) continue;
      const src = byId.get(pr.objectId);
      if (src?.modes.some((m) => m.key === pr.keyFor[u.type] && m.sacrifices)) { seen.add(pr.objectId); names.push(src.name); }
    }
    return names;
  };
  // CR 601.2g-h: the automatic payment spends mana that hurts only when painless mana can't pay as well (with no more life paid for Phyrexian symbols and no
  // more permanents sacrificed: a Treasure is not worth a point of life);
  // the pricing of the solver alone can't say it: one Ancient Tomb is fewer sources than two Islands, and a pain land's colored mana pays generic mana as its {C}
  const painFirst = (ps: Provider[], solveWith: (qs: Provider[]) => Solution | null, byIdNow?: ReadonlyMap<ObjectId, ManaSource>): { plan: Solution | null; ps: Provider[] } => {
    const now = byIdNow ?? byId;
    const full = solveWith(ps);
    if (full === null || harmOfPlan(full, ps, now) - 2 * full.lifeSymbols.length === 0) return { plan: full, ps };
    const calm = painlessOf(ps, now);
    const quiet = solveWith(calm);
    return quiet !== null && quiet.lifeSymbols.length <= full.lifeSymbols.length && sacrificesOf(quiet, calm, now) <= sacrificesOf(full, ps, now) ? { plan: quiet, ps: calm } : { plan: full, ps };
  };
  const first = painFirst(providers, (ps) => solveBest({ symbols, providers: ps, life, ...opts, keep }));
  let plan = first.plan;
  let planProviders = first.ps;
  let unsafe = false;
  if (plan !== null && lethal(plan)) {
    const painless = painlessOf(providers);
    const safe = solveBest({ symbols, providers: painless, life, ...opts, keep, forceLife: new Set<number>() });
    if (safe !== null && !lethal(safe, painless)) { plan = safe; planProviders = painless; }
    else unsafe = true;
  }
  // FAST5X E5 (CR 605.3a): only when the ordinary sources can't pay, a payment that also activates filter abilities (rules/convert.ts)
  const converters = extraManaModes(g.s, player, exclude, spend).converters;
  const convPlan: ConverterPlan | null = plan === null && converters.length > 0 ? solveWithConverters({ symbols, sources, pool: p.manaPool, converters, life, allows, ...opts }) : null;
  // CR 601.2g, 605.3a: when neither pays, the mana abilities the planner leaves to the player may be activated first (rules/mana-pre.ts), as the legality check counted them
  const pre = plan === null && convPlan === null
    ? preActivation(g.s, player, exclude, (t) => lifeBudget(t, player, costKindOf(spend)) >= lifeReserved && plannedManaPays(t, player, symbols, spend, lifeReserved, exclude, null) && (restOk?.(t) ?? true), spend, symbols.flatMap(colorsOfSymbol))
    : null;
  const lifeSymbols = symbols.flatMap((sym, i) => (lifeColorOf(sym, lifeFor) !== null ? [i] : [])); // edhc5: the symbols the player may pay with life by choice
  const onlyWay = plan !== null && converters.length === 0 && !announcedX && !anyType && hasOnlyOneWayToPay(symbols, sources, p.manaPool, allows) && lifeSymbols.length === 0;
  const text = manaCostText(symbols);
  // CR 609.4b: a payment that may spend mana of any type (Gonti, Lord of Luxury) or as though it were of any color says so, as the sources offered then pay symbols they don't produce
  const typed = symbols.some((sym) => sym.kind !== 'generic' && sym.kind !== 'variable');
  const spendNote = !typed ? '' : opts.anyType === true ? ' Mana of any type can be spent.' : opts.anyColor === true ? ' Mana can be spent as though it were mana of any color.' : '';
  const offered = describeManaSources(g, player, exclude, spend);
  const unusable = unusableManaSources(g.s, player, spend, exclude); // CR 106.6, 609.4: the sources the player sees that can't pay for this
  const unusablePool = p.manaPool.flatMap((u, i) => ((u.restriction && !allows(u.restriction, u.sourceId)) || (allows.sourceOk && !allows.sourceOk(u.sourceId)) ? [i] : [])); // CR 106.6, 609.4: floating mana that can't pay for this
  // CR 601.2g-h, 119.4: the life the automatic payment costs its player: a pain land's or Ancient Tomb's damage, a "Becomes tapped" trigger's (City of Brass), a
  // "Pay 1 life" in a mana ability's cost (Mana Confluence, a horizon land); by source, so the prompt can say it before the player chooses Auto pay
  const autoLife = ((): { amount: number; sources: string[] } | null => {
    const hurt = new Map<string, number>();
    const add = (name: string, n: number): void => { if (n > 0) hurt.set(name, (hurt.get(name) ?? 0) + n); };
    const ownLife = (def: { cost: { other?: readonly { kind: string; amount?: unknown }[] }; effect: { steps: readonly unknown[] } }): number =>
      (def.cost.other ?? []).reduce((n, part) => n + (part.kind === 'payLife' ? (typeof part.amount === 'number' ? part.amount : 1) : 0), 0) + selfHarm(def.effect.steps);
    const fromSolution = (sol: Solution, ps: Provider[]): void => {
      const seen = new Set<ObjectId>();
      for (const u of sol.used) {
        const pr = ps[u.providerId]?.source;
        if (pr === undefined || seen.has(pr.objectId)) continue;
        seen.add(pr.objectId);
        const src = byId.get(pr.objectId);
        if (src) add(src.name, harmOf(src, pr.keyFor[u.type] ?? ''));
      }
    };
    if (plan !== null && !unsafe) fromSolution(plan, planProviders);
    else if (plan === null && convPlan !== null) {
      fromSolution(convPlan.solution, convPlan.providers);
      for (const c of convPlan.converters) add(c.converter.name, ownLife(c.converter.info.def));
    } else if (plan === null && pre !== null) {
      for (const st of pre) { const ab = findAbility(g.s, st.objectId, st.key); if (ab?.def.kind === 'activated') add(g.nameOf(st.objectId), ownLife(ab.def)); }
    }
    const amount = [...hurt.values()].reduce((a, b) => a + b, 0);
    return amount > 0 ? { amount, sources: [...hurt.keys()] } : null;
  })();
  // CR 605.3a: what the activations made first sacrifice as their costs (Gilded Goose's Food), named like a Treasure the plan sacrifices
  const preSacrifices = plan === null && convPlan === null && pre !== null ? preSacrificed(g.s, player, pre, exclude) : [];
  // CR 601.2g-h: the sources the automatic payment would use, by name, one per permanent, so the prompt can show them before the player picks Auto pay
  const usedNames = (sol: Solution, ps: Provider[]): string[] => {
    const seen = new Set<ObjectId>();
    const names: string[] = [];
    for (const u of sol.used) {
      const pr = ps[u.providerId]?.source;
      if (pr === undefined || seen.has(pr.objectId)) continue;
      seen.add(pr.objectId);
      names.push(byId.get(pr.objectId)?.name ?? g.nameOf(pr.objectId));
    }
    return names;
  };
  const autoTaps = plan !== null && !unsafe ? usedNames(plan, planProviders) : plan === null && convPlan !== null ? usedNames(convPlan.solution, convPlan.providers) : [];
  const ans = g.choose({
    kind: 'payCost',
    player,
    prompt: `Pay ${text} for ${label}.${spendNote}`,
    costText: text,
    manaSources: offered,
    autoPayable: (plan !== null && !unsafe) || convPlan !== null || pre !== null,
    ...(plan !== null && unsafe && convPlan === null && pre === null ? { autoLethal: true as const } : {}),
    ...(onlyWay ? { onlyWay: true as const } : {}),
    ...(plan !== null && !unsafe && sacrificedNames(plan, planProviders).length > 0 ? { autoSacrifices: sacrificedNames(plan, planProviders) } : {}),
    ...(preSacrifices.length > 0 ? { autoSacrifices: preSacrifices } : {}),
    ...(lifeSymbols.length > 0 ? { lifeSymbols } : {}),
    ...(life < 2 && symbols.some((sym, i) => isPhyrexian(sym) || lifeSymbols.includes(i)) ? { noLifePayment: true as const } : {}),
    ...(origin !== undefined ? { origin } : {}),
    ...(costChanges !== undefined && costChanges.length > 0 ? { costChanges } : {}),
    ...(unusable.length > 0 ? { unusableSources: unusable.map((u) => ({ objectId: u.objectId, name: u.name, why: u.why })) } : {}),
    ...(unusablePool.length > 0 ? { unusablePool } : {}),
    ...(autoLife !== null ? { autoLife } : {}),
    ...(autoTaps.length > 0 ? { autoTaps } : {}),
    cancellable: true,
    rules: ['CR 601.2g', 'CR 601.2h'],
  });

  let forceLife: Set<number>;
  if (ans.auto && !plan && !convPlan && pre) {
    // the same activations the check found, in order, then the payment the planner makes from what they left
    for (const st of pre) {
      if (st.picks) PRESET_PICKS.set(g, st.picks.map((ids) => [...ids])); // the objects its cost parts chose when the payment was checked, so nothing is asked again
      try {
        activateManaAbility(g, player, st.objectId, st.key, { ...(st.color !== undefined ? { color: st.color } : {}), ...(st.x !== undefined ? { x: st.x } : {}), ...(st.colors !== undefined ? { colors: st.colors } : {}) });
      } finally {
        PRESET_PICKS.delete(g);
      }
    }
    const lifeNow = Math.max(0, lifeBudget(g.s, player, costKindOf(spend)) - lifeReserved);
    const sourcesNow = manaSources(g.s, player, exclude, spend);
    const providersNow = buildProviders(sourcesNow, p.manaPool, undefined, spendAllows(g.s, player, spend));
    const after = painFirst(providersNow, (ps) => solveBest({ symbols, providers: ps, life: lifeNow, ...opts, keep }), new Map(sourcesNow.map((x) => [x.objectId, x]))).plan;
    if (after) {
      for (const a of activationsOf(providersNow, after.used)) activateManaAbility(g, player, a.objectId, a.key, { colors: a.colors });
      forceLife = new Set(after.lifeSymbols);
    } else {
      const conv = solveWithConverters({ symbols, sources: sourcesNow, pool: p.manaPool, converters: extraManaModes(g.s, player, exclude, spend).converters, life: lifeNow, allows: spendAllows(g.s, player, spend), ...opts });
      if (!conv) throw new IllegalAction(`You can't pay ${text}.`, ['CR 601.2h', 'CR 118.3']);
      const filterIds = new Set(conv.converters.map((c) => c.converter.objectId));
      const acts = activationsOf(conv.providers, conv.solution.used);
      for (const a of acts) if (!filterIds.has(a.objectId)) activateManaAbility(g, player, a.objectId, a.key, { colors: a.colors });
      for (const { converter, symbols: own } of conv.converters) {
        const a = acts.find((x) => x.objectId === converter.objectId)!;
        activateManaAbility(g, player, converter.objectId, converter.key, { colors: a.colors, payWith: payWithOf(conv, own) });
      }
      forceLife = new Set(conv.solution.lifeSymbols.filter((i) => i < symbols.length));
    }
  } else if (ans.auto && !plan && convPlan) {
    // FAST5X E5: the ordinary sources first (their mana pays the filter abilities' costs and part of this one), then each filter ability in turn, paying its
    // cost with the types the plan gave it (CR 605.3a, 601.2g-h); every filter ability's mana is for this cost only (rules/convert.ts)
    const filterIds = new Set(convPlan.converters.map((c) => c.converter.objectId));
    const acts = activationsOf(convPlan.providers, convPlan.solution.used);
    for (const a of acts) if (!filterIds.has(a.objectId)) activateManaAbility(g, player, a.objectId, a.key, { colors: a.colors });
    for (const { converter, symbols: own } of convPlan.converters) {
      const a = acts.find((x) => x.objectId === converter.objectId)!;
      activateManaAbility(g, player, converter.objectId, converter.key, { colors: a.colors, payWith: payWithOf(convPlan, own) });
    }
    forceLife = new Set(convPlan.solution.lifeSymbols.filter((i) => i < symbols.length));
  } else if (ans.auto) {
    if (!plan) throw new IllegalAction(`You can't pay ${text}.`, ['CR 601.2h', 'CR 118.3']);
    if (unsafe) throw new IllegalAction(`Every way to pay ${text} automatically would cost your last life; choose the mana by hand.`, ['CR 601.2h', 'CR 119.4', 'CR 104.3b']);
    const picked = avoiding(plan, planProviders, ans.avoid, allows.preferSnow === true, (ps) => solveBest({ symbols, providers: ps, life, ...opts, keep }));
    const chosen = lethal(picked) ? plan : picked; // a source to avoid is not worth the last life
    for (const a of activationsOf(providers, chosen.used)) activateManaAbility(g, player, a.objectId, a.key, { colors: a.colors });
    forceLife = new Set(chosen.lifeSymbols);
  } else {
    // CR 601.2g-h, 605.3a: the chosen sources without a mana cost of their own make their mana first; an ability with one (a filter land) comes after them, its own
    // cost then paid from what is left (as the automatic payer does), and only once the chosen mana can still pay this cost (`byHandCanPay`)
    const costed = (a: (typeof ans.activations)[number]): boolean => offered.some((m) => m.objectId === a.objectId && m.abilityKey === a.abilityKey && m.manaCost !== undefined);
    const later: (typeof ans.activations)[number][] = [];
    for (const a of ans.activations) {
      // CR 400.2, 401.2, 402.3: an answer naming an object the player can't see (a card in a hidden zone, another player's face-down permanent, an id that
      // names nothing) gets one error that says nothing about it, before its name, zone or abilities are read (as the activate action, actions/activate.ts)
      const src = g.maybeObj(a.objectId);
      if (!src || !canSee(g.s, src, player)) throw new IllegalAction(HIDDEN_MANA_SOURCE, ['CR 605.3', 'CR 400.2']);
      if (exclude.has(a.objectId)) throw new IllegalAction(`${g.nameOf(a.objectId)} is needed to pay another part of this cost, so it can't make mana.`, ['CR 118.3']);
      // edh-k-42 (CR 605.3, 609.4; Word of Command): a payment that may take mana only from some sources (landsOnly, a spell's "spend mana only from ...") activates no mana ability of another one
      if (allows.sourceOk !== undefined && !allows.sourceOk(a.objectId)) throw new IllegalAction(`${g.nameOf(a.objectId)} can't make mana for this payment.`, ['CR 605.3', 'CR 609.4']);
      // edh-mana-keywords-2 (CR 602.5e, 605.3a): "Activate only as an instant." can't be activated while a cost is being paid (no one could cast an instant now)
      const named = findAbility(g.s, a.objectId, a.abilityKey);
      if (named?.def.kind === 'activated' && named.def.instantSpeed === true) throw new IllegalAction(`${g.nameOf(a.objectId)}'s mana ability can be activated only as an instant, so it can't be used to pay a cost.`, ['CR 602.5e', 'CR 605.3a']);
      // CR 106.1: a type named for each mana must be one the ability was offered as making (more types than its mana are not ignored)
      const unmade = a.colors?.find((t) => !offered.some((m) => m.objectId === a.objectId && m.abilityKey === a.abilityKey && m.produces.includes(t)));
      if (unmade !== undefined) throw new IllegalAction(`${g.nameOf(a.objectId)} can't produce {${unmade}} with that ability.`, ['CR 106.1b']);
      // CR 106.1, 605.3a: a type for each mana the activation adds ("Add {W}{W}, {W}{B}, or {B}{B}" with [W, B]), else one for all of them
      if (costed(a)) later.push(a);
      else activateManaAbility(g, player, a.objectId, a.abilityKey, { ...(a.color ? { color: a.color } : {}), ...(a.colors && a.colors.length > 0 ? { colors: a.colors } : {}) });
    }
    if (later.length > 0 && !ans.spendPool) {
      // the most the chosen sources can leave in the pool: the pool now and the mana each ability with a cost adds, its cost not taken out; a selection that can't pay
      // even so is refused here, before any of those abilities asks for its own cost. An ability whose mana isn't named (no types given) can't be counted: no check.
      const adds = later.map((a) => a.colors && a.colors.length > 0 ? a.colors : null);
      if (adds.every((t) => t !== null)) {
        const most = [...p.manaPool, ...adds.flat().map((type) => ({ type: type! }))];
        const forced = new Set((ans.lifeForPhyrexian ?? []).filter((i) => symbols[i] !== undefined));
        if (!solve({ symbols, providers: buildProviders([], most, undefined, allows), life, forceLife: forced, ...opts })) {
          throw new IllegalAction(`The mana of the chosen sources (${most.map((u) => `{${u.type}}`).join('')}) doesn't pay ${text}.`, ['CR 601.2h', 'CR 118.3']);
        }
      }
    }
    for (let i = 0; i < later.length; i++) {
      const a = later[i]!;
      const how = { ...(a.color ? { color: a.color } : {}), ...(a.colors && a.colors.length > 0 ? { colors: a.colors } : {}) };
      const ownAbility = findAbility(g.s, a.objectId, a.abilityKey);
      const ownCost = ownAbility?.def.kind === 'activated' ? ownAbility.def.cost.mana ?? [] : [];
      // one type given for all the mana of an activation ("Add {W}{W}, {W}{B}, or {B}{B}" with W) is that type once for each mana it adds
      const unitsOf = (x: (typeof later)[number]): number => offered.find((m) => m.objectId === x.objectId && m.abilityKey === x.abilityKey)?.adds?.length ?? 1;
      const outputs = later.slice(i).map((x) => (x.colors && x.colors.length > 0 ? x.colors : x.color !== undefined ? Array<ManaType>(unitsOf(x)).fill(x.color) : null));
      if (!ans.spendPool && ownCost.length > 0 && !ownCost.some((sym) => sym.kind === 'variable') && outputs.every((t) => t !== null) && p.manaPool.length > 0) {
        // CR 601.2g-h, 605.3a: the filter ability's own cost comes from the floating mana only when what is left of it (with the mana the filter abilities add)
        // still pays this cost; when all of it is needed here (two Swamps' {B}{B} and a filter land's {R}{R} for {B}{B}{R}{R}), the floating mana is set aside
        // while the filter's cost is paid, so its payment does not spend the mana the player chose for this cost
        const split = poolSplitFor(p.manaPool, ownCost, symbols, outputs.flat() as ManaType[], allows, life, opts);
        if (split !== null) {
          activateManaAbility(g, player, a.objectId, a.abilityKey, { ...how, payWith: split });
          continue;
        }
        const reserved = p.manaPool.splice(0, p.manaPool.length);
        try {
          activateManaAbility(g, player, a.objectId, a.abilityKey, how);
        } finally {
          p.manaPool.unshift(...reserved);
        }
        continue;
      }
      // while this ability's own cost is paid, the floating mana the payment still needs is held for it (with the mana this ability and the later ones add)
      const forced = new Set((ans.lifeForPhyrexian ?? []).filter((n) => symbols[n] !== undefined));
      if (outputs.every((t) => t !== null)) HELD_FOR_OUTER.set(g, (left) => solve({ symbols, providers: buildProviders([], [...left, ...outputs.flat().map((type) => ({ type: type! }))], undefined, allows), life, forceLife: forced, ...opts }) !== null);
      try {
        activateManaAbility(g, player, a.objectId, a.abilityKey, how);
      } finally {
        HELD_FOR_OUTER.delete(g);
      }
    }
    forceLife = new Set(ans.lifeForPhyrexian ?? []);
    for (const i of forceLife) {
      const sym = symbols[i];
      if (!sym || (!isPhyrexian(sym) && lifeColorOf(sym, lifeFor) === null)) throw new IllegalAction(`Symbol number ${i + 1} of ${text} is not a Phyrexian mana symbol, so it can't be paid with life.`, ['CR 107.4f']);
    }
    // CR 119.4, 119.8: 2 life for each symbol chosen, which the player must be able to pay (none at all under "can't pay life", Platinum Emperion)
    if (forceLife.size > 0 && 2 * forceLife.size > life) {
      const why = life === 0 && p.life - lifeReserved > 0 ? 'an effect says you can\'t pay life' : `you can pay at most ${life} life now`;
      throw new IllegalAction(`You can't pay ${2 * forceLife.size} life for ${text}: ${why}. Pay ${forceLife.size === 1 ? 'that symbol' : 'those symbols'} with mana.`, ['CR 119.4', 'CR 119.8']);
    }
  }

  // Match the pool against the symbols; the player may name the pool units to spend (CR 601.2h), otherwise the engine picks.
  const only = !ans.auto && ans.spendPool ? new Set(ans.spendPool) : undefined;
  if (only) for (const i of only) if (i >= p.manaPool.length) throw new IllegalAction(`There is no mana number ${i + 1} in your pool.`, ['CR 601.2h']);
  let poolProviders = buildProviders([], p.manaPool, only, allows);
  let sol = solve({ symbols, providers: poolProviders, life, forceLife, ...opts });
  if (sol && held && !only && !poolLeftOk(sol, poolProviders)) {
    // the mana this payment made itself pays it first, so the floating mana of the other payment stays for it (HELD_FOR_OUTER)
    const madeNow = new Set(p.manaPool.map((_, i) => i).filter((i) => i >= poolBefore));
    const ownProviders = buildProviders([], p.manaPool, madeNow, allows);
    const ownSol = solve({ symbols, providers: ownProviders, life, forceLife, ...opts });
    if (ownSol && poolLeftOk(ownSol, ownProviders)) { poolProviders = ownProviders; sol = ownSol; }
  }
  if (!sol) {
    const have = p.manaPool.length ? p.manaPool.map((u) => `{${u.type}}`).join('') : 'no mana';
    // by hand, the pool holds the mana of the sources the player chose (activated for this payment; undone with the refused action) and any mana floating before
    if (!ans.auto && ans.activations.length === 0 && p.manaPool.length === 0) throw new IllegalAction(`No source was chosen to pay ${text}.`, ['CR 601.2h', 'CR 118.3']);
    const what = !ans.auto && ans.activations.length > 0 ? `The mana of the chosen sources (${have}) doesn't` : `The mana in your pool (${have}) doesn't`;
    throw new IllegalAction(`${what} pay ${text}.`, ['CR 601.2h', 'CR 118.3']);
  }
  const spent: ManaUnit[] = [];
  const poolIdx = sol.used.map((u) => poolProviders[u.providerId]!.poolIndex!).sort((a, b) => b - a);
  const forXIdx = new Set<number>();
  for (const u of sol.used) { const sym = symbols[u.symbol]; if (sym && (sym.kind === 'colored' || sym.kind === 'hybrid') && sym.xOnly === true) forXIdx.add(poolProviders[u.providerId]!.poolIndex!); } // edh-j-351 (CR 107.3a, 601.2h; Soul Burn): the mana paid for the X of "Spend only ... mana on X"
  for (const i of poolIdx) { const [u] = p.manaPool.splice(i, 1); spent.unshift(forXIdx.has(i) ? { ...u!, forX: true } : u!); }
  let paidLife = 0;
  for (const i of sol.lifeSymbols) {
    if (!payLife(g, player, 2, `paying ${manaCostText([symbols[i]!])} with life for ${label}`, ['CR 107.4f', 'CR 119.4'], costKindOf(spend))) throw new IllegalAction(`You can't pay 2 life for ${manaCostText([symbols[i]!])}.`, ['CR 119.4', 'CR 119.8']);
    paidLife += 2;
  }
  const shown = spent.length && !(paidLife === 0 && spentIsCost(text, spent)); // "pays {W}." when the mana spent is the cost itself
  if (paidLife === 0 && foldPaymentIntoTaps(g, player, text, spent.map((u) => u.type))) return { spent, life: paidLife, phyrexian: sol.lifeSymbols.filter((i) => isPhyrexian(symbols[i]!)).length };
  g.log(`${p.name} pays ${text}${shown ? ` with ${spent.map((u) => `{${u.type}}`).join('')}${paidLife ? ` and ${paidLife} life` : ''}` : paidLife ? ` with ${paidLife} life` : ''}.`, { rules: ['CR 601.2h'], level: 'info' });
  return { spent, life: paidLife, phyrexian: sol.lifeSymbols.filter((i) => isPhyrexian(symbols[i]!)).length };
}

/**
 * FAST5X E5: pay a mana cost with mana already in the pool, of exactly the given types, without asking (CR 601.2h: the player, here the automatic payer that
 * planned the payment, chooses the mana spent). Each type takes the first unit of that type without a spending restriction, preferring mana that is not snow
 * (a snow unit may be planned for a {S} of the cost being paid, CR 107.4h). Used for the cost of a filter ability (`PayOptions.fromPool`).
 */
/**
 * The types of floating mana that pay a filter ability's own cost (`ownCost`) while the rest of the pool, with the mana the filter abilities still to be
 * activated add (`added`), pays `symbols`; null when no such units exist. Tries the pool's units a few at a time (a filter cost is one or two symbols).
 */
function poolSplitFor(pool: readonly ManaUnit[], ownCost: readonly ManaSymbol[], symbols: readonly ManaSymbol[], added: readonly ManaType[], allows: ReturnType<typeof spendAllows>, life: number, opts: Partial<Parameters<typeof solve>[0]>): ManaType[] | null {
  const k = ownCost.length;
  if (k > 3 || pool.length > 12) return null;
  const pick = (from: number, chosen: number[]): ManaType[] | null => {
    if (chosen.length === k) {
      const units = chosen.map((i) => pool[i]!);
      if (!solve({ symbols: [...ownCost], providers: buildProviders([], units, undefined, allows), life: 0 })) return null;
      const rest = [...pool.filter((_, i) => !chosen.includes(i)), ...added.map((type) => ({ type }) as ManaUnit)];
      return solve({ ...opts, symbols: [...symbols], providers: buildProviders([], rest, undefined, allows), life }) ? units.map((u) => u.type) : null;
    }
    for (let i = from; i < pool.length; i++) {
      const r = pick(i + 1, [...chosen, i]);
      if (r) return r;
    }
    return null;
  };
  return pick(0, []);
}

function payFromPool(g: Game, player: PlayerId, given: ManaSymbol[], label: string, types: readonly ManaType[], spend?: SpendContext): { spent: ManaUnit[]; life: number; phyrexian?: number } {
  const symbols = canonicalManaSymbols(given); // CMDF: in the order a mana cost is written
  const p = g.player(player);
  const text = manaCostText(symbols);
  const picked = new Set<number>();
  for (const t of types) {
    const fits = (snow: boolean): number => p.manaPool.findIndex((u, i) => !picked.has(i) && u.type === t && u.restriction === undefined && (u.snow === true) === snow);
    const i = fits(false) >= 0 ? fits(false) : fits(true);
    if (i < 0) throw new IllegalAction(`There is no {${t}} in your pool to pay ${text} for ${label}.`, ['CR 601.2h', 'CR 118.3']);
    picked.add(i);
  }
  const allows = spendAllows(g.s, player, spend);
  const providers = buildProviders([], p.manaPool, picked, allows);
  const sol = solve({ symbols, providers, life: 0, forceLife: new Set(), ...spendOptions(spend) }); // CR 609.4b: "as though it were mana of any color" for this ability's cost
  if (!sol) throw new IllegalAction(`That mana doesn't pay ${text} for ${label}.`, ['CR 601.2h', 'CR 118.3']);
  const spent: ManaUnit[] = [];
  for (const i of sol.used.map((u) => providers[u.providerId]!.poolIndex!).sort((a, b) => b - a)) spent.unshift(...p.manaPool.splice(i, 1));
  g.log(`${p.name} pays ${text}${spentIsCost(text, spent) ? '' : ` with ${spent.map((u) => `{${u.type}}`).join('')}`}.`, { rules: ['CR 601.2h'], level: 'info' });
  return { spent, life: 0 };
}

/**
 * FAST5X E5 (CR 605.3a, 602.2b, 118.3): the cost rules of a mana ability whose cost is more than {T}, {Q} and "Sacrifice ~" (rules/mana.ts#ManaCostRules): its
 * cost is built and paid as any activated ability's, the mana for the ability itself (restricted mana pays only if it allows that ability, CR 106.6).
 */
function manaAbilityPlan(sourceId: ObjectId, cost: Parameters<typeof planFromCostDef>[0], x = 0, now?: { s: GameState; player: PlayerId }): CostPlan {
  // CR 609.4b: "you may spend mana as though it were mana of any color to pay the activation costs of this artifact's abilities" covers its mana abilities too (Manascape Refractor)
  const anyType = now !== undefined && staticAnyTypeForAbility(now.s, now.player, sourceId);
  const anyColor = now !== undefined && !anyType && staticAnyColorForAbility(now.s, now.player, sourceId);
  const anyColorWith = now !== undefined && !anyType && !anyColor ? staticAnyColorWithForAbility(now.s, now.player, sourceId) : undefined;
  return { ...planFromCostDef(cost, x), spend: { kind: 'ability', id: sourceId, mana: true as const, ...(anyType ? { anyType: true as const } : {}), ...(anyColor ? { anyColor: true as const } : {}), ...(anyColorWith !== undefined ? { anyColorWith } : {}), ...(countX(cost?.mana) > 0 ? { xCost: true as const } : {}), ...(hasColorlessSymbol(cost?.mana) ? { cCost: true as const } : {}) } }; // edh-e-89 (CR 106.6, 107.4c); edh-d-3: mana, a mana ability's cost (CR 605.1a); edh-mana-keywords-11: xCost (CR 107.3); p2-mana-1: `x`, the announced X of rules/mana.ts#counterXPart (0 before it is announced)
}
/**
 * Cloud std-woe (CR 601.2f, 602.2b, 605.1a): the plan with the mana other objects' static abilities take off its cost ("Activated abilities of lands you control cost
 * {1} less to activate", statics/costmods.ts#abilityManaCost), or null when an amount can't be worked out. rules/sources.ts plans a filter ability with the same cost.
 */
function modifiedManaAbilityPlan(s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo, x = 0): CostPlan | null {
  const plan = manaAbilityPlan(source.id, info.def.cost, x, { s, player });
  const mana = abilityManaCost(s, player, source, info.def, plan.mana);
  if (mana === null) return null;
  const life = abilityLifeCost(s, player, source, info.def); // edh-next-106 (CR 601.2f, 119.4, 605.1a): "cost an additional 1 life to activate"
  const sacrifices = abilitySacrificeParts(s, player, source, info.def, plan.mana); // edhj381 (CR 601.2f, 118.8, 605.1a): "cost an additional "Sacrifice a Swamp" to activate for each black mana symbol"
  if (sacrifices === null) return null;
  const extra = [...(life > 0 ? [{ kind: 'payLife' as const, amount: life }] : []), ...sacrifices];
  return { ...plan, mana, ...(extra.length > 0 ? { other: [...plan.other, ...extra] } : {}) };
}
installManaCostRules({
  denial: (s, player, source, info) => {
    const plan = modifiedManaAbilityPlan(s, player, source, info);
    if (plan === null) return { message: `The engine can't work out the cost change of this mana ability ("${info.def.text}"), so its total cost is unknown.`, rules: ['CR 601.2f', 'CR 602.2b'] };
    return planDenial(s, player, source.id, plan);
  },
  pay: (g, player, source, info, payWith, x) => {
    const label = `${g.nameOf(source.id)}'s mana ability`;
    const modified = modifiedManaAbilityPlan(g.s, player, source, info, x ?? 0);
    if (modified === null) throw new IllegalAction(`The engine can't work out the cost change of ${label}.`, ['CR 601.2f', 'CR 602.2b']);
    const plan = resolveAnyCounts(g, player, source.id, modified, label);
    const paid = payPlan(g, player, source.id, plan, label, payWith ? { fromPool: payWith } : {});
    // edh-j-356 (CR 106.3, 602.2b): and where the mana of the cost came from (the activation's `manaFrom`)
    const manaFrom = paid.manaSpent.some((u) => u.sourceSubtypes !== undefined || u.sourceTypes !== undefined) ? paid.manaSpent.map((u) => [...(u.sourceSubtypes ?? []), ...(u.sourceTypes ?? [])]) : undefined;
    return paid.exiled !== undefined || (paid.sacrificed?.length ?? 0) > 0 || (paid.untapped?.length ?? 0) > 0 || manaFrom !== undefined ? { ...(paid.exiled !== undefined ? { exiled: paid.exiled } : {}), ...((paid.untapped?.length ?? 0) > 0 ? { untapped: paid.untapped! } : {}), ...((paid.sacrificed?.length ?? 0) > 0 ? { sacrificed: paid.sacrificed! } : {}), ...(manaFrom !== undefined ? { manaFrom } : {}) } : undefined; // edh-top-2: Food Chain's "the exiled creature"; edh-next-47: Szeras' "the sacrificed creature"
  },
  // std-rx28 (CR 601.2f, 602.2b, 605.1a): another object's static ability increases or sets the cost (statics/costmods.ts#abilityCostModsFor); one it can't evaluate counts
  // too (its payment then reports the unknown amount, never a free activation)
  // edhj381: an increase that only adds sacrifices counts when it adds one to this ability (a mana ability with no black symbol in its cost, a Swamp's {T}, is not changed by Drought)
  increased: (s, player, source, info) => abilityCostModsFor(s, player, source, info.def).some((h) => h.unknown === true || (h.def.change.kind !== 'reduce'
    && !(h.def.change.sacrifice !== undefined && Object.keys(h.def.change).every((k) => k === 'kind' || k === 'sacrifice' || k === 'times') && (abilitySacrificeParts(s, player, source, info.def, manaAbilityPlan(source.id, info.def.cost, 0).mana) ?? [{}]).length === 0))),
  // edh-perms-23 (CR 107.3a, 601.2b; rules/mana.ts#counterXPart): X of "Tap X untapped tokens you control" is announced up to the permanents that part could tap
  // edh-j-23 (CR 107.3a, 602.2b; rules/mana.ts#manaXCost): the most X whose whole cost (the {X} paid as generic mana, the {T}, the sacrifice) can be paid now
  maxXMana: (s, player, source, info) => {
    let best = 0;
    for (let x = 1; x <= 40; x++) {
      const plan = modifiedManaAbilityPlan(s, player, source, info, x);
      if (plan === null || planDenial(s, player, source.id, plan) !== null) break;
      best = x;
    }
    return best;
  },
  maxX: (s, player, source, info) => {
    const plan = manaAbilityPlan(source.id, info.def.cost, 0);
    const part = plan.other.find((p) => p.kind === 'tapUntapped' || p.kind === 'sacrifice'); // edh-next-97: or the permanents a "Sacrifice X" part could take
    return part === undefined ? 0 : pickCandidates(s, player, source.id, plan, part as PickPart).length;
  },
});
