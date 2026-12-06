/**
 * The `pay` op (CR 118.12, 118.12a, 119.4): "[who] may pay [cost]. If they do, [then]; if they don't, [else]" and "[else] unless [who] pays [cost]". Owner: WP10
 * (part of the control family, handlers/control.ts).
 *
 * The PAYER decides first (CR 118.12a): a "you may" inside `else` is asked only after the payer declined (Rhystic Study, Mana Leak, design D3). The payer is
 * asked only if they can pay (CR 118.3); the payment uses milestone 3's `payPlan` (mana abilities may be activated while paying, CR 608.2g) with every decision
 * non-cancellable (a resolution can't be taken back, CR 734.1) and the `payCost` decision addressed to the payer (`forPlayer`, origin `unless`/`optional`).
 * `did` on a `pay` step is whether the player chose to pay (CR 118.12), whatever happened afterwards; for a payment of one of two costs, either payment (std-rw8).
 */
import { seatsInTurnOrder } from '../../statics/seats';
import { echoPaysZero } from '../../statics/hooks'; // edh-m-10
import type { DecisionInput, Game } from '../../core/game';
import type { CostDef, CostPart, EffectStep, ObjRef, Quantity } from '../../types/ability';
import type { ObjectId, PlayerId } from '../../types/ids';
import type { GameState } from '../../types/state';
import { enumerateAbilities } from '../../rules/abilities';
import { costFilterHasX, costHasX, costText, partsDenial, planDenial, planFromCostDefs, type CostPlan } from '../../rules/cost';
import { resolveAnyCounts } from '../../rules/pay';
import { extraManaModes } from '../../rules/sources';
import type { ExecCtx, StepHandler, StepResult } from '../api';
import { evalQty } from '../eval';
import { readInfo, resolveObjs, resolvePlayers } from '../refs';
import { askManual, notesOf, shownTo } from '../manual';
import { withEffectCause } from '../../rules/cant';
import { performAction, performEffectPayment, performRecordDiscarded, performRecordExiled, performRecordSacrificed } from '../perform';
import { addToLink } from './zones-util';
import { runSteps } from '../run';
import { COND, fixNode, STEP } from './lasting-fix';
import { createEmblem } from '../../core/emblems';
import { formatManaCost } from '../../types/mana';
import { bindUnrun } from './unrun';
import { recheckXTargets } from '../ctx';
import { capital, sentencesOf, withName } from '../wording';
import { charsOfObject } from '../../rules/characteristics';

type PayStep = Extract<EffectStep, { op: 'pay' }>;
type Origin = 'unless' | 'optional';

/**
 * The game as the payer sees it while paying during a resolution: every decision non-cancellable (CR 734.1 lets a player take back a cast or an activation,
 * not a resolution), and the `payCost` decision says who pays and why (CR 118.12a). Everything else is the game itself.
 */
function payingGame(g: Game, payer: PlayerId, origin: Origin): Game {
  return new Proxy(g, {
    get(target, prop) {
      if (prop === 'choose') {
        return (input: DecisionInput) => target.choose({ ...input, cancellable: false, ...(input.kind === 'payCost' ? { forPlayer: payer, origin } : {}) } as DecisionInput);
      }
      const v = Reflect.get(target, prop, target) as unknown;
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
    },
    set: (target, prop, value) => Reflect.set(target, prop, value, target),
  });
}

const QTY_KEYS = ['count', 'amount', 'power', 'arg'] as const;

/** The cost with the computed quantities of its parts fixed now (CR 608.2h). X stays: `planFromCostDefs` substitutes the announced X (CR 107.3a). */
function fixedCost(cx: ExecCtx, cost: CostDef): CostDef {
  if (!cost.other) return cost;
  const other = cost.other.map((part): CostPart => {
    const out: Record<string, unknown> = { ...part };
    // FAST5 T78 (CR 608.2c, 608.2h): "you may sacrifice a permanent other than that creature or this Equipment" names the objects of this resolution in the part's filter
    // (`is`): they are fixed now, as the effect begins, so the plan can be made without the resolution (Saw)
    if ('filter' in part && part.filter !== undefined && JSON.stringify(part.filter).includes('"is":')) out['filter'] = fixNode(cx, part.filter, COND);
    for (const k of QTY_KEYS) {
      const v = out[k];
      if (typeof v !== 'object' || v === null || (v as { q?: unknown }).q === 'X') continue;
      const n = evalQty(cx, v as Quantity);
      if (n !== undefined) out[k] = Math.max(0, n); // CR 107.1b; a quantity that fails to determine stays, and the part is paid by hand
    }
    return out as CostPart;
  });
  return { ...cost, other };
}

/** The source pays its own {T} or "sacrifice this" parts only for its controller; for anyone else the cost has no source. */
function sourceFor(cx: ExecCtx, payer: PlayerId, cost?: CostDef): ObjectId | null {
  const o = cx.g.s.objects[cx.source.id];
  if (o && o.zone === cx.source.zone && o.controller === payer) return o.id;
  // edh-e-70 (CR 303.4, 701.21a, 109.1; Unnatural Hunger): a sacrifice of "another creature" under an Aura is a creature other than the one the Aura enchants (`attachedToSource: false`), which the
  // filter reads from the Aura, whoever pays: the source is named for a cost that reads it (the enchanted creature of another player's Aura is not the payer's own source otherwise)
  if (o && cost !== undefined && o.zone === cx.source.zone && (cost.other ?? []).some((c) => c.kind === 'sacrifice' && c.self !== true && c.filter.attachedToSource !== undefined)) return o.id;
  return null;
}

/**
 * Does the payer control a permanent with a mana ability the engine can't run (a manual ability flagged `mana`, CR 605.3b)? CR 605.3a lets a player activate
 * mana abilities whenever an effect asks for a mana payment, even mid-resolution, so its mana may pay what the engine can't count. Deliberately generous: the
 * full check (actions/activate.ts#manualManaDenial: {T} and summoning sickness, "can't activate") lives in `actions`, which `effects` may not import
 * (design 5.4), and asking a player who then declines is safe where not asking would decide for them.
 */
function hasManualMana(s: GameState, payer: PlayerId): boolean {
  return s.zones.battlefield.some((id) => {
    const o = s.objects[id];
    if (!o || o.controller !== payer || o.phasedOut) return false;
    return enumerateAbilities(s, o).some((a) => a.def.kind === 'manual' && a.def.mana === true);
  }) || extraManaModes(s, payer).byHand.length > 0; // a mana ability the automatic payer never plans ("Tap an untapped artifact you control: Add {U}"): its mana is not counted either
}

/** std-rx24 (CR 607.2k): the forms of `pay` this handler runs beyond the plain one (model/cap-walk.ts names them): an exile cost part with a `link`. */
export const OP_FORMS: readonly string[] = ['op:pay.costLink', 'op:pay.upTo', 'op:pay.anyAmount', 'op:pay.xMax' /* edh-players-6 */, 'op:pay.eachStartingWith' /* edh-top-6 */, 'op:pay.everyPlayer' /* edh-c-57 */, 'op:pay.reduceBy' /* edh-d-45 */, 'op:pay.byPlayerLink' /* edh-next-139 */, 'op:pay.cumulativeUpkeep' /* edh-d-74 */, 'op:pay.manaCostOf' /* edh-e-21 */, 'op:pay.echo' /* edh-h-77 */, 'op:pay.anyTimeThisTurn' /* edh-m-24 */];

/**
 * M12-2 (m12 design 4.5): "do you pay?" is a cost decision (CR 800.4f: not paid by a player who left the game, core/game.ts#choose); only a multiplayer game
 * carries the field (D16).
 */
const costAsker = (cx: ExecCtx): { asker?: { kind: 'cost'; controller: PlayerId } } =>
  cx.g.s.options.multiplayer !== undefined ? { asker: { kind: 'cost', controller: cx.controller } } : {};

/**
 * The payment made by hand: the payer chooses to pay (unless it is `mandatory`, CR 119.4: an instruction, no choice), then adjusts the game with manual
 * operations. Returns whether they paid.
 */
function payByHand(cx: ExecCtx, st: PayStep, payer: PlayerId, text: string, why: string, rules: string[]): boolean {
  const g = cx.g;
  const name = g.player(payer).name;
  if (!st.mandatory) {
    const yes = g.choose({
      kind: 'yesNo', player: payer, ...costAsker(cx), prompt: `${notesOf(cx).sourceName}: do you pay ${text}? ${why} If you pay, you pay it by hand.`, yesLabel: 'Pay', noLabel: "Don't pay", rules,
    }).yes;
    if (!yes) {
      g.log(`${name} doesn't pay ${text.replace(/^Pay /, '')}.`, { rules, level: 'action' });
      return false;
    }
  }
  g.log(`${name} pays ${text} by hand.`, { rules, level: 'manual' });
  askManual(cx, `${name} pays ${text}.`, 'a cost the engine cannot pay automatically', undefined, { player: payer });
  return true;
}

/** The words of a cost after the verb "pay": "Pay 4 life" (the cost as printed, `costText`) is "4 life" in "pays 4 life" ("Pay energy" too). */
export const afterPay = (text: string): string => text.replace(/^Pay (?=\d|X\b|energy\b|life\b)/, '');

/**
 * Two permanents of the same name under one controller ask the same question (two Mana Vaults: "At the beginning of your upkeep, you may pay {4}. If you do,
 * untap Mana Vault.", CR 118.12): the words say which one asks, by whether it is tapped, when that tells them apart. Empty otherwise.
 */
function whichOne(cx: ExecCtx): string {
  const s = cx.g.s;
  const o = s.objects[cx.source.id];
  if (o === undefined || o.zone !== 'battlefield' || cx.source.zone !== 'battlefield') return '';
  const name = charsOfObject(s, o).name;
  const same = s.zones.battlefield.flatMap((id) => { const x = s.objects[id]; return x !== undefined && x.controller === o.controller && charsOfObject(s, x).name === name ? [x] : []; });
  if (same.length < 2 || same.every((x) => x.tapped === o.tapped)) return '';
  return ` (the ${o.tapped ? 'tapped' : 'untapped'} one)`;
}

/** One payer's turn to pay. Returns whether they paid (chose to pay, CR 118.12). */
/** edh-m-4: the mana types the last payment `offer` made spent, one letter per unit; read at once by the cumulative upkeep's event (unset before each offer and by a payment made by hand). */
let lastPaidMana: string | undefined;
function offer(cx: ExecCtx, st: PayStep, payer: PlayerId, plan: CostPlan, costWords: string, origin: Origin): boolean {
  const text = afterPay(costWords);
  const g = cx.g;
  const name = g.player(payer).name;
  const source = notesOf(cx).sourceName;
  const rules = origin === 'unless' ? ['CR 118.12a'] : ['CR 118.12'];
  if (g.s.options.multiplayer !== undefined && g.player(payer).hasLost) {
    // M12-2 (m12 design 4.5): CR 800.4f, "If an object requires a player who has left the game to pay a cost or choose whether to pay a cost, that cost is not paid."
    g.log(`${name} has left the game: ${text} is not paid.`, { rules: ['CR 800.4f', ...rules], level: 'info' });
    return false;
  }
  // CR 118.12a, 701.6a: "counter that spell or ability unless its controller pays" (ward, Frost Titan) when that spell or ability has already left the
  // stack (another trigger countered it first): not paying changes nothing, so the payer is not asked and nothing is paid
  const gone = origin === 'unless' && !st.mandatory ? goneFromStack(cx, st, payer) : null;
  if (gone !== null) {
    g.log(`${capital(gone)} is no longer on the stack: ${name} isn't asked to pay ${paidWords(text)} for ${source}.`, { rules: [...rules, 'CR 701.6a'], level: 'info' });
    return false;
  }
  // A part this build can't pay automatically (a cost part it can't evaluate, or a CostPart `manual`): the payer still decides, and pays by hand. Never
  // treated as "can't pay".
  const byHand = plan.other.flatMap((p) => (p.kind === 'manual' || p.kind === 'confirm' ? [p.text] : []));
  if (byHand.length > 0) return payByHand(cx, st, payer, text, `The engine can't pay "${byHand.join('", "')}" for you.`, rules);
  const src = sourceFor(cx, payer, st.cost);
  const denial = planDenial(g.s, payer, src, plan);
  if (denial) {
    if (!partsDenial(g.s, payer, src, plan) && hasManualMana(g.s, payer)) {
      // Only the mana is short, and the payer has mana abilities the engine can't run (CR 605.3a, 605.3b): they may still pay, by hand.
      return payByHand(cx, st, payer, text, "The engine can't count the mana of your mana abilities activated by hand.", [...rules, 'CR 605.3a', 'CR 605.3b']);
    }
    // the denial speaks to the payer ("You can't pay {3} with the mana you can produce."); the log is read by every player, so it names the payer once
    const own = `You can't pay ${text} `;
    const said = denial.message.startsWith(own) ? `${name} can't pay ${text} ${denial.message.slice(own.length).replace(/\byour\b/g, 'their').replace(/\byou\b/g, 'they')}` : `${name} can't pay ${text} (${denial.message})`;
    g.log(said, { rules: ['CR 118.3', ...rules], level: 'info' });
    return false;
  }
  if (!st.mandatory) {
    // "unless ... pays": the ability's words say what not paying does (ward counters the spell, CR 702.21a, 118.12a); "you may pay ... If you do, ...": what paying does
    const said = notesOf(cx).text !== source ? ` (${withName(notesOf(cx).text, source).replace(/\s+/g, ' ').trim()})` : '';
    // for each of several objects ("For each card chosen this way, put it on top unless you pay 4 life", Sylvan Library): the object this payment is about, as the payer may see it
    const it = cx.iterating;
    const about = it !== undefined && typeof it === 'object' && 'id' in it ? ` (for ${shownTo(cx, it.id, payer)})` : '';
    const yes = g.choose({ kind: 'yesNo', player: payer, ...costAsker(cx), prompt: `${capital(source)}${whichOne(cx)}: ${payPhrase(text)}${about}?${counteredIfNot(cx, st, payer)}${said}`, yesLabel: 'Pay', noLabel: "Don't pay", rules }).yes;
    if (!yes) {
      g.log(`${name} doesn't pay ${paidWords(text)}.`, { rules, level: 'action' });
      return false;
    }
  }
  const pg = payingGame(g, payer, origin);
  const label = `${source}'s effect`;
  const paid = performEffectPayment(pg, payer, src, resolveAnyCounts(pg, payer, src, plan, label), label);
  lastPaidMana = paid.manaSpent.map((u) => u.type).join(''); // edh-m-4 (CR 702.24a): what mana the payment spent, for the event of a cumulative upkeep paid
  if (cx.stack !== null) performRecordSacrificed(cx.stack, paid.sacrificed ?? []); // FAST5 T78: "the sacrificed creature" of an optional cost (ObjRef costSacrificed)
  if (cx.stack !== null) performRecordDiscarded(cx.stack, paid.discarded ?? []); // CLOUD C8: "the discarded card" of an optional cost (ObjRef costDiscarded)
  if (cx.stack !== null) performRecordExiled(cx.stack, paid.exiled?.others ?? []); // edh-next-131: "that card" an optional exile cost exiled (ObjRef costExiled; God-Pharaoh's Gift)
  // std-rx24 (CR 607.2k, 702.72a): an exile cost with a `link` ("sacrifice it unless you exile another Faerie you control", champion) is remembered by the source
  // of the ability, as long as it is still the object the ability belongs to (effects/perform.ts#performLink); "the exiled card" of its linked ability reads it
  // edh-b-29 (CR 702.72c): a permanent exiled as the direct result of a champion ability is championed by that ability's source, while the source is still on the
  // battlefield (a source that left is a new object, CR 400.7, and has no ability to see it)
  if (g.s.objects[cx.source.id]?.zone === 'battlefield') for (const id of paid.costLinkedFrom?.['champion'] ?? []) performAction(g, { verb: 'champion', actor: payer, objectId: cx.source.id, championed: id });
  for (const [link, objects] of Object.entries(paid.costLinks ?? {})) addToLink(cx, link, objects); // edh-c-77 (CR 607.2a): added to what earlier resolutions exiled (Panharmonicon: two enters triggers of Wormfang Drake)
  // a cost of mana only was logged by the mana payment itself ("pays {1} with {G}", rules/pay.ts): no second line for it
  const manaOnly = plan.mana.length > 0 && plan.other.length === 0 && !plan.tap && !plan.untap && plan.loyalty === undefined;
  if (!manaOnly) g.log(`${name} pays ${paidWords(text)}.`, { rules, level: 'action' });
  return true;
}

/**
 * CR 118.12a, 701.6a: the name of the spell or ability that not paying would counter, when every one it names has already left the stack (the only thing not
 * paying does is that counter, which can then do nothing); null otherwise (it is still there, or not paying does more than counter it).
 */
function goneFromStack(cx: ExecCtx, st: PayStep, payer: PlayerId): string | null {
  const step = st.else?.length === 1 ? st.else[0] : undefined;
  if (step?.op !== 'counter' || step.what.ref !== 'event') return null;
  let hs: { id: ObjectId }[];
  try { hs = resolveObjs(cx, step.what); } catch { return null; }
  if (hs.length !== 1) return null;
  const id = hs[0]!.id;
  const o = cx.g.s.objects[id];
  if (o?.zone === 'stack') return null;
  const last = o ?? cx.g.s.lki[id]?.object;
  if (last === undefined) return null;
  return last.kind === 'ability' && last.stack?.sourceId !== undefined ? `the ability of ${shownTo(cx, last.stack.sourceId, payer)}` : shownTo(cx, id, payer);
}

/** CR 702.21a, 118.12a: " If you don't, Shock is countered." when not paying counters a spell or ability still on the stack (ward, Frost Titan, Mana Leak); "" otherwise. */
function counteredIfNot(cx: ExecCtx, st: PayStep, payer: PlayerId): string {
  const step = st.else?.length === 1 ? st.else[0] : undefined;
  if (step?.op !== 'counter') return '';
  let ids: ObjectId[];
  try { ids = resolveObjs(cx, step.what).map((h) => h.id).filter((id) => cx.g.s.objects[id]?.zone === 'stack'); } catch { return ''; }
  if (ids.length !== 1) return '';
  const o = cx.g.s.objects[ids[0]!]!;
  const name = o.kind === 'ability' && o.stack?.sourceId !== undefined ? `the ability of ${shownTo(cx, o.stack.sourceId, payer)}` : shownTo(cx, o.id, payer);
  return ` If you don't, ${name} is countered.`;
}

/** The words of a cost after "pays" / "doesn't pay": "{1}", "4 life", or the cost as an instruction ("the cost: put two -1/-1 counters on a creature you control"). */
function paidWords(text: string): string {
  const t = text.replace(/^Pay /, '');
  return /^[A-Z][a-z]/.test(t) ? `the cost: ${t[0]!.toLowerCase()}${t.slice(1)}` : t;
}

/**
 * CR 118.12, 118.12a. Several payers ("unless any player pays") are offered the payment one at a time in the order `who` gives (APNAP for "each", CR 101.4)
 * until one pays. `times` pays the cost that many times (cumulative upkeep); a count that fails to determine can't be paid (CR 608.2b).
 */
export const payHandler: StepHandler<PayStep> = (cx, st): StepResult => withEffectCause(cx.source.id, () => payHandlerBody(cx, st)); // edh-next-69 (CR 701.21a): the source causes what the cost makes the payer do
/**
 * edh-m-24 (CR 117.1, 117.3, 602.2, 611.2b; Guardian Angel): "Until end of turn, you may pay {1} any time you could cast an instant. If you do, ...". Nothing is paid now: the player gets a
 * short-lived object in the command zone (core/emblems.ts, removed in the cleanup step) whose one activated ability has the cost and runs `then`, the references of this resolution fixed as
 * it begins (the object or player the spell targeted). Only a mana cost, the controller as payer, a `then` and nothing else of the pay forms; any other pay step of this shape does nothing.
 */
function grantAnyTimePayment(cx: ExecCtx, st: PayStep): StepResult {
  const plain = st.who.ref === 'you' && st.mandatory !== true && st.times === undefined && st.upTo === undefined && st.anyAmount !== true && st.else === undefined && st.guard === undefined
    && st.xMax === undefined && st.reduceBy === undefined && st.manaCostOf === undefined && (st.then?.length ?? 0) > 0 && Object.keys(st.cost).length === 1 && st.cost.mana !== undefined && st.cost.mana.length > 0;
  if (!plain) {
    cx.g.log(`${notesOf(cx).sourceName}: the payment that may be made through the turn is not one the rules engine knows, so it is not offered.`, { rules: ['CR 117.1'], level: 'info' });
    return { performed: false, count: 0 };
  }
  const then = fixNode(cx, st.then ?? [], STEP);
  const text = `${formatManaCost(st.cost.mana ?? [])}: ${notesOf(cx).sourceName}'s payment`;
  const ability = { kind: 'activated' as const, text, cost: st.cost, effect: { targets: [], steps: then } };
  createEmblem(cx.g, cx.controller, [ability], notesOf(cx).sourceName, {}, undefined, true);
  return { performed: true, count: 1 };
}

const payHandlerBody: StepHandler<PayStep> = (cx, st): StepResult => {
  lastPaidMana = undefined; // edh-m-4: nothing from an earlier payment is read as this one's
  if (st.anyTimeThisTurn === true) return grantAnyTimePayment(cx, st);
  const discardedBefore = cx.stack?.costsPaid.discarded?.length ?? 0;
  if (st.upTo !== undefined || st.anyAmount === true) { // std-combat-2; edh-replace-5: anyAmount
    const n = payUpTo(cx, st);
    if (st.as !== undefined) cx.results.set(st.as, { performed: n > 0, count: n }); // edh-players-16 (CR 608.2c): "If you do, draw that many cards" reads the count in the `then`
    if (n === 0 && st.else === undefined) bindUnrun(cx, st.then ?? [], true); // edh-zones-22
    runSteps(cx, (n > 0 ? st.then : st.else) ?? []);
    return { performed: n > 0, count: n };
  }
  const times = st.times === undefined ? 1 : evalQty(cx, st.times);
  let paid = false;
  // edh-e-3 (CR 608.2b, 119.4; Wand of Ith, "unless they pay life equal to its mana value" with no card revealed): a life amount that can't be determined (its object is gone or was never picked) is not paid, as `times`
  const lifeUndetermined = (st.cost.other ?? []).some((c) => c.kind === 'payLife' && typeof c.amount === 'object' && c.amount !== null && (c.amount as { q?: unknown }).q === 'stat' && (c.amount as { of?: { ref?: unknown } }).of?.ref === 'bound' && evalQty(cx, c.amount as Quantity) === undefined);
  if (times === undefined || lifeUndetermined) {
    cx.g.log(`${notesOf(cx).sourceName}: how much to pay can't be determined, so it is not paid.`, { rules: ['CR 608.2b', 'CR 118.3'], level: 'info' });
  } else if (choosesX(cx, st)) {
    paid = payChosenX(cx, st);
  } else {
    const n = Math.max(0, Math.floor(times));
    // edh-e-21 (CR 118.12, 202.1, 107.3, 608.2b; Pendrell Flux, Essence Leak): "unless you pay its mana cost": the mana of the payment is the mana cost of that object as it is (or was last known), an {X} in it 0
    // (CR 107.3h); an object with no mana cost is no payment (CR 202.1b): the unless branch happens, as for an amount that can't be determined
    const costMana = st.manaCostOf === undefined ? undefined : manaCostOfObject(cx, st.manaCostOf);
    if (st.manaCostOf !== undefined && costMana === null) {
      cx.g.log(`${notesOf(cx).sourceName}: the mana cost to pay is not known or the object has none, so it is not paid.`, { rules: ['CR 202.1b', 'CR 608.2b', 'CR 118.12'], level: 'info' });
      if (st.else === undefined) bindUnrun(cx, st.then ?? [], true);
      runSteps(cx, st.else ?? []);
      return { performed: false, count: 0 };
    }
    const fixed0 = fixedCost(cx, st.cost);
    const cost0 = costMana === undefined || costMana === null ? fixed0 : { ...fixed0, mana: [...(fixed0.mana ?? []), ...costMana] };
    // edh-d-45 (CR 118.12, 118.7; Draco): "This cost is reduced by {2} for each basic land type among lands you control": generic mana only, never below zero
    const cut = st.reduceBy === undefined ? 0 : evalQty(cx, st.reduceBy);
    if (st.reduceBy !== undefined && cut === undefined) {
      cx.g.log(`${notesOf(cx).sourceName}: how much the cost is reduced by can't be determined, so it is not paid.`, { rules: ['CR 608.2b', 'CR 118.7'], level: 'info' });
      if (st.else === undefined) bindUnrun(cx, st.then ?? [], true);
      runSteps(cx, st.else ?? []); // an amount that can't be determined is no payment: the "unless" branch happens (CR 118.12, 608.2b)
      return { performed: false, count: 0 };
    }
    const cost = cut === undefined || cut <= 0 ? cost0 : { ...cost0, mana: reduceGenericMana(cost0.mana ?? [], Math.floor(cut)) };
    const plan0 = planFromCostDefs(Array.from({ length: n }, () => cost), evalQty(cx, { q: 'X' }) ?? 0);
    // edhj337 (CR 702.24a, 106.6; Adarkar Unicorn): the payment of a cumulative upkeep is read as one, so mana that may only pay cumulative upkeep costs can pay it
    const plan = st.cumulativeUpkeep === true && plan0.spend === undefined ? { ...plan0, spend: { kind: 'effect' as const, id: cx.source.id, cumulative: true as const } } : plan0;
    const text = timesText(plan, n);
    const origin: Origin = st.else && !st.then ? 'unless' : 'optional';
    // edh-c-57 (CR 101.4, 118.12; Argothian Wurm ruling 2007-02-01): with `everyPlayer` ("any player may ..."), every player is offered the payment in turn, also after one has paid
    // edh-d-71 (CR 119.4, 118.12; Temporal Extortion): "Any player may pay half their life, rounded up": an amount that reads the payer (`{ref:'iterating'}`) is worked out for each payer in turn
    const perPayer = st.everyPlayer === true && JSON.stringify(st.cost).includes('"iterating"');
    for (const payer of resolvePlayers(cx, st.who)) {
      let plan1 = plan;
      let text1 = text;
      if (perPayer) {
        const saved = cx.iterating;
        cx.iterating = payer;
        try {
          plan1 = planFromCostDefs(Array.from({ length: n }, () => fixedCost(cx, st.cost)), evalQty(cx, { q: 'X' }) ?? 0);
          text1 = timesText(plan1, n);
        } finally {
          if (saved === undefined) delete cx.iterating; else cx.iterating = saved;
        }
      }
      lastPaidMana = undefined; // a payment made by hand (payByHand) names no mana: the quantity then fails to determine
      // edh-m-10 (CR 702.30a, 118.9; Thick-Skinned Goblin): a player who controls "You may pay {0} rather than pay the echo cost for permanents you control." may pay nothing in place of the echo cost
      if (st.echo === true && cx.g.s.objects[cx.source.id]?.controller === payer && echoPaysZero(cx.g.s, payer) && offer(cx, st, payer, planFromCostDefs([{}], 0), '{0} rather than the echo cost', origin)) {
        paid = true;
        if (st.everyPlayer !== true) break;
        continue;
      }
      if (offer(cx, st, payer, plan1, text1, origin)) {
        paid = true;
        if (st.everyPlayer !== true) break;
      }
    }
  }
  // edh-d-74 (CR 702.24a, 603.2; Hibernation's End, Thought Lash): a cumulative upkeep paid, or not paid, is seen by the permanent's own triggers before the unpaid branch (the sacrifice) runs
  if (st.cumulativeUpkeep === true) performAction(cx.g, { verb: paid ? 'payCumulativeUpkeep' : 'failCumulativeUpkeep', actor: cx.controller, objectId: cx.source.id, ...(paid && lastPaidMana !== undefined ? { paidMana: lastPaidMana } : {}) });
  // edh-h-77 (CR 702.30a, 603.2; Shah of Naar Isle): an echo cost paid is seen by the permanent's own triggers
  if (st.echo === true && paid) performAction(cx.g, { verb: 'payEcho', actor: cx.controller, objectId: cx.source.id });
  if (!paid && st.else === undefined) bindUnrun(cx, st.then ?? [], true); // edh-zones-22 (CR 608.2c): the names the branch not taken would bind name nothing (unrun.ts#bindUnrun)
  const rest = runSteps(cx, (paid ? st.then : st.else) ?? []);
  // std-rw8 (CR 118.12, 603.12): a payment of one of two costs ("you may sacrifice an artifact or discard a nonland card"), stored as `pay A else [pay B]` (the second
  // by the same player, with no branches of its own besides "if you do"): "you do" is either payment, so the step's result is the second one's when the first
  // was declined ("When you do, ...", parser/lower/conditions.ts#resolveDid)
  const did = paid || (eitherOr(st) && rest.performed);
  // edh-j-8 (CR 608.2c, 608.2h, 701.9a; Argentum Masticore): a named payment that discarded cards reports them, as a discard does, for "when you discard a card this way" (`{cond:'did', which}`)
  const discarded = paid && st.as !== undefined ? (cx.stack?.costsPaid.discarded ?? []).slice(discardedBefore).flatMap((h) => { const o = cx.g.s.objects[h.id]; return o === undefined ? [] : [{ object: o, chars: null, leftZone: 'hand' as const }]; }) : [];
  return discarded.length > 0 ? { performed: did, count: did ? 1 : 0, before: discarded } : { performed: did, count: did ? 1 : 0 };
};

/** std-rw8: `pay A else [pay B]`, B by the same player with no `else` and no count of its own (parser/lower/conditions.ts#eitherOrPay before "if you do" was folded in). */
function eitherOr(st: PayStep): boolean {
  const inner = st.else?.length === 1 ? st.else[0] : undefined;
  return inner !== undefined && inner.op === 'pay' && inner.else === undefined && inner.times === undefined && inner.mandatory === undefined && st.times === undefined
    && st.mandatory === undefined && JSON.stringify(inner.who) === JSON.stringify(st.who);
}

/**
 * edh-e-21 (CR 202.1, 107.3h, 608.2h): the mana cost of the object `ref` names (one object), as it is now or was last known; its {X} symbols are left out away from the stack (X is 0 there) and are the announced X for a spell on the stack (edh-e-83). Null when
 * the ref names no single object, its information is gone, or it has no mana cost (a token, a land: CR 202.1b); an empty cost ({0}) is a cost that is paid for nothing.
 */
function manaCostOfObject(cx: ExecCtx, ref: ObjRef): NonNullable<CostDef['mana']> | null {
  const [h, ...more] = resolveObjs(cx, ref);
  if (h === undefined || more.length > 0) return null;
  const mc = readInfo(cx, h)?.chars?.manaCost ?? null;
  if (mc === null) return null;
  // edh-e-83 (CR 107.3h; Ice Cave, ruling for X spells): the object is a spell on the stack: its {X} is the value announced as it was cast, so each {X} is that much generic mana
  const x = h.zone === 'stack' ? (cx.g.s.objects[h.id]?.stack?.x ?? cx.g.s.objects[h.id]?.cast?.x ?? 0) : 0;
  const xs = mc.filter((m) => m.kind === 'variable' && m.name === 'X').length * x;
  const rest = mc.filter((m) => m.kind !== 'variable');
  return xs > 0 ? [...rest, { kind: 'generic', amount: xs }] : rest;
}

/** edh-d-45 (CR 118.7a): `cut` generic mana taken off a mana cost (a cost without that much generic mana loses what it has). */
function reduceGenericMana(mana: NonNullable<CostDef['mana']>, cut: number): NonNullable<CostDef['mana']> {
  let left = cut;
  return mana.flatMap((m) => {
    if (m.kind !== 'generic' || left <= 0) return [m];
    const take = Math.min(left, m.amount);
    left -= take;
    return m.amount - take > 0 ? [{ ...m, amount: m.amount - take }] : [];
  });
}

/** A mana symbol {X} in the cost. */
const variableMana = (cost: CostDef): boolean => (cost.mana ?? []).some((m) => m.kind === 'variable');

/**
 * r5-cost (CR 107.3, 107.3f, 118.12; 107.3f checked against rules/cr in merge wave 8): "you may pay {X}. If you do / When you do, ... X ..." in an ability that announced no X (a triggered ability; a spell
 * or activated ability with {X} in its cost announced it, CR 601.2b, 602.2b): the controller chooses X as they pay, and that X is the X of the rest of this
 * resolution (the ability's own X from now on: a reflexive trigger made from it fixes it, CR 603.12). Only the controller paying one cost once.
 */
function choosesX(cx: ExecCtx, st: PayStep): boolean {
  // edh-replace-3 (CR 107.3, 107.3a, 118.12; Myr Battlesphere): and a count of X in another part of the cost, "you may tap X untapped Myr you control. If you do, ~ gets +X/+0 ... and deals X
  // damage ...": the controller chooses X as they pay, the most the parts can be paid for (`largestX`), and it is the X of the rest of the resolution as well. A filter that reads X
  // (an artifact with mana value X) is not monotone in X and is never chosen this way
  return cx.stack !== null && cx.stack.x === undefined && st.times === undefined && st.who.ref === 'you' && !st.mandatory && st.else === undefined && (variableMana(st.cost) || (costHasX(st.cost) && !costFilterHasX(st.cost))); // not "pay {X}. If you don't, ...": no card says it
}

/** The largest X from 0 the payer could pay with (the plan is checked for each value, as a cast's X is, CR 601.2f-h); -1 when not even X = 0 can be paid. */
function largestX(cx: ExecCtx, payer: PlayerId, cost: CostDef): number {
  const src = sourceFor(cx, payer);
  let best = -1;
  for (let x = 0; x <= 99; x++) {
    if (planDenial(cx.g.s, payer, src, planFromCostDefs([cost], x)) !== null) break;
    best = x;
  }
  return best;
}

function payChosenX(cx: ExecCtx, st: PayStep): boolean {
  const g = cx.g;
  const payer = cx.controller;
  const name = g.player(payer).name;
  const source = notesOf(cx).sourceName;
  const cost = fixedCost(cx, st.cost);
  const rules = ['CR 118.12', 'CR 107.3'];
  let max = largestX(cx, payer, cost);
  // edh-players-6 (CR 107.3, 608.2h; Well of Lost Dreams): "where X is less than or equal to the amount of life you gained": X is at most that number, read now; one that can't
  // be determined is no payment (CR 608.2b)
  if (st.xMax !== undefined) {
    const cap = evalQty(cx, st.xMax);
    if (cap === undefined) {
      g.log(`${source}: the most X can be can't be determined, so ${name} doesn't pay.`, { rules: ['CR 608.2b', ...rules], level: 'info' });
      return false;
    }
    max = Math.min(max, Math.max(0, Math.floor(cap)));
  }
  // the cost as printed, with its X: "{X}", "{X}{R}" (the rest of it written by costText)
  const rest = { ...cost, mana: (cost.mana ?? []).filter((m) => m.kind !== 'variable') };
  const restText = rest.mana.length === 0 && (rest.other ?? []).length === 0 ? '' : costText(planFromCostDefs([rest], 0));
  // a cost with no {X} of its own (a count of X in a part) is said as that part with X, "tap X untapped permanents you control"
  const plain = variableMana(cost) ? `{X}${restText.startsWith('{') ? restText : restText === '' ? '' : ` and ${restText}`}` : afterPay(costText(planFromCostDefs([cost], 0)).replace(/\b0\b/, 'X'));
  if (max < 0) {
    g.log(`${name} can't pay ${plain}.`, { rules: ['CR 118.3', ...rules], level: 'info' });
    return false;
  }
  const yes = g.choose({ kind: 'yesNo', player: payer, ...costAsker(cx), prompt: `${source}: ${payPhrase(plain)}?`, yesLabel: 'Pay', noLabel: "Don't pay", rules }).yes;
  if (!yes) {
    g.log(`${name} doesn't pay ${plain}.`, { rules, level: 'action' });
    return false;
  }
  const x = max === 0 ? 0 : g.choose({ kind: 'chooseNumber', player: payer, prompt: `${source}: choose X for ${plain}.`, min: 0, max, cancellable: false, rules }).n;
  cx.stack!.x = x; // the X of the rest of this resolution (effects/eval.ts reads the stack object's X first)
  recheckXTargets(cx); // edh-d-97 (CR 107.3f, 608.2b): a target whose filter reads X is checked with the X chosen now (effects/ctx.ts)
  const plan = planFromCostDefs([cost], x);
  const text = afterPay(costText(plan));
  const pg = payingGame(g, payer, 'optional');
  const label = `${source}'s effect`;
  performEffectPayment(pg, payer, sourceFor(cx, payer), resolveAnyCounts(pg, payer, sourceFor(cx, payer), plan, label), label);
  g.log(`${name} pays ${text} (X = ${x}).`, { rules, level: 'action' });
  return true;
}

/**
 * std-combat-2 (CR 118.12, 608.2d, 118.3): "you may pay {1} up to three times": the controller chooses how many times to pay, from 0 to that many (only as many as
 * they can pay: each number is checked as one payment of the cost that many times), then pays it. Returns the number of times paid (0: not paid). Only the
 * controller, a mana cost, no `times`, no `else`; anything else is asked by hand.
 */
function payUpTo(cx: ExecCtx, st: PayStep): number {
  if (st.startingWith === undefined) {
    // edhe121-pay-any-amount-prevent-x-of-that-damage (CR 118.12, 608.2d, 107.4; Power Leak, Errant Minion): "that player may pay any amount of mana": one other player is the payer
    // (their own mana, their own choice of the number); several players or none are asked by hand
    // edh-j-366 (CR 101.4, 118.12, 608.2d; Liege of the Hollows): "each player may pay any amount of mana" with a count kept per player (`link`): each player of the group pays on their own,
    // in turn order from the active player (CR 101.4); what each paid is kept by player (below), as for the join-forces payment
    const eachOwn = st.who.ref === 'each' && st.link !== undefined && st.anyAmount === true;
    if (st.who.ref !== 'you' && st.anyAmount === true && !eachOwn) {
      const payers = resolvePlayers(cx, st.who);
      if (payers.length !== 1) {
        askManual(cx, `${notesOf(cx).sourceName}: a payment of any amount by ${payers.length === 0 ? 'no player' : 'several players'} the engine cannot offer.`, 'a payment the engine cannot make automatically', undefined, { player: cx.controller });
        return 0;
      }
      return payUpToBy(cx, st, payers[0]!, false, true);
    }
    if (!eachOwn) return payUpToBy(cx, st, cx.controller, false);
  }
  // edh-top-6 (CR 101.4, 118.12, 608.2d; join forces, Minds Aglow): "Starting with you, each player may pay any amount of mana.": each player of the group in turn order beginning with
  // `startingWith` (CR 101.4's turn order, as effects/handlers/choose.ts#chooseInTurn), each paying as they go; the count is what all of them paid together
  const group = st.who.ref === 'each' ? resolvePlayers(cx, st.who) : [];
  const [start] = st.startingWith === undefined ? [cx.g.s.turn.activePlayer] : resolvePlayers(cx, st.startingWith);
  const seats = seatsInTurnOrder(cx.g.s);
  const at = start === undefined ? 0 : Math.max(0, seats.indexOf(start));
  const order = [...seats.slice(at), ...seats.slice(0, at)].filter((p) => group.includes(p));
  if (group.length === 0 || st.anyAmount !== true || st.then !== undefined || st.else !== undefined || st.mandatory === true || st.times !== undefined) {
    askManual(cx, `${notesOf(cx).sourceName}: players may pay a cost a number of times the engine cannot offer.`, 'a payment the engine cannot make automatically', undefined, { player: cx.controller });
    return 0;
  }
  let total = 0;
  // edh-next-139 (CR 608.2c-d, 119.4; Plague of Vermin): with `link`, what each player paid is kept for the rest of the resolution (`LinkValue.byPlayer`, the amount as a number,
  // added up over the runs of a repeated process: "for each 1 life they paid this way"); every player of the group has an entry, 0 when they paid nothing
  const tally = st.link !== undefined ? cx.choices?.get(st.link) : undefined;
  const by: Record<PlayerId, string> = { ...(tally?.byPlayer ?? {}) };
  for (const payer of order) {
    if (cx.g.s.options.multiplayer !== undefined && cx.g.player(payer).hasLost) continue; // CR 800.4f
    const k = payUpToBy(cx, st, payer, true);
    total += k;
    by[payer] = String(Number(by[payer] ?? 0) + k);
  }
  if (st.link !== undefined) {
    for (const p of order) by[p] ??= '0';
    cx.choices?.set(st.link, { values: [String(Object.values(by).reduce((a, b) => a + Number(b), 0))], byPlayer: by });
  }
  return total;
}

function payUpToBy(cx: ExecCtx, st: PayStep, payer: PlayerId, joint: boolean, other = false): number {
  const g = cx.g;
  const name = g.player(payer).name;
  const source = notesOf(cx).sourceName;
  const rules = ['CR 118.12', 'CR 608.2d'];
  // edh-replace-5 (CR 118.12, 608.2d): "any amount of {R}" has no most but what the payer can pay (the loop below stops at the first payment it can't make)
  const limit = st.anyAmount === true ? 1000 : evalQty(cx, st.upTo!);
  const cost = fixedCost(cx, st.cost);
  // edh-next-139 (CR 119.4; Plague of Vermin): in turn, each player may also pay any amount of LIFE (one life k times, paid as one payment of k life below)
  const jointLife = joint && cost.mana === undefined && (cost.other ?? []).length === 1 && cost.other![0]!.kind === 'payLife';
  if (limit === undefined || (!joint && !other && st.who.ref !== 'you') || (joint && (cost.other ?? []).length > 0 && !jointLife) || st.mandatory === true || st.times !== undefined || st.else !== undefined || (cost.other ?? []).some((part) => !((part.kind === 'payLife' || part.kind === 'payEnergy') && part.amount === 1)) /* edh-next-32 (CR 107.14, 118.3): and energy, one counter for each, paid as one payment of k energy (Rampaging Aetherhood); */ /* edh-players-16 (CR 119.4): "any amount of life" is one life paid k times; the plan counts the life of all the payments together */ || variableMana(cost)) {
    askManual(cx, `${source}: ${name} may pay a cost a number of times the engine cannot offer.`, 'a payment the engine cannot make automatically', undefined, { player: payer });
    return 0;
  }
  const src = sourceFor(cx, payer);
  const can = (k: number): boolean => planDenial(g.s, payer, src, planFromCostDefs(Array.from({ length: k }, () => cost), 0)) === null;
  let max = 0;
  if (st.anyAmount === true) {
    // the most is found by doubling, then halving (a payment that can be made k times can be made fewer times): the work grows with the logarithm of the amount
    let hi = 1;
    while (hi <= limit && can(hi)) { max = hi; hi *= 2; }
    for (let step = Math.floor(max / 2); step >= 1; step = Math.floor(step / 2)) if (max + step <= limit && can(max + step)) max += step;
  } else {
    for (let k = 1; k <= Math.floor(limit); k++) {
      if (!can(k)) break;
      max = k;
    }
  }
  const once = afterPay(costText(planFromCostDefs([cost], 0)));
  // edh-replace-5 (CR 605.3a, 605.3b): the payer controls a mana ability the engine can't run: it may pay more than the engine can count, by hand (as `offer` does); the number is theirs to say
  const byHand = cost.mana !== undefined && hasManualMana(g.s, payer); // (a payment of life only has nothing a mana ability could add to, CR 119.4)
  if (max === 0 && !byHand) {
    g.log(`${name} can't pay ${once}.`, { rules: ['CR 118.3', ...rules], level: 'info' });
    return 0;
  }
  const top = byHand ? Math.max(max, Math.floor(Math.min(limit, 99))) : max;
  // one energy or one life for each (CR 107.14, 119.4): asked as an amount, with the sentence that says what the amount does ("Harnessed Lightning deals that much damage to that creature.")
  const unit = cost.mana === undefined && (cost.other ?? []).length === 1 && (cost.other![0]!.kind === 'payEnergy' || cost.other![0]!.kind === 'payLife') ? (cost.other![0]!.kind === 'payEnergy' ? 'energy' : 'life') : undefined;
  const asked = unit !== undefined && !byHand ? `${source}: how much ${unit} do you pay? (0 to ${max})${amountUse(cx, source)}` : `${source}: ${payPhrase(once)} how many times? (${byHand ? `the engine counts ${max}; mana abilities activated by hand may allow more` : `up to ${max}`})`;
  const k = g.choose({ kind: 'chooseNumber', player: payer, ...costAsker(cx), prompt: asked, min: 0, max: top, cancellable: false, rules }).n;
  if (k <= 0) {
    g.log(`${name} doesn't pay ${once}.`, { rules, level: 'action' });
    return 0;
  }
  if (k > max) {
    askManual(cx, `${name} pays ${once} ${k} times.`, 'a cost the engine cannot pay automatically', undefined, { player: payer });
    g.log(`${name} pays ${once} ${k} times by hand.`, { rules, level: 'manual' });
    return k;
  }
  // edh-players-16 (CR 119.4, 118.3): k life paid is ONE payment of k life (one life-loss event), not k payments of 1
  const lifeOnly = cost.mana === undefined && (cost.other ?? []).length === 1 && cost.other![0]!.kind === 'payLife';
  const energyOnly = cost.mana === undefined && (cost.other ?? []).length === 1 && cost.other![0]!.kind === 'payEnergy'; // edh-next-32 (CR 107.14): k energy is ONE payment of k energy
  const plan = planFromCostDefs(lifeOnly ? [{ other: [{ kind: 'payLife', amount: k }] }] : energyOnly ? [{ other: [{ kind: 'payEnergy', amount: k }] }] : Array.from({ length: k }, () => cost), 0);
  const pg = payingGame(g, payer, 'optional');
  const label = `${source}'s effect`;
  performEffectPayment(pg, payer, src, resolveAnyCounts(pg, payer, src, plan, label), label);
  g.log(unit !== undefined ? `${name} pays ${k} ${unit}.` : `${name} pays ${once} ${k === 1 ? 'once' : `${k} times`}.`, { rules, level: 'action' });
  return k;
}

/** The sentence after "pay any amount of {E}" / "any amount of life" in the ability's words, which says what the amount paid does, as " Harnessed Lightning deals that much damage to that creature."; empty when there is none. */
function amountUse(cx: ExecCtx, source: string): string {
  const all = sentencesOf(notesOf(cx).text);
  const at = all.findIndex((x) => /\bany amount of\b/i.test(x));
  const next = at >= 0 ? all[at + 1] : undefined;
  return next !== undefined && /\b(?:that much|that many|the amount)\b/i.test(next) ? ` ${withName(next, source)}` : '';
}

/** A cost said as a question: a cost text that already starts with its verb ("Pay 1 life", "Discard an artifact card") is used as it is, a mana cost gets "pay". */
/**
 * The words of a cost paid `n` times (cumulative upkeep, CR 702.24a): the mana and the life added up ("{3}", "Pay 4 life"); any other part written once, with
 * how many times ("Add {R} (2 times)"), not repeated in a list.
 */
function timesText(plan: CostPlan, n: number): string {
  if (n <= 1 || plan.other.length === 0) return costText(plan);
  const life = plan.other.every((p) => p.kind === 'payLife');
  if (life && plan.mana.length === 0 && !plan.tap && !plan.untap && plan.loyalty === undefined) return `Pay ${plan.other.reduce((k, p) => k + (p.kind === 'payLife' ? p.amount : 0), 0)} life`;
  const per = plan.other.length / n;
  if (!Number.isInteger(per) || plan.mana.length % n !== 0) return costText(plan);
  const once: CostPlan = { ...plan, mana: plan.mana.slice(0, plan.mana.length / n), other: plan.other.slice(0, per) };
  return `${costText(once)} (${n} times)`;
}

function payPhrase(text: string): string {
  return /^[A-Z][a-z]/.test(text) ? text : `pay ${text}`;
}
