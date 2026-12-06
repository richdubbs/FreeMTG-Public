/**
 * Mana pools and mana abilities (CR 106, 605).
 *
 * A mana ability does not use the stack: paying its costs and adding the mana happen at once
 * (CR 605.3b). It can be activated whenever a player has priority and while paying a cost
 * (CR 117.1d, 605.3a).
 */
import { runMap } from '../core/run-bookkeeping';
import type { ActivatedAbilityDef, ManaRestriction, ManaSpentRider, Quantity } from '../types/ability';
import type { PlayerId } from '../types/ids';
import { COLORS, type ManaSymbol, type ManaType } from '../types/mana';
import type { GameObject, GameState, ManaUnit } from '../types/state';
import { STATIC_CONDITION_KINDS, STATIC_QUANTITY_KINDS } from '../statics/match';
import { identityManaColors } from '../statics/commander';
import { readLinkOf } from '../statics/links';
import { moveObject } from '../core/zones';
import { EngineBug, IllegalAction, type Game } from '../core/game';
import type { ActivatedInfo } from './abilities';
import { activatedAbilities, activationZones, findAbility } from './abilities';
import { charsOfObject, shownNameFor } from './characteristics';
import { deny, type Denial } from './denial';
import { cantDo, costUseDenial } from './cant';
import { gameOf, hookpoints } from './hookpoints';
import { manaUnitsOf } from './mana-text';
import { activationRestrictionDenial, isSummoningSickToActivate, summoningSickWhenWords } from './timing';
import { stunInsteadOfUntap } from './status';
import { beginTypedActivation, endTypedActivation } from './typed-activations';
import { turnUpMasked } from './face-down'; // edh-j-675

export const manaText = (types: readonly ManaType[]): string => types.map((t) => `{${t}}`).join('');

/**
 * FAST5X E5 INTERFACE CHANGE (additive): how the engine pays the cost of a mana ability (CR 605.3a-b, 118.3).
 *   - `simple`: only {T}, {Q} and "Sacrifice ~", paid right here, as since milestone 3 (the automatic payer's ordinary sources, rules/sources.ts).
 *   - `converter`: a mana cost (no {X}, Phyrexian or snow symbol) plus at most {T}, {Q} and "Sacrifice ~": a filter or "pay to produce" ability ("{1}, {T}: Add
 *     one mana of any color", Signets, filter lands). The automatic payer may activate it, paying its mana from other mana it plans (rules/convert.ts).
 *   - `byHand`: any other cost the payment code pays ("{T}, Pay 1 life", "Tap an untapped creature you control", "Remove two charge counters", "Sacrifice another
 *     Goblin", "Exile a card from your graveyard", or a mana cost with a Phyrexian or snow symbol): paid through rules/pay.ts#payPlan like the cost of any
 *     other ability (CR 602.2b, 601.2g-h). The automatic payer never activates it: the player chooses to (an action at priority or during a payment).
 *   - `unsupported`: a loyalty cost, an X anywhere in the cost ("Remove X counters": X is announced, CR 107.3a, which no mana ability does here), a cost part
 *     this build can't pay (a `manual` part), or an effect that reads what the cost paid ("the sacrificed creature's mana value", "the tapped creature", X,
 *     the colors spent: CR 608.2h; the mana ability resolves without a stack object that would keep them, effects/mana-ability.ts): the ability is not
 *     offered, never activated half paid or resolved with a wrong amount.
 * model/cap-walk.ts#nativeManaGaps mirrors this on the JSON (capability feature:mana.cost for `unsupported`).
 */
/** edh-top-2 (CR 400.7j, 608.2h): what the payment of a mana ability's cost exiled, by the ids the cards have in exile (rules/pay.ts#Paid.exiled), kept for the resolver. */
export interface ManaCostPaid {
  exiled?: { self?: string; others: string[] };
  /** edh-next-47 (CR 605.3b, 608.2h): the permanents the payment sacrificed, by the ids they had on the battlefield (keys of GameState.lki), kept for the resolver (ObjRef `costSacrificed`). */
  sacrificed?: string[];
  /** edh-j-415 (CR 701.26b, 605.3b, 608.2h): the permanents the payment untapped (an `untapTapped` part), kept for the resolver (ObjRef `costUntapped`). */
  untapped?: string[];
  /** edh-j-356 (CR 106.3, 602.2b; Vazi, Keen Negotiator): the subtypes and types of the source of each mana the payment spent, kept for the `manaAdded` event of the activation. */
  manaFrom?: string[][];
}
export type ManaCostShape = 'simple' | 'converter' | 'byHand' | 'unsupported';

const PLAIN_SYMBOLS: ReadonlySet<ManaSymbol['kind']> = new Set(['generic', 'colored', 'colorless', 'hybrid', 'monoHybrid', 'colorlessHybrid']);

/** FAST5X E5: what a mana ability's effect may not read when its cost is paid by the payment code: the cost's X and objects, the mana spent (see above). */
// CLOUD C8: and what the cost discarded or exiled ("the discarded card", "the exiled creature"): no stack object keeps it for a mana ability (CR 605.3b)
export const COST_READS = /"q":"X"|"ref":"costTapped"|"ref":"costDiscarded"|"ref":"costExiled","self":true|"q":"colorsSpent"/;
/**
 * edh-top-2 (CR 118.3, 605.3b, 608.2h; Food Chain): a mana ability whose effect reads what its own cost exiled ("the exiled creature's mana value", ObjRef `costExiled`
 * of cards other than ~) is a `byHand` ability: the cost is paid by the payment code, which hands the cards it exiled to the resolver (`ManaCostPaid`,
 * ACTIVATING), so the amount is read after the cost, from the cards in exile. It is never planned ahead (`computedManaUnits` would read no cards). Its "self" form
 * (the source itself moved away) stays unsupported, as every other cost-read.
 */
export const readsCostExiled = (def: ActivatedAbilityDef): boolean => JSON.stringify(def.effect).includes('"ref":"costExiled"');
/**
 * edh-next-47 (CR 118.3, 605.3b, 608.2h; Illuminor Szeras, Soldevi Adnate): a mana ability whose effect reads what its own cost sacrificed ("the sacrificed creature's
 * mana value", ObjRef `costSacrificed`) is a `byHand` ability, the same way: the payment code hands the ids it sacrificed to the resolver (`ManaCostPaid.sacrificed`),
 * which reads the permanents as they last existed on the battlefield (CR 608.2h). It is never planned ahead (the amount is unknown before the sacrifice).
 */
export const readsCostSacrificed = (def: ActivatedAbilityDef): boolean => JSON.stringify(def.effect).includes('"ref":"costSacrificed"');
/** What the resolver of a mana ability must be handed after the cost is paid (exiled cards, sacrificed permanents): no amount of it can be planned. */
/** edh-j-415 (CR 701.26b, 605.3b; Benthic Explorers): a mana ability whose effect reads the permanent its own cost untapped ("any type that land could produce") is `byHand` the same way. */
export const readsCostUntapped = (def: ActivatedAbilityDef): boolean => JSON.stringify(def.effect).includes('"ref":"costUntapped"');
export const readsCostPaid = (def: ActivatedAbilityDef): boolean => readsCostExiled(def) || readsCostSacrificed(def) || readsCostUntapped(def);

/**
 * p2-mana-1 (CR 107.1c, 107.3a, 601.2b, 602.2b, 605.3b): the one cost part of a mana ability whose number is the ability's X, "Remove any number of storage
 * counters from ~" / "Remove X charge counters from ~", when nothing else of the cost has an X: the player announces X as the ability is activated (0 up to the
 * counters of that kind on ~), the part is paid with it and the production reads it ("Add {B} for each storage counter removed this way"). Such an ability is
 * activated by hand (`byHand`), never planned by the automatic payer. Undefined for any other cost.
 */
export function counterXPart(def: ActivatedAbilityDef): Extract<NonNullable<ActivatedAbilityDef['cost']['other']>[number], { kind: 'removeCounters' | 'tapUntapped' | 'sacrifice' }> | undefined {
  const cost = def.cost;
  if (cost.loyalty !== undefined || cost.loyaltyX === true || (cost.mana ?? []).some((sym) => sym.kind === 'variable')) return undefined;
  const xs = (cost.other ?? []).filter((p) => JSON.stringify(p).includes('"q":"X"'));
  const p = xs[0];
  if (xs.length !== 1 || p === undefined) return undefined;
  // edh-perms-23 (CR 107.3a, 601.2b, 602.2b, 605.3b; Hazel of the Rootbloom): "Tap X untapped tokens you control": X is announced as the ability is activated (0 up to
  // the untapped permanents that fit), that many are chosen and tapped, and the production reads X ("Add X mana in any combination of colors")
  if (p.kind === 'tapUntapped') return p.other !== true && typeof p.count === 'object' && (p.count as { q?: string }).q === 'X' ? p : undefined;
  // edh-next-97 (CR 107.3a, 601.2b, 602.2b, 605.3b, 701.21a; Springjack Pasture): "Sacrifice X Goats": X is announced as the ability is activated (0 up to the permanents that fit), that many are
  // chosen and sacrificed, and the production reads X ("Add X mana of any one color. You gain X life.")
  if (p.kind === 'sacrifice') return p.self !== true && typeof p.count === 'object' && (p.count as { q?: string }).q === 'X' ? p : undefined;
  if (p.kind !== 'removeCounters' || p.self !== true || p.counter === 'any' || p.among === true || p.filter !== undefined) return undefined;
  if (p.all === true) return undefined; // p2-counters-move-2: "Remove all ... counters" has no X to choose (actions/activate.ts#fixedCounterX); not a mana ability's announced X
  return typeof p.count === 'object' && (p.count as { q?: string }).q === 'X' ? p : undefined;
}

/**
 * edh-j-23 (CR 107.3a, 107.1b, 601.2b, 602.2b, 605.3b; Wizard's Rockets: "{X}, {T}, Sacrifice this artifact: Add X mana in any combination of colors."): the {X} of a mana ability's own mana cost
 * (and nothing else of the cost with an X, no loyalty): X is announced as the ability is activated (0 up to what the rest of the player's mana can pay), the cost is paid with it, and the
 * production reads it. Such an ability is activated by hand (`byHand`), never planned by the automatic payer.
 */
export function manaXCost(def: ActivatedAbilityDef): boolean {
  const cost = def.cost;
  if (cost.loyalty !== undefined || cost.loyaltyX === true) return false;
  const xSyms = (cost.mana ?? []).filter((sym) => sym.kind === 'variable');
  return xSyms.length === 1 && (cost.other ?? []).every((p) => !JSON.stringify(p).includes('"q":"X"')) && JSON.stringify(def.effect).includes('"q":"X"'); // (an X the production never reads is not announced: it stays unsupported)
}

export function manaCostShape(def: ActivatedAbilityDef): ManaCostShape {
  const cost = def.cost;
  if (cost.loyalty !== undefined) return 'unsupported';
  const mana = cost.mana ?? [];
  if (mana.some((sym) => sym.kind === 'variable') && !manaXCost(def)) return 'unsupported';
  const other = cost.other ?? [];
  if (other.some((p) => p.kind === 'manual')) return 'unsupported';
  const selfOnly = other.every((p) => p.kind === 'sacrifice' && p.self === true);
  if (selfOnly && mana.length === 0) return 'simple';
  // p2-mana-1: an X that is only the number of counters one cost part removes from ~ is announced as the ability is activated (counterXPart): paid by hand
  const xOnly = counterXPart(def) !== undefined || manaXCost(def); // edh-j-23: or the X of the ability's own mana cost
  const reads = (v: unknown): boolean => COST_READS.test(xOnly ? JSON.stringify(v).replaceAll('"q":"X"', '') : JSON.stringify(v));
  if (reads(other) || reads(def.effect)) return 'unsupported';
  if (xOnly || readsCostSacrificed(def) || readsCostUntapped(def)) return 'byHand'; // edh-next-47: the production reads what the cost sacrificed (handed to the resolver), so it is never planned as a converter
  if (selfOnly && mana.every((sym) => PLAIN_SYMBOLS.has(sym.kind))) return 'converter';
  return 'byHand';
}

/**
 * FAST5X E5 INTERFACE CHANGE (additive): the cost rules of a mana ability whose cost is not `simple`, installed by rules/pay.ts when it loads (rules/pay.ts and
 * rules/cost.ts import this module, so it can't import them: design 5.4, no cycles). `denial` answers "could the player pay it now" (CR 118.3, 602.2b: a cost
 * that can't be paid can't be begun, CR 605.3a); `pay` pays it (the source's {T}, the mana, then the other parts, CR 601.2g-h). `payWith`: the automatic payer
 * already put the mana for it in the pool and names the types to spend (rules/convert.ts); the player is not asked. A function registry, not game data. Not
 * installed: such abilities are not offered.
 */
export interface ManaCostRules {
  denial: (s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo) => Denial | null;
  pay: (g: Game, player: PlayerId, source: GameObject, info: ActivatedInfo, payWith?: ManaType[], /** p2-mana-1: the announced X of counterXPart */ x?: number) => ManaCostPaid | void;
  /**
   * std-rx28 INTERFACE CHANGE (additive): does another object's static ability increase (or set) the cost of activating this mana ability now ("Activated
   * abilities of sources with the chosen name cost {2} more to activate", Skyseer's Chariot; CR 601.2f, 602.2b, 605.1a)? Such an ability is paid like any other
   * (`shapeNow`), never activated for free.
   */
  increased?: (s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo) => boolean;
  /** edh-perms-23 (CR 107.3a, 601.2b; counterXPart): the most permanents the announced X of a "Tap X untapped ..." part can be now (its candidates, the ability's own {T} counted). */
  maxX?: (s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo) => number;
  /** edh-j-23 (CR 107.3a; manaXCost): the most X the player can pay for the {X} of this mana ability now. */
  maxXMana?: (s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo) => number;
}
let costRules: ManaCostRules | null = null;
export function installManaCostRules(r: ManaCostRules | null): void {
  costRules = r;
}

/**
 * std-rx28 (CR 601.2f, 602.2b, 605.1a): the shape of a mana ability's cost as it would be activated now: a `simple` cost ({T}, "Sacrifice ~") that another object's
 * static ability increases has mana to pay, so it is paid by hand like a `byHand` one (rules/pay.ts adds the increase, statics/costmods.ts#abilityManaCost); with no
 * cost rules installed it can't be paid, and is `unsupported`.
 */
export function manaCostShapeNow(s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo): ManaCostShape {
  const shape = manaCostShape(info.def);
  if (shape !== 'simple' || costRules?.increased === undefined) return shape;
  return costRules.increased(s, player, source, info) ? 'byHand' : shape;
}

/**
 * CR 605.1a, 605.3a, 118.3, 602.2b: a mana ability whose whole cost is {T} and removing a fixed number of counters of one kind from its own source ("{T}, Remove a
 * mining counter from this land: Add one mana of any color.", Gemstone Mine, the depletion lands, Tendo Ice Bridge), with no cost change from another object now.
 * It is used once at most (its {T}), and the removal can be paid exactly when that many counters are on the source (`manaAbilityDenial` checks it), so the automatic
 * payer plans it like a {T} source (rules/sources.ts) and activateManaAbility pays the cost through the cost rules. Not "Remove X ..." (counterXPart), nor a part
 * that removes counters from another object.
 */
export function plannedCounterCost(s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo): boolean {
  const cost = info.def.cost;
  if (cost.tap !== true || cost.untap === true || cost.loyalty !== undefined || cost.loyaltyX === true || (cost.mana ?? []).length > 0) return false;
  const other = cost.other ?? [];
  if (other.length === 0 || !other.every((p) => p.kind === 'removeCounters' && p.self === true && p.counter !== 'any' && typeof p.count === 'number' && p.count >= 1
    && p.filter === undefined && p.among !== true && p.anyNumber !== true && p.all !== true && p.oneOrMore !== true)) return false;
  if (manaCostShape(info.def) !== 'byHand') return false;
  return costRules !== null && costRules.increased?.(s, player, source, info) !== true;
}

/**
 * FAST5X E5 INTERFACE CHANGE (additive): the reader of a mana ability's "Activate only if ..." restriction (CR 602.5b, kept by a mana ability, CR 605.1a), read
 * like any activation restriction (actions/announce-cond.ts, which this module may not import: actions/activate.ts installs it). It answers a Denial, or null
 * when the restriction holds. An `ask` (the controller's attestation) is never accepted for a mana ability: the reader denies it. Not installed: a mana ability
 * with a restriction is not offered.
 */
export type ManaRestrictionReader = (s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo) => Denial | null;
let restrictionReader: ManaRestrictionReader | null = null;
export function installManaRestrictionReader(f: ManaRestrictionReader | null): void {
  restrictionReader = f;
}

/**
 * FAST5X E5: while the payability of a mana ability's cost is being checked (`manaAbilityDenial` of a non-simple cost), the mana sources it may count are the
 * simple ones and the pool only (rules/sources.ts reads this): a filter ability whose cost could be paid only by another filter ability is not offered, which
 * keeps the check finite (no ability asks about itself) and deterministic. Synchronous and restored on exit.
 */
let costCheckDepth = 0;
export const inManaCostCheck = (): boolean => costCheckDepth > 0;

/**
 * CR 605.3c: once a player begins to activate a mana ability, it can't be activated again until it has resolved. The abilities being activated right now,
 * per game state ("<object id>|<ability key>"), so paying a filter ability's mana cost never activates that same ability.
 */
const BEING_ACTIVATED = new WeakMap<GameState, Set<string>>();

/**
 * WP32 INTERFACE CHANGE (additive): what happens right after a mana ability was activated: its triggered mana abilities resolve at once (CR 605.4a). The
 * function gets the index in `g.events` of the activation's `manaAdded` event. core/triggers.ts installs it when it loads (triggers/mana-now.ts finds the
 * abilities, effects/mana-now.ts resolves them); rules/ may import neither (design 5.4). A function registry, not game data. Not installed: nothing happens,
 * which only a module graph without core/triggers.ts sees (it can't collect triggers either).
 */
export type AfterManaActivation = (g: Game, eventIndex: number) => void;
let afterManaActivation: AfterManaActivation | null = null;

export function installTriggeredManaResolver(f: AfterManaActivation): void {
  afterManaActivation = f;
}

/**
 * FAST5X E19 (CR 106.3, 608.2h): the subtypes of the source of mana as it produces it: its characteristics where it is, or its last known information when a
 * cost moved it first (a Treasure sacrificed to add the mana). An ability on the stack has none.
 */
function sourceIsLand(g: Game, source: GameObject): boolean { // edh-j-404 (CR 106.12): a land as the mana ability was activated (a sacrificed one: last known information)
  if (source.kind === 'ability') return false;
  const live = g.s.objects[source.id];
  const chars = live !== undefined && live.zone === source.zone ? charsOfObject(g.s, live) : g.s.lki[source.id]?.chars ?? charsOfObject(g.s, source);
  return chars.types.includes('Land');
}
function sourceSubtypesOf(g: Game, source: GameObject): readonly string[] {
  if (source.kind === 'ability') return [];
  const live = g.s.objects[source.id];
  if (live !== undefined && live.zone === source.zone) return charsOfObject(g.s, live).subtypes;
  return g.s.lki[source.id]?.chars?.subtypes ?? charsOfObject(g.s, source).subtypes;
}

/**
 * Add mana to a player's pool (CR 106.4). `source` is the source of the mana (CR 106.3). `opts.viaActivation` (WP13 INTERFACE CHANGE) marks mana added by
 * activating a mana ability (CR 605.3b): only then does the `manaAdded` event count as an activation for triggers (triggers/normalize.ts).
 */
export function addMana(g: Game, player: PlayerId, types: ManaType[], source: GameObject | undefined, snow: boolean, restriction?: ManaRestriction, opts: { viaActivation?: boolean; keep?: 'endOfCombat' | 'endOfTurn'; exhaust?: boolean; rider?: ManaSpentRider; tapped?: boolean; whenSpent?: ManaUnit['whenSpent']; by?: PlayerId } = {}): ManaType[] {
  const p = g.player(player);
  const running = source !== undefined ? ACTIVATING.get(g) : undefined;
  const byResolver = running !== undefined && running.id === source!.id; // WP31: a resolver-run mana ability (below)
  const viaActivation = opts.viaActivation === true || byResolver;
  // FAST5X E20 (CR 605.1a, 702.177a): the activated mana ability is an exhaust ability ("whenever you activate an exhaust ability", triggers/match.ts)
  const exhaust = viaActivation && (opts.exhaust === true || (byResolver && running.exhaust));
  // std-mana-1 (CR 106.12): the activated mana ability had {T} in its cost: the permanent was tapped for mana ("whenever you tap an artifact for mana")
  const tapped = viaActivation && (opts.tapped === true || (byResolver && running.tap));
  const subtypes = source ? sourceSubtypesOf(g, source) : [];
  // edh-j-404 (CR 106.12; Desolation): the player tapped a land for mana this turn
  if (tapped && source !== undefined && sourceIsLand(g, source)) p.turnStats.tappedLandForMana = true;
  // std-mana-1 (CR 106.12, 614.1a): a permanent tapped for mana may produce more of that mana ("three times as much of that mana instead")
  // edh-misc-2: the factor was read before the costs were paid (activateManaAbility), so a nonland permanent sacrificed as part of the cost, a Treasure, is judged as it was
  // when it was tapped (CR 106.12, 608.2h); a mana ability the engine did not activate reads the permanent still on the battlefield
  // (the rule's own source must still be on the battlefield: a doubler sacrificed as part of the cost no longer replaces anything, CR 113.6, 614.1a)
  const before = tapped && source !== undefined ? FACTOR_BEFORE_COST.get(g)?.get(source.id) : undefined;
  const factor = before !== undefined ? before.reduce((n, [src, v]) => (src === '' || g.s.objects[src]?.zone === 'battlefield' ? n * v : n), 1) : (tapped && source !== undefined && source.zone === 'battlefield' && tapMultiplier ? tapMultiplier(g.s, player, source.id) : 1);
  const original = types;
  if (factor > 1) types = types.flatMap((t) => Array.from({ length: factor }, () => t));
  // edh-next-12 (CR 106.12, 614.1a; Damping Sphere): a land tapped for two or more mana produces {C} instead of any other type and amount (after a multiplier, which is also a
  // replacement of the amount: the player chooses the order, CR 616.1; the one that leaves the least is applied here)
  // Damping Sphere ruling 2022-12-08, CR 616.1: the land's controller chooses the order. Collapsing first and multiplying after gives the most mana, so that order is taken when the
  // land would produce enough without the multiplier; otherwise the multiplied amount is what the collapse applies to
  // edh-next-140 (Contamination): from one mana on, and of the type the effect names ({B}); a multiplier then doubles that one mana (the order that gives the most, CR 616.1)
  if (tapped && source !== undefined && source.zone === 'battlefield' && types.length >= 1) {
    const col = tappedManaCollapseAtNow(g.s, player, source.id);
    if (col !== null && types.length >= col.at) types = original.length >= col.at ? Array.from({ length: Math.max(factor, 1) }, () => col.type) : [col.type];
  }
  // edh-c-72 (CR 106.12, 614.1a; Ritual of Subdual): a land tapped for mana produces {C} instead of any other type, the same amount (after the collapse above, which is already {C})
  // edh-next-45 (Infernal Darkness): or the one type the effect names, {B}
  const onlyType = tapped && source !== undefined && source.zone === 'battlefield' ? tappedManaOnlyColorlessNow(g.s, player, source.id) : null;
  const onlyFrom = onlyType !== null ? tappedManaOnlyFromNow(g.s, player, source!.id) : null; // edh-m-23 (Quarum Trench Gnomes): only this type is replaced
  if (onlyType !== null && onlyFrom !== null) types = types.map((t) => (t === onlyFrom ? onlyType : t));
  else if (onlyType !== null && types.some((t) => t !== onlyType)) { const keepC = tappedManaKeepsColorlessNow(g.s, player, source!.id); types = types.map((t) => (keepC && t === 'C' ? t : onlyType)); }
  // edh-e-156 (CR 106.12, 614.1a, 106.1b; Pulse of Llanowar, Harvest Mage): a land tapped for mana produces mana of a color its controller chooses instead of any other type (one mana
  // only, with Harvest Mage; a multiplier then applies to that one, the order that gives the most, CR 616.1). Applied last: the player picks the order of replacements, and the choice
  // is the one that leaves them a color (the planner's color or the player's decision is used, rules/mana.ts#presetManaType)
  if (tapped && source !== undefined && source.zone === 'battlefield' && types.length >= 1) {
    const choice = tappedManaColorChoiceNow(g.s, player, source.id);
    if (choice !== null) {
      // one choice for each mana the land would produce (one, with Harvest Mage); a multiplier's extra mana is of the color chosen for the mana it multiplies
      // ruling 2004-10-04 (Pulse of Llanowar): all the mana one land produces is of a single color of the player's choice
      const units = 1;
      const per = choice.collapse ? Math.max(factor, 1) : types.length;
      const chosen: ManaType[] = [];
      for (let i = 0; i < units; i++) { const c = colorOfChoice(g, player, source); for (let j = 0; j < per; j++) chosen.push(c); }
      types = chosen;
    }
  }
  // edhj514 (CR 106.4, 614.1a; False Dawn): colored mana the player's spells and abilities would add is another type instead, the same amount (applied after the replacements above)
  const becomes = coloredManaBecomesNow(g.s, opts.by ?? player); // `by`: the controller of the spell or ability that adds the mana (a trigger or ability that gives it to another player), else the player who gets it
  if (becomes !== null) types = recolorMana(types, becomes);
  for (const type of types) {
    const unit: ManaUnit = { type };
    if (source) unit.sourceId = source.id;
    if (subtypes.length > 0) unit.sourceSubtypes = [...subtypes]; // FAST5X E19 (CR 106.3): "mana from a Treasure", as the source was when it produced it
    if (snow) unit.snow = true;
    if (restriction) unit.restriction = structuredClone(restriction); // CR 106.6: spent only as the restriction says (enforced by the payment code)
    if (opts.rider) unit.rider = structuredClone(opts.rider); // std-mana-1 (CR 106.6): a rider on the spell it is spent on (actions/cast.ts#applySpentRiders)
    if (opts.whenSpent) unit.whenSpent = structuredClone(opts.whenSpent); // std-copy-3 (CR 106.6, 603.2): "When that mana is spent to cast ..." (actions/cast.ts)
    if (opts.keep) unit.keep = opts.keep; // FAST5 MX6: firebending's mana lasts until end of combat (CR 702.189a; core/steps.ts#endOfStepCleanup)
    p.manaPool.push(unit);
  }
  const costFrom = viaActivation && source !== undefined ? COST_MANA_FROM.get(g) : undefined; // edh-j-356
  const manaFrom = costFrom !== undefined && costFrom.id === source!.id ? costFrom.from : undefined;
  if (manaFrom !== undefined) COST_MANA_FROM.delete(g);
  g.emit({ type: 'manaAdded', player, mana: types, ...(source ? { sourceId: source.id } : {}), ...(viaActivation ? { viaActivation: true as const } : {}), ...(manaFrom !== undefined ? { manaFrom } : {}), ...(exhaust ? { exhaust: true as const } : {}), ...(tapped ? { tapped: true as const } : {}) });
  return types; // the mana actually added, after the replacements above (CR 106.12, 614.1a)
}

/** edh-e-156 (CR 106.12, 614.1a): the color a land's controller chooses for mana it produces "of a color of your choice": the payer's (or the payment decision's) color, else asked. */
function colorOfChoice(g: Game, player: PlayerId, source: GameObject): ManaType {
  const options: ManaType[] = [...COLORS];
  return presetManaType(g, options) ?? g.choose({ kind: 'chooseColor', player, prompt: `Choose the color of mana ${charsOfObject(g.s, source).name} produces.`, options, rules: ['CR 106.12', 'CR 614.1a', 'CR 106.1b'] }).color;
}

/**
 * WP31: a mana ability whose mana is decided as it resolves (`addMana` with `dynamic`: "one mana of the chosen color", "X mana of any one color", or any other
 * step beside `addMana`) has no units this module can read (rules/mana-text.ts#manaUnitsOf). Its effect is run by the interpreter's handlers, without the
 * stack (CR 605.3b), through this resolver, which effects/mana-ability.ts installs; the mana it adds counts as added by activating it (`ACTIVATING`, the
 * `viaActivation` of the `manaAdded` event, CR 605.3b). Before WP31 such an activation paid its costs and added nothing.
 */
/**
 * std-mana-1 (CR 106.12, 614.1a): the factor of "it produces three times as much of that mana instead" for a permanent tapped for mana (statics/hooks.ts#
 * tapManaMultiplier, installed by effects/mana-ability.ts so this module does not import the statics provider). Not installed: 1.
 */
type TapManaMultiplier = (s: GameState, player: PlayerId, source: string) => number;
let tapMultiplier: TapManaMultiplier | null = null;
type TapManaMultiplierSources = (s: GameState, player: PlayerId, source: string) => [string, number][];
let tapSources: TapManaMultiplierSources | null = null;
/** edh-misc-2 (CR 106.12, 614.1a): per game, the tapManaMultiplier factor of a mana ability being activated, read before its costs were paid (a Treasure is sacrificed in them). */
const FACTOR_BEFORE_COST = runMap<Map<string, [string, number][]>>();
/**
 * edh-next-12 (CR 106.12, 614.1a; Damping Sphere): the least amount of mana at which a land tapped for mana produces {C} instead (statics/hooks.ts#tappedManaCollapseAt, installed
 * by effects/mana-ability.ts like the multiplier). Not installed: null (no such effect).
 */
type TappedManaCollapse = (s: GameState, player: PlayerId, source: string) => { at: number; type: ManaType } | null; // edh-next-140: and the type of the one mana (Contamination)
let tappedCollapse: TappedManaCollapse | null = null;
export function installTappedManaCollapse(f: TappedManaCollapse | null): void {
  tappedCollapse = f;
}
export function tappedManaCollapseAtNow(s: GameState, player: PlayerId, source: string): { at: number; type: ManaType } | null {
  return tappedCollapse ? tappedCollapse(s, player, source) : null;
}
/**
 * edh-c-72 (CR 106.12, 614.1a; Ritual of Subdual): does a land tapped for mana produce {C} instead of any other type (statics/hooks.ts#tappedManaOnlyColorless, installed by
 * effects/mana-ability.ts like the collapse)? Not installed: false.
 */
type TappedManaOnlyColorless = (s: GameState, player: PlayerId, source: string) => ManaType | null; // edh-next-45: the type it produces instead ('C' for Ritual of Subdual)
let tappedOnlyColorless: TappedManaOnlyColorless | null = null;
export function installTappedManaOnlyColorless(f: TappedManaOnlyColorless | null): void {
  tappedOnlyColorless = f;
}
/** edhj514 (CR 106.4, 614.1a; False Dawn): the type the colored mana a player adds becomes instead (statics/hooks.ts#coloredManaBecomes, installed by effects/mana-ability.ts); not installed: null. */
type ColoredManaBecomes = (s: GameState, player: PlayerId) => ManaType | null;
let coloredBecomes: ColoredManaBecomes | null = null;
export function installColoredManaBecomes(f: ColoredManaBecomes | null): void {
  coloredBecomes = f;
}
export function coloredManaBecomesNow(s: GameState, player: PlayerId): ManaType | null {
  return coloredBecomes ? coloredBecomes(s, player) : null;
}
/** edhj514: the colored types of a mana list become `to`; {C} stays (CR 105.1, 106.1b). */
export function recolorMana(types: ManaType[], to: ManaType): ManaType[] {
  return types.map((t) => (t === 'C' ? t : to));
}
type TappedManaOnlyFrom = (s: GameState, player: PlayerId, source: string) => ManaType | null;
let tappedOnlyFrom: TappedManaOnlyFrom | null = null;
export function installTappedManaOnlyFrom(f: TappedManaOnlyFrom | null): void {
  tappedOnlyFrom = f;
}
/** edh-m-23 (Quarum Trench Gnomes): the one type the land's replacement applies to; null: every type. */
export function tappedManaOnlyFromNow(s: GameState, player: PlayerId, source: string): ManaType | null {
  return tappedOnlyFrom ? tappedOnlyFrom(s, player, source) : null;
}
export function tappedManaOnlyColorlessNow(s: GameState, player: PlayerId, source: string): ManaType | null {
  return tappedOnlyColorless ? tappedOnlyColorless(s, player, source) : null;
}
/**
 * edh-e-156 (CR 106.12, 614.1a; Pulse of Llanowar, Harvest Mage): does a land tapped for mana produce mana of a color its controller chooses instead (statics/hooks.ts#tappedManaColorChoice,
 * installed by effects/mana-ability.ts like the collapse)? `collapse`: one mana only. Not installed: null.
 */
type TappedManaColorChoice = (s: GameState, player: PlayerId, source: string) => { collapse: boolean } | null;
let tappedColorChoice: TappedManaColorChoice | null = null;
type TappedKeepsColorless = (s: GameState, player: PlayerId, source: string) => boolean;
let tappedKeepsColorless: TappedKeepsColorless | null = null;
export function installTappedManaKeepsColorless(f: TappedKeepsColorless | null): void {
  tappedKeepsColorless = f;
}
/** edh-e-156 (Hall of Gemstone): the single-type replacement of this land leaves {C} alone. */
export function tappedManaKeepsColorlessNow(s: GameState, player: PlayerId, source: string): boolean {
  return tappedKeepsColorless ? tappedKeepsColorless(s, player, source) : false;
}
export function installTappedManaColorChoice(f: TappedManaColorChoice | null): void {
  tappedColorChoice = f;
}
export function tappedManaColorChoiceNow(s: GameState, player: PlayerId, source: string): { collapse: boolean } | null {
  return tappedColorChoice ? tappedColorChoice(s, player, source) : null;
}
/** CR 106.12, 614.1a: the factor `addMana` multiplies the mana of `player` tapping `source` for mana by (1 when nothing multiplies it), for the payment planner. */
export function tapManaMultiplierNow(s: GameState, player: PlayerId, source: string): number {
  return tapMultiplier ? tapMultiplier(s, player, source) : 1;
}
export function installTapManaMultiplier(f: TapManaMultiplier | null, sources: TapManaMultiplierSources | null = null): void {
  tapMultiplier = f;
  tapSources = sources;
}

export type ManaAbilityResolver = (g: Game, player: PlayerId, source: GameObject, info: ActivatedInfo) => void;
let manaResolver: ManaAbilityResolver | null = null;
export function installManaAbilityResolver(f: ManaAbilityResolver | null): void {
  manaResolver = f;
}
/** The source whose mana ability is being activated in this game right now, and whether it is an exhaust ability (per Game: deterministic, nothing kept across runs). */
/** edh-j-356 (CR 106.3, 602.2b): per game, where the mana that paid the cost of the mana ability being activated came from; the activation's `manaAdded` event takes it (once). */
const COST_MANA_FROM = runMap<{ id: string; from: string[][] }>();
const ACTIVATING = runMap<{ id: string; exhaust: boolean; tap: boolean; x?: number; preset?: ManaType[]; paid?: ManaCostPaid }>();

/**
 * the next type the payer (or the player, in the payment decision) already chose for the mana ability the resolver is running now
 * (`activateManaAbility`'s `colors` / `color`), when it is one of `options`; it is used once. Read by effects/handlers/cards-mana.ts before it asks.
 */
export function presetManaType(g: Game, options: readonly ManaType[]): ManaType | undefined {
  const preset = ACTIVATING.get(g)?.preset;
  const i = preset ? preset.findIndex((t) => options.includes(t)) : -1;
  return i < 0 ? undefined : preset!.splice(i, 1)[0];
}
/** p2-mana-1: the X announced for the mana ability the resolver is running now (counterXPart), read by effects/mana-ability.ts's context; undefined otherwise. */
export function activatingX(g: Game): number | undefined {
  return ACTIVATING.get(g)?.x;
}
/** The source of the mana ability the resolver is running now (`activateManaAbility`, CR 605.3b), whose own line names the mana it adds; undefined otherwise. */
export function activatingManaSource(g: Game): string | undefined {
  return ACTIVATING.get(g)?.id;
}
/** edh-top-2: what the cost of the mana ability the resolver is running now exiled (read by ObjRef `costExiled`, effects/mana-ability.ts's context); undefined otherwise. */
export function activatingPaid(g: Game): ManaCostPaid | undefined {
  return ACTIVATING.get(g)?.paid;
}

/**
 * Whether `player` can activate this mana ability of `source` right now (controller, zone, {T}/{Q} state, summoning sickness, and "can't activate"
 * effects). CR 605.1a makes a mana ability an ordinary activated ability, so CR 602.5 restrictions (Null Rod, Cursed Totem, Collector Ouphe) apply to it
 * unless the restriction says otherwise (Pithing Needle: "unless they're mana abilities", which the statics provider decides). This is the single choke point
 * of the activation list, `activateManaAbility` and the auto-payer's source discovery (rules/sources.ts).
 * FAST5X E5: also the ability's own restrictions (CR 605.1a, 602.5b, 602.5d: "Activate only if ...", "only once each turn", "only as a sorcery"), CR 605.3c
 * (not while it is being activated), and whether its whole cost can be paid now (CR 118.3, 605.3a: a mana cost, life, other permanents; `manaCostShape`).
 */
export function manaAbilityDenial(s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo): Denial | null {
  // edh-mana-keywords-1 (CR 113.6m, 605.1a, 602.2): "Exile this card from your hand: Add {G}." (the Spirit Guides) works in the hand only, for the card's owner, who
  // holds it (a card in a hand has no controller); every other mana ability works on the battlefield, for its controller
  if (source.zone === 'hand' && info.def.zone?.length === 1 && info.def.zone[0] === 'hand') {
    if (source.owner !== player) return deny('You can only activate abilities of cards in your own hand.', 'CR 602.2');
  } else if (source.zone === 'graveyard' && info.def.zone?.length === 1 && info.def.zone[0] === 'graveyard') {
    // edhd65-mana-ability-graveyard (CR 113.6m, 605.1a, 602.2; Jack-o'-Lantern): "{1}, Exile this card from your graveyard: Add one mana of any color." works in the graveyard only,
    // for the card's owner (a card in a graveyard has no controller)
    if (source.owner !== player) return deny('You can only activate abilities of cards in your own graveyard.', 'CR 602.2');
  } else {
    if (source.zone !== 'battlefield' || !activationZones(info.def).includes('battlefield')) return deny('Mana abilities of permanents can only be activated while the permanent is on the battlefield.', 'CR 113.6');
    // edh-j-166 (CR 602.2, 602.2a; Mana Cache): "Any player may activate this ability": a mana ability without {T} or {Q} in its cost is activated by any player, who controls it while it is activated
    const anyone = info.def.anyPlayer === true && !info.def.cost.tap && !info.def.cost.untap && !(info.def.cost.other ?? []).some((p) => 'self' in p && p.self === true && p.kind !== 'removeCounters'); // (a cost on the object itself, such as sacrificing it, only its controller can pay; counters are removed by whoever activates)
    if (source.controller !== player && !anyone && foreignTapRestriction(s, player, source, info) === undefined) return deny('You can only activate abilities of permanents you control.', 'CR 602.2');
    if (source.phasedOut) return deny('That permanent is phased out.', 'CR 702.26b');
  }
  const hook = hookpoints.canActivate(gameOf(s), source.id, info.key, player); // CR 602.5, 605.1a (rules/hookpoints.ts)
  if (hook) return hook;
  if (BEING_ACTIVATED.get(s)?.has(`${source.id}|${info.key}`)) return deny('That mana ability is being activated: it can\'t be activated again until it has resolved.', 'CR 605.3c');
  // FAST5X E5 (CR 605.1a, 602.5b, 602.5d): a mana ability keeps its printed restrictions ("Activate only once each turn", "only as a sorcery", "only if ...")
  const restricted = activationRestrictionDenial(s, player, source, info.key, info.def);
  if (restricted) return restricted;
  if (info.def.onlyIf !== undefined || info.def.limit !== undefined || info.def.anyPlayer === true) { // (edh-j-166: anyPlayer too, so the reader checks that this build reads the form)
    if (!restrictionReader) return deny("This engine build can't read the restriction of this mana ability, so it is not offered.", 'CR 602.5b', 'CR 605.1a');
    const r = restrictionReader(s, player, source, info);
    if (r) return r;
  }
  // edh-d-111 review (CR 107.3a, 602.2b; Rasputin, the Oneiromancer): "Remove one or more <kind> counters from ~" needs at least one such counter on the source: none, not offered
  const oneOrMore = counterXPart(info.def);
  if (oneOrMore?.kind === 'removeCounters' && oneOrMore.oneOrMore === true && (source.counters[oneOrMore.counter] ?? 0) < 1) return deny(`There is no ${oneOrMore.counter} counter on it to remove.`, 'CR 107.3a', 'CR 602.2b');
  const cost = info.def.cost;
  const shape = manaCostShapeNow(s, player, source, info); // std-rx28: a cost increase of another object makes a {T} cost one to pay
  if (shape === 'unsupported') return deny('This mana ability has a cost the engine can not pay yet.', 'CR 605.3a');
  const c = charsOfObject(s, source);
  if (cost.tap || cost.untap) {
    if (cost.tap && source.tapped) return deny(`${shownNameFor(source, c, true)} is already tapped.`, 'CR 118.3', 'CR 602.2');
    if (cost.untap && !source.tapped) return deny(`${shownNameFor(source, c, true)} is already untapped.`, 'CR 118.3', 'CR 602.2');
    if (isSummoningSickToActivate(s, source, c)) return deny(`${shownNameFor(source, c, true)} ${summoningSickWhenWords(s.turn.number, [source.controlledSinceTurn])}, so you can't use its {T} abilities yet (summoning sickness).`, 'CR 302.6', 'CR 602.5a');
  }
  const cantUntap = cost.untap ? cantDo(s, 'untap', source.id) : null; // WP31: CR 107.6, 614.17b
  if (cantUntap) return deny(`${c.name} can't untap, so its {Q} cost can't be paid.`, 'CR 107.6', 'CR 614.17b');
  if (shape !== 'simple') {
    // FAST5X E5 (CR 605.3a, 118.3, 602.2b): the whole cost, as the payment code will pay it; mana counted from the pool and the simple sources only (see
    // `inManaCostCheck`)
    if (!costRules) return deny('This engine build can\'t pay the cost of this mana ability, so it is not offered.', 'CR 605.3a');
    costCheckDepth++;
    try {
      return costRules.denial(s, player, source, info);
    } finally {
      costCheckDepth--;
    }
  }
  for (const part of cost.other ?? []) {
    if (part.kind !== 'sacrifice' || !part.self) return deny('This mana ability has a cost the engine can not pay yet.', 'CR 605.3a');
    const cant = costUseDenial(s, player, source.id, 'sacrifice', undefined, true); // edh-next-18: a cost of activating; WP31: "can't be sacrificed", "can't leave the battlefield" (CR 701.21a, 614.17b)
    if (cant) return deny(`${c.name} can't be sacrificed, so this mana ability can't be activated. ${cant.message}`, 'CR 701.21a', 'CR 614.17b');
  }
  return null;
}

/**
 * edh-j-324 (CR 106.6, 605.1a, 609.4; Piracy: "Until end of turn, you may tap lands you don't control for mana. Spend this mana only to cast spells."): may `player` activate this mana ability of
 * a permanent they do not control, and with what restriction on the mana (`{}`: none)? Only a permission from a spell or ability (hookpoints.tapsForMana) and only a mana ability that is {T} alone,
 * adds mana of fixed types and has no restriction, rider, trigger or link of its own, so nothing in it reads its controller. Undefined: no.
 */
export function foreignTapRestriction(s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo): { restriction?: ManaRestriction } | undefined {
  if (source.controller === player || source.zone !== 'battlefield') return undefined;
  const d = info.def;
  const c = d.cost;
  if (c.tap !== true || c.untap === true || c.mana !== undefined || c.loyalty !== undefined || c.loyaltyX === true || (c.other?.length ?? 0) > 0) return undefined;
  const st = d.effect.steps[0];
  if (d.effect.steps.length !== 1 || st?.op !== 'addMana') return undefined;
  if (st.restriction !== undefined || st.rider !== undefined || st.whenSpent !== undefined || st.keep !== undefined || st.dynamic !== undefined || st.link !== undefined || st.ofYourChoice === true || st.who.ref !== 'you') return undefined;
  if (unitOptions(info).length === 0) return undefined;
  const grant = hookpoints.tapsForMana(gameOf(s), player, source.id);
  if (grant === null) return undefined;
  return grant === true ? {} : { restriction: grant };
}

/** The restriction on the mana `player` adds by activating this mana ability of `source`: the permission's when they do not control it (Piracy), else the ability's own. */
export function manaRestrictionFor(s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo): ManaRestriction | undefined {
  return source.controller !== player ? foreignTapRestriction(s, player, source, info)?.restriction : restrictionOf(info);
}

/** The restriction on the mana a mana ability adds (its `addMana` steps), or undefined when the mana is unrestricted. */
export function restrictionOf(info: ActivatedInfo): ManaRestriction | undefined {
  const steps = info.def.effect.steps;
  for (const st of steps) if (st.op === 'addMana' && st.restriction) return st.restriction;
  return undefined;
}

/** std-mana-1 (CR 106.6): the rider on the mana a mana ability adds ("If that mana is spent on a Dragon creature spell, it gains haste until end of turn"). */
export function riderOf(info: ActivatedInfo): ManaSpentRider | undefined {
  for (const st of info.def.effect.steps) if (st.op === 'addMana' && st.rider) return st.rider;
  return undefined;
}

/** std-copy-3 (CR 106.6, 603.2): the triggered ability "When that mana is spent to cast ..." the mana of a mana ability carries (its addMana step's `whenSpent`). */
export function whenSpentOf(info: ActivatedInfo, controller: PlayerId, source: GameObject): ManaUnit['whenSpent'] {
  for (const st of info.def.effect.steps) if (st.op === 'addMana' && st.whenSpent) return { ...structuredClone(st.whenSpent), controller, sourceId: source.id };
  return undefined;
}

/** std-mkm (CR 500.5, 106.4): "Until end of turn, you don't lose this mana as steps and phases end" said by a mana ability (the `keep` of its addMana step). */
export function keepOf(info: ActivatedInfo): 'endOfCombat' | 'endOfTurn' | undefined {
  for (const st of info.def.effect.steps) if (st.op === 'addMana' && st.keep) return st.keep;
  return undefined;
}

/** The options of each unit of a mana ability. */
export function unitOptions(info: ActivatedInfo): ManaType[][] {
  return manaUnitsOf(info.def) ?? [];
}

/**
 * PAY1 INTERFACE CHANGE (additive): reads the amount of a mana ability whose amount is computed ("Add X mana of any one color, where X is ~'s power", Mona
 * Lisa, Science Geek; "where X is the number of Elves on the battlefield", Wirewood Channeler) exactly as the interpreter will when the ability resolves: the
 * same evaluator, in the same context as the resolver above (no stack object, no targets, no event). effects/mana-ability.ts installs it next to the
 * resolver. A function registry, not game data. Not installed: such abilities are left to the player, as before.
 */
export type ManaAmountReader = (s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo, count: Quantity) => number | undefined;
let amountReader: ManaAmountReader | null = null;
export function installManaAmountReader(f: ManaAmountReader | null): void {
  amountReader = f;
}

/**
 * edh-mana-keywords-3 INTERFACE CHANGE (additive), CR 106.1, 106.7, 605.3b: reads the units of a mana ability whose types come from the game state ("one mana of any
 * color among legendary creatures you control", "one mana of any type that a land you control could produce"), as the interpreter will when it resolves
 * (effects/handlers/cards-mana.ts#plannedProduction), so the automatic payer and the castability check offer it. Installed by effects/mana-ability.ts; not
 * installed: such abilities are left to the player, as before.
 */
export type ManaProductionReader = (s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo, step: unknown) => { units: ManaType[][]; oneType: boolean } | undefined;
let productionReader: ManaProductionReader | null = null;
export function installManaProductionReader(f: ManaProductionReader | null): void {
  productionReader = f;
}

/**
 * True when every quantity and condition in `node` depends only on the game state (statics/match.ts's kinds): no event, no question to a player. An amount
 * that reads whether permanents are tapped is left out: paying the ability's {T} cost changes it, so it could not be planned before the payment.
 */
function stateOnly(node: unknown): boolean {
  if (Array.isArray(node)) return node.every(stateOnly);
  if (node === null || typeof node !== 'object') return true;
  const o = node as Record<string, unknown>;
  if ('tapped' in o) return false;
  if (typeof o['q'] === 'string' && !STATIC_QUANTITY_KINDS.has(o['q'])) return false;
  if (typeof o['cond'] === 'string' && !STATIC_CONDITION_KINDS.has(o['cond'])) return false;
  return Object.values(o).every(stateOnly);
}

const CHOSEN_COLOR_NAMES: Readonly<Record<string, ManaType>> = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G', colorless: 'C' };
/** A chosen color as a mana type ("green" or "G"), as the resolver reads it; undefined when nothing usable was chosen. */
function chosenManaType(v: string | undefined): ManaType | undefined {
  if (v === undefined) return undefined;
  const t = CHOSEN_COLOR_NAMES[v.toLowerCase()] ?? v.toUpperCase();
  return t === 'C' || (COLORS as readonly string[]).includes(t) ? (t as ManaType) : undefined;
}

/** The number of fixed productions of a mana ability's one `addMana` step ("Add {U} or {C}{U}": 2); 1 for any other ability. */
export function manaProductionCount(info: ActivatedInfo): number {
  const steps = info.def.effect.steps;
  const st = steps.length === 1 ? steps[0]! : undefined;
  return st !== undefined && st.op === 'addMana' && st.dynamic?.kind === 'oneOf' ? Math.max(1, st.dynamic.options.length) : 1;
}
function oneOfProduction(options: readonly (readonly ManaType[])[], given: readonly ManaType[]): readonly ManaType[] | undefined {
  const key = (u: readonly ManaType[]): string => [...u].sort().join('');
  const holds = (u: readonly ManaType[]): boolean => { const left = [...u]; return given.every((t) => { const i = left.indexOf(t); if (i < 0) return false; left.splice(i, 1); return true; }); };
  return options.find((o) => key(o) === key(given)) ?? options.find(holds) ?? options[0];
}

/** A mana ability's units once its computed amount is known; `oneType`: every unit is the same type, chosen among the unit's options ("any one color"). */
export interface ComputedUnits {
  units: ManaType[][];
  oneType: boolean;
  /** The types each unit may be (whatever the amount). */
  options: ManaType[];
}

/**
 * PAY1: the units of a mana ability whose amount is computed, read now. The amount is determined as the ability resolves (CR 106.1, 605.3b), which is at
 * once, with nothing in between, so it is known when the payment is planned (CR 601.2g-h). Only the plain shape is read: one unconditional `addMana` step
 * for its controller with "any color" (each unit chosen on its own), "any one color" (one choice for every unit) or one fixed type, and an amount that
 * depends on the game state only. Anything else (the mana spent, a second step, an amount that asks a player) is null: the player
 * activates it by hand, as before.
 */
export function computedManaUnits(s: GameState, player: PlayerId, source: GameObject, info: ActivatedInfo, production?: number | readonly ManaType[]): ComputedUnits | null {
  const steps = info.def.effect.steps;
  if (steps.length !== 1 || !amountReader) return null;
  const st = steps[0]!;
  if (st.op !== 'addMana' || st.units !== undefined || !st.dynamic || st.guard || st.who.ref !== 'you') return null;
  const d = st.dynamic;
  // edh-mana-keywords-3 (CR 106.1, 106.7): the colors among objects and what lands could produce, read from the state (effects/handlers/cards-mana.ts#plannedProduction)
  if ((d.kind === 'colorsOf' || d.kind === 'eachColorAmong' || d.kind === 'couldProduce') && productionReader) {
    if (!stateOnly(d)) return null;
    const read = productionReader(s, player, source, info, st);
    if (read === undefined) return null;
    return { units: read.units, oneType: read.oneType, options: [...new Set(read.units.flat())] };
  }
  // edhj337 (CR 106.1, 605.1a; Adarkar Unicorn: "Add {U} or {C}{U}."): one of the fixed productions: `production` names it (its index, as rules/sources.ts plans each one,
  // or the types the payer gave the activation: the production of exactly those types, else the first that holds them all); none named, the first
  if (d.kind === 'oneOf') {
    const chosen = typeof production === 'number' ? d.options[production] : production === undefined ? d.options[0] : oneOfProduction(d.options, production);
    return chosen === undefined || chosen.length === 0 ? null : { units: chosen.map((t) => [t]), oneType: false, options: [...new Set(chosen)] };
  }
  // CR 106.1b, 607.2d: "one mana of the chosen color" (and "{W} or one mana of the chosen color"): the color the linked ability chose, read from the source's link store, as
  // effects/handlers/cards-mana.ts reads it when the ability resolves; nothing chosen and no listed type, no mana
  if (d.kind === 'chosen') {
    if (d.noted === true || d.all === true || d.drafted !== undefined || !stateOnly(d.count)) return null;
    const raw = amountReader(s, player, source, info, d.count);
    if (raw === undefined || !Number.isFinite(raw)) return null;
    const n = Math.max(0, Math.floor(raw));
    const picked = chosenManaType(readLinkOf(s, source, d.link)?.values?.[0]);
    const options = [...new Set<ManaType>([...(d.or ?? []), ...(picked === undefined ? [] : [picked])])];
    if (options.length === 0) return { units: [], oneType: false, options };
    return { units: Array.from({ length: n }, () => [...options]), oneType: false, options };
  }
  if (d.kind !== 'anyColor' && d.kind !== 'anyOneColor' && d.kind !== 'ofType' && d.kind !== 'commanderIdentity' && d.kind !== 'circled') return null;
  if (d.kind === 'anyOneColor' && d.otherGroup !== undefined) return null; // edh-d-22: two choices of color (the second depends on the first); the player activates it
  if (d.kind === 'anyColor' && d.distinct === true) return null; // edh-mana-keywords-3: "two mana of different colors" is one choice across the units; the player activates it
  if (!stateOnly(d.count)) return null;
  // M11-1, CR 903.4, 903.4f, 702.124c: "any color in your commander's color identity": exactly those colors; none (nothing to offer) without a commander or
  // with a colorless identity; an identity the game was not given is left to the player (the resolver asks by hand, never a guess)
  const identity = d.kind === 'commanderIdentity' ? identityManaColors(s, player) : null;
  if (identity === 'unknown') return null;
  const raw = amountReader(s, player, source, info, d.count);
  if (raw === undefined || !Number.isFinite(raw)) return null;
  const n = Math.max(0, Math.floor(raw)); // as effects/handlers/cards-util.ts#cardCount does for the resolver: an amount of mana is never negative
  const options: ManaType[] =
    d.kind === 'ofType' ? [d.type]
    : d.kind === 'circled' ? [] // edh-j-747: no circled color is recorded
    : identity !== null ? [...identity]
    : (d.kind === 'anyOneColor' || d.kind === 'anyColor') && d.from !== undefined ? [...d.from] // FAST5 T48: "X {G} or X {W}"; r3-cost: "{R} or {G} for each"
    : [...COLORS];
  if (options.length === 0) return { units: [], oneType: false, options }; // CR 903.4f: that part of the ability does nothing
  return { units: Array.from({ length: n }, () => [...options]), oneType: d.kind === 'anyOneColor', options };
}

export interface ActivateOptions {
  /** Color for every unit that has a choice. */
  color?: ManaType;
  /** Color per unit (index = unit); takes priority over `color`. */
  colors?: ManaType[];
  /** If a choice is needed and no color was given: true asks the player (decision), false rejects the action. */
  ask?: boolean;
  /**
   * FAST5X E5 INTERFACE CHANGE (additive): the mana cost of a `converter` ability is paid with these types from the pool, without asking (the automatic payer
   * put them there for it, rules/convert.ts). Absent: the player is asked to pay it (a `payCost` decision, CR 605.3a).
   */
  payWith?: ManaType[];
  /** The X of the ability's cost (counterXPart) the automatic payer planned (rules/mana-pre.ts): announced without asking while it is still allowed. */
  x?: number;
}

/**
 * PAY1: the type of each unit of a computed mana ability from the activation's options (at least one type is given). "Any one color" takes one type for
 * every unit, and two different types are refused (null). "Any color" takes a type per unit; a unit beyond the given list (the amount grew since the
 * payment was planned) takes `color`, else the last type given: extra mana stays in the pool.
 */
function presetTypes(c: ComputedUnits, opts: ActivateOptions): ManaType[] | null {
  const given = opts.colors && opts.colors.length > 0 ? opts.colors : [opts.color!];
  if (c.oneType) {
    const t = given[0]!;
    return given.every((x) => x === t) ? c.units.map(() => t) : null;
  }
  // edh-mana-keywords-3 review: a unit with one option (each color among, CR 106.1) is that type whatever color the player gave for the source
  return c.units.map((u, i) => (u.length === 1 ? u[0]! : given[i] ?? opts.color ?? given[given.length - 1]!));
}

/**
 * FAST5X E5 (CR 602.5b, 605.1a): a mana ability with an activation limit counts its activations as actions/activate.ts counts any ability's: per turn in
 * `turnActivations`, "only once" on the object (a new object has its use back, CR 400.7). Abilities without a limit are not counted (nothing reads it).
 */
const READS_ACTIVATED = new WeakMap<object, boolean>();
/** edh-h-35: does this mana ability's effect read the Quantity `activatedThisTurn`? (cached per definition) */
function readsActivatedThisTurn(info: ActivatedInfo): boolean {
  let r = READS_ACTIVATED.get(info.def);
  if (r === undefined) { r = JSON.stringify(info.def.effect).includes('"q":"activatedThisTurn"'); READS_ACTIVATED.set(info.def, r); }
  return r;
}
function countActivation(g: Game, sourceId: string, info: ActivatedInfo): void {
  const limit = info.def.limit;
  // edh-h-35 (CR 602.2, 605.1a; Farrelite Priest): ... or its effect reads how many times it has been activated this turn ("If this ability has been activated four or more times
  // this turn, ...", Quantity `activatedThisTurn`): counted before the effect runs, so the activation being resolved is one of them (as actions/activate.ts counts)
  if (limit?.per === 'turn' || readsActivatedThisTurn(info)) {
    const k = `${sourceId}|${info.key}`;
    g.s.turnActivations[k] = (g.s.turnActivations[k] ?? 0) + 1;
  }
  const live = g.maybeObj(sourceId);
  if (limit?.per === 'game' && live) live.chosen = { ...(live.chosen ?? {}), [`limit:${info.key}`]: (Number(live.chosen?.[`limit:${info.key}`] ?? 0) || 0) + 1 };
}

/**
 * Activate a mana ability: pay its costs (tap, sacrifice itself) and add the mana at once (CR 605.3b).
 * Returns the mana produced.
 */
export function activateManaAbility(g: Game, player: PlayerId, sourceId: string, key: string, opts: ActivateOptions = {}): ManaType[] {
  // edh-h-97 (CR 605.3b, 113.3c, 608.2; Sacred Ground review): a mana ability activated while something resolves is its own ability and its cost (a land sacrificed for mana) is its own: not caused by the
  // spell or ability that is resolving
  const outer = g.causingController;
  g.causingController = null;
  try {
    return activateManaAbilityNow(g, player, sourceId, key, opts);
  } finally {
    FACTOR_BEFORE_COST.get(g)?.delete(sourceId);
    g.causingController = outer;
  }
}
function activateManaAbilityNow(g: Game, player: PlayerId, sourceId: string, key: string, opts: ActivateOptions): ManaType[] {
  const source = g.maybeObj(sourceId);
  if (!source) throw new IllegalAction('That object is not here.');
  const info = findAbility(g.s, sourceId, key);
  if (!info || info.def.kind !== 'activated' || !info.def.isMana) throw new IllegalAction('That is not a mana ability.', ['CR 605.1a']);
  const mana = info as ActivatedInfo;
  const d = manaAbilityDenial(g.s, player, source, mana);
  if (d) throw new IllegalAction(d.message, d.rules);
  if (mana.def.cost.tap && tapSources) { // edh-misc-2: only an ability with {T} in its cost taps the permanent for mana (CR 106.12)
    const m = FACTOR_BEFORE_COST.get(g) ?? new Map<string, [string, number][]>();
    FACTOR_BEFORE_COST.set(g, m);
    m.set(source.id, tapSources(g.s, player, source.id));
  }

  // Decide the type of each unit before paying anything. (A dynamic ability decides as it resolves, through the resolver: WP31.)
  // PAY1: an ability whose amount is computed, activated with its type(s) given (the auto-payer's plan, or the player's color), adds the given type(s)
  // instead of asking again (CR 106.1b, 605.3b). Its amount is read after its costs are paid, as the resolver reads it (rules/mana.ts#computedManaUnits).
  const xPart = counterXPart(mana.def); // p2-mana-1: its amount reads the X announced below, never planned ahead
  const xMana = manaXCost(mana.def); // edh-j-23: the X of its own mana cost, announced below
  // edh-e-156 (CR 106.12, 614.1a; Pulse of Llanowar, Harvest Mage): a land tapped for mana produces a color of its controller's choice instead: the type the ability names is not asked or checked
  // (the color is given by the payer, or chosen when the mana is added: addMana)
  const colorChoice = mana.def.cost.tap === true && source.zone === 'battlefield' ? tappedManaColorChoiceNow(g.s, player, source.id) : null;
  const computed = xPart === undefined && !readsCostPaid(mana.def) && manaUnitsOf(mana.def) === null && (opts.color !== undefined || (opts.colors?.length ?? 0) > 0) ? computedManaUnits(g.s, player, source, mana, opts.colors && opts.colors.length > 0 ? opts.colors : [opts.color!]) : null;
  if (computed && colorChoice === null) {
    const given = presetTypes(computed, opts);
    if (given === null) throw new IllegalAction(`${charsOfObject(g.s, source).name} adds mana of one color only.`, ['CR 106.1b']);
    const bad = [...(opts.colors ?? []), ...(opts.color !== undefined ? [opts.color] : [])].find((t) => !computed.options.includes(t));
    if (bad !== undefined) throw new IllegalAction(`${charsOfObject(g.s, source).name} can't produce {${bad}} with that ability.`, ['CR 106.1b']);
  }
  let dynamic = (manaUnitsOf(mana.def) === null || xPart !== undefined || xMana) && computed === null;
  if (dynamic && !manaResolver) throw new EngineBug('activateManaAbility: no resolver for a mana ability decided as it resolves (effects/mana-ability.ts was not loaded)');
  const units = computed || dynamic ? [] : unitOptions(mana); // a computed amount is read once the costs are paid (below)
  const produced: ManaType[] = [];
  // a filter land ("Add {B}{B}, {B}{G}, or {G}{G}.") asks once per unit: the question says which unit it is, or the second looks like the first again
  const toAsk = units.filter((options, i) => options.length > 1 && (opts.colors?.[i] ?? opts.color) === undefined).length;
  let asked = 0;
  units.forEach((options, i) => {
    let t: ManaType | undefined = options.length === 1 ? options[0] : opts.colors?.[i] ?? opts.color;
    if (colorChoice !== null) {
      produced.push(t ?? options[0]!);
      return;
    }
    if (t === undefined) {
      if (!opts.ask) throw new IllegalAction(`Choose which type of mana ${charsOfObject(g.s, source).name} produces.`, ['CR 106.1b']);
      t = g.choose({
        kind: 'chooseColor',
        player,
        prompt: `Choose a type of mana for ${charsOfObject(g.s, source).name}${toAsk > 1 ? ` (mana ${++asked} of ${toAsk})` : ''}.`,
        options: [...options],
        cancellable: true,
        rules: ['CR 605.3b'],
      }).color;
    }
    if (!options.includes(t)) throw new IllegalAction(`${charsOfObject(g.s, source).name} can't produce {${t}} with that ability.`, ['CR 106.1b']);
    produced.push(t);
  });

  // edh-next-124 (CR 602.2, 605.1a; Tezzeret, Betrayer of Flesh, ruling 2022-02-18): a mana ability's activation begins too (rules/typed-activations.ts); its marks go once its cost is paid
  const typedMarks = beginTypedActivation(g.s, player, source);
  const sourceNow: GameObject = source; // (the narrowing above, for the function below)
  try {
    return payAndProduce();
  } finally {
    endTypedActivation(g.s, typedMarks);
  }
  function payAndProduce(): ManaType[] {
  const source = sourceNow;
  const fromHand = source.zone === 'hand' || source.zone === 'graveyard'; // edhd65: the graveyard form exiles the card too; edh-mana-keywords-1: its cost moves it out of the hand
  const fromZone = source.zone;
  const logStart = g.s.log.length; // the cost line of a card that exiles itself for its mana ("exiles ~ (cost of ...)") becomes the one line of the activation (tapLog)
  const c = charsOfObject(g.s, source);
  const snow = c.supertypes.includes('Snow'); // CR 107.4h: mana produced by a snow source is snow mana
  const shape = manaCostShapeNow(g.s, player, source, mana); // std-rx28
  let announcedX: number | undefined; // p2-mana-1 (counterXPart)
  let costPaid: ManaCostPaid | undefined; // edh-top-2: what the cost exiled
  const sacrifice = (mana.def.cost.other ?? []).some((p) => p.kind === 'sacrifice' && p.self === true);
  const name = shownNameFor(source, c);
  if (shape === 'simple') {
    if (mana.def.cost.tap) {
      turnUpMasked(g, source.id); // edh-j-675
      source.tapped = true;
      g.emit({ type: 'tapped', objectId: source.id });
    }
    if (mana.def.cost.untap && !stunInsteadOfUntap(g, source.id)) { // CR 122.1d (T20)
      source.tapped = false;
      g.emit({ type: 'untapped', objectId: source.id });
    }
    if (sacrifice) moveObject(g, source.id, 'graveyard', { cause: 'sacrifice' });
  } else {
    // FAST5X E5 (CR 605.3a-c, 602.2b, 601.2g-h): the cost is paid like any ability's (its mana may need other mana abilities, which the player may activate
    // now); this ability can't be activated again until it has resolved (CR 605.3c)
    if (!costRules) throw new EngineBug('activateManaAbility: no cost rules for a mana ability with a non-simple cost (rules/pay.ts was not loaded)');
    const key = `${source.id}|${mana.key}`;
    const active = BEING_ACTIVATED.get(g.s) ?? new Set<string>();
    BEING_ACTIVATED.set(g.s, active);
    active.add(key);
    try {
      // p2-mana-1 (CR 107.1c, 601.2b, 602.2b): "Remove any number of storage counters from ~": the number is announced first, 0 up to the counters on it
      if (xPart !== undefined) {
        // edh-perms-23: or the untapped permanents the part could tap (installed by rules/pay.ts: its candidates for this part, the {T} of this ability already counted)
        const have = xPart.kind === 'tapUntapped' || xPart.kind === 'sacrifice' ? (costRules.maxX?.(g.s, player, source, mana) ?? 0) : source.counters[xPart.counter] ?? 0;
        const what = xPart.kind === 'tapUntapped' ? `untapped permanents do you tap for ${name}` : xPart.kind === 'sacrifice' ? `permanents do you sacrifice for ${name}` : `${xPart.counter} counters do you remove from ${name}`;
        // edh-d-111 (CR 107.1c, 107.3a, 602.2b; Rasputin, the Oneiromancer): "Remove one or more dream counters from ~" is at least one (`oneOrMore`): none to remove, no activation
        const least = xPart.kind === 'removeCounters' && xPart.oneOrMore === true ? 1 : 0;
        if (have < least) throw new IllegalAction(`${name} needs at least ${least} ${xPart.kind === 'removeCounters' ? xPart.counter : ''} counter to remove.`, ['CR 107.3a', 'CR 602.2b']);
        announcedX = have === least ? least : opts.x !== undefined && Number.isInteger(opts.x) && opts.x >= least && opts.x <= have ? opts.x : g.choose({ kind: 'chooseNumber', player, prompt: least === 0 ? `How many ${what}? (X, up to ${have})` : `How many ${what}? (X, ${least} up to ${have})`, min: least, max: have, cancellable: true, rules: ['CR 107.1c', 'CR 601.2b', 'CR 602.2b'] }).n;
        if (!Number.isInteger(announcedX) || announcedX < least || announcedX > have) throw new IllegalAction(`Choose a number from ${least} to ${have}.`, ['CR 601.2b']);
      }
      // edh-j-23 (CR 107.3a, 602.2b; Wizard's Rockets): the X of the ability's own mana cost: 0 up to what can be paid for it now
      if (xMana) {
        const have = costRules.maxXMana?.(g.s, player, source, mana) ?? 0;
        announcedX = have === 0 ? 0 : opts.x !== undefined && Number.isInteger(opts.x) && opts.x >= 0 && opts.x <= have ? opts.x : g.choose({ kind: 'chooseNumber', player, prompt: `What is X for ${name}'s mana ability? (up to ${have})`, min: 0, max: have, cancellable: true, rules: ['CR 107.3a', 'CR 602.2b'] }).n;
        if (!Number.isInteger(announcedX) || announcedX < 0 || announcedX > have) throw new IllegalAction(`Choose a number from 0 to ${have}.`, ['CR 601.2b']);
      }
      costPaid = costRules.pay(g, player, source, mana, opts.payWith, announcedX) ?? undefined;
      if (costPaid?.manaFrom !== undefined) COST_MANA_FROM.set(g, { id: source.id, from: costPaid.manaFrom }); // edh-j-356: read once by addMana for the activation's event
    } finally {
      active.delete(key);
    }
  }
  countActivation(g, source.id, mana);
  const exhaust = mana.def.keyword === 'exhaust'; // FAST5X E20 (CR 702.177a): an exhaust mana ability is still "an exhaust ability"
  if (computed) {
    const now = computedManaUnits(g.s, player, source, mana, opts.colors && opts.colors.length > 0 ? opts.colors : [opts.color!]); // CR 605.3b: the amount as the ability resolves, after its costs were paid
    const types = now ? presetTypes(now, opts) : null;
    if (types) produced.push(...types);
    else dynamic = true; // no longer readable: the resolver decides, as before PAY1
  }
  let firstEvent = -1;
  if (dynamic) {
    const pool = g.player(player).manaPool;
    const before = pool.length;
    firstEvent = g.events.length;
    const preset = [...(opts.colors ?? []), ...(opts.color !== undefined ? [opts.color] : [])];
    ACTIVATING.set(g, { id: source.id, exhaust, tap: mana.def.cost.tap === true, ...(announcedX !== undefined ? { x: announcedX } : {}), ...(costPaid?.exiled !== undefined || costPaid?.sacrificed !== undefined || costPaid?.untapped !== undefined ? { paid: costPaid } : {}), ...(preset.length > 0 ? { preset } : {}) });
    try {
      manaResolver!(g, player, source, mana); // CR 605.3b: at once, without the stack
    } finally {
      ACTIVATING.delete(g);
    }
    const after = g.player(player).manaPool;
    for (let i = before; i < after.length; i++) produced.push(after[i]!.type); // (no spread: a pool can hold more mana than a call can take arguments)
  }
  const tapLog = (types: ManaType[]): void => {
    if (fromHand) {
      // Simian Spirit Guide: one line, "exiles ~ from their hand for {R}", in place of the line of its exile cost (CR 605.3b)
      const costLine = g.s.log.slice(logStart).find((e) => e.text.startsWith(`${g.player(player).name} exiles ${name} (cost of `));
      if (costLine !== undefined) { costLine.text = `${g.player(player).name} exiles ${name} from their ${fromZone} for ${types.length === 0 ? 'no mana' : manaText(types)}.`; return; }
    }
    const verb = fromHand ? 'exiles' : sacrifice ? 'sacrifices' : mana.def.cost.tap === true ? 'taps' : 'activates';
    // CR 106.1b, 605.3b: a source that could have made another type of mana says which it made, "Breeding Pool (blue)", as the folded payment line shows no mana
    const shown = verb === 'taps' && types.length > 0 && couldMakeOther(g.s, source, mana, types, colorChoice !== null || units.some((u) => u.length > 1) || (computed?.options.length ?? 0) > 1 || (dynamic && types.some((t) => t !== 'C'))) ? `${name} (${manaWords(types)})` : name;
    if (verb === 'taps' && types.length > 0 && joinTapLine(g, player, shown, types)) return;
    g.log(`${g.player(player).name} ${verb} ${name} for ${types.length === 0 ? 'no mana' : manaText(types)}.`, { rules: ['CR 605.3b'], level: 'info', ...(verb === 'taps' && types.length > 0 ? { taps: { player, names: [shown], mana: [...types] } } : {}) });
  };
  if (!dynamic) {
    // edh-e-156: the colors the payer gave are the player's choices for a land that produces a color of their choice (presetManaType, read by addMana)
    const presetColors = colorChoice !== null ? [...(opts.colors ?? []), ...(opts.color !== undefined ? [opts.color] : [])] : [];
    if (presetColors.length > 0) ACTIVATING.set(g, { id: source.id, exhaust, tap: true, preset: presetColors });
    try {
      // as addManaByActivation, with the log line between: it names the mana actually added, after the replacements of addMana (CR 106.12, 614.1a), and comes before
      // whatever the triggered mana abilities it triggers do
      const keep = keepOf(mana), rider = riderOf(mana), whenSpent = whenSpentOf(mana, player, source);
      addMana(g, player, produced, source, snow, manaRestrictionFor(g.s, player, source, mana), { viaActivation: true, exhaust, tapped: mana.def.cost.tap === true, ...(keep ? { keep } : {}), ...(rider ? { rider } : {}), ...(whenSpent ? { whenSpent } : {}) }); // only the id is used, which survives the sacrifice
      const at = g.events.length - 1; // the manaAdded event just emitted
      const added = g.events[at];
      tapLog(added?.type === 'manaAdded' ? added.mana : produced);
      afterManaActivation?.(g, at);
    } finally {
      if (presetColors.length > 0) ACTIVATING.delete(g);
    }
    return produced;
  }
  tapLog(produced);
  // W3 integration (WP31 resolver + WP32 triggered mana abilities): the resolver's first `manaAdded` event of this activation (marked `viaActivation` through
  // ACTIVATING) is the activation that triggers triggered mana abilities, once (CR 605.1b, 605.4a). If the resolver added nothing, the ability was still
  // activated: an empty `manaAdded` event stands for it, as for a manual mana ability that adds nothing (addManaByActivation).
  for (let i = firstEvent; i < g.events.length; i++) {
    const e = g.events[i]!;
    if (e.type === 'manaAdded' && e.viaActivation === true) {
      afterManaActivation?.(g, i);
      return produced;
    }
  }
  addManaByActivation(g, player, [], source, snow, manaRestrictionFor(g.s, player, source, mana), exhaust, undefined, undefined, mana.def.cost.tap === true);
  return produced;
  }
}

/**
 * WP32 review INTERFACE CHANGE (additive): the mana a mana ability adds as it is activated (CR 605.3b), by the engine (`activateManaAbility`) or by hand
 * (actions/activate.ts#activateManualMana, a mana ability the recognizer does not understand). Its `manaAdded` event is the activation (CR 605.1b: what
 * triggers a triggered mana ability, triggers/normalize.ts), and the triggered mana abilities it triggers resolve now, before anything else, even in the middle
 * of a payment (CR 605.4a). `types` may be empty (the player added nothing by hand): the ability was still activated.
 */
export function addManaByActivation(g: Game, player: PlayerId, types: ManaType[], source: GameObject, snow: boolean, restriction?: ManaRestriction, exhaust = false, keep?: 'endOfCombat' | 'endOfTurn', rider?: ManaSpentRider, tapped = false, whenSpent?: ManaUnit['whenSpent']): void {
  addMana(g, player, types, source, snow, restriction, { viaActivation: true, exhaust, tapped, ...(keep ? { keep } : {}), ...(rider ? { rider } : {}), ...(whenSpent ? { whenSpent } : {}) }); // std-mkm: `keep` (keepOf); std-copy-3: `whenSpent`
  afterManaActivation?.(g, g.events.length - 1); // the manaAdded event just emitted
}

/** Types a pool contains (for display and the mana-empties tests). */
export function poolTypes(s: GameState, player: PlayerId): ManaType[] {
  return (s.players.find((p) => p.id === player)?.manaPool ?? []).map((u) => u.type);
}

/**
 * CR 605.3b: tapping one more permanent for mana right after the newest log line told the same player tapping others for mana joins that line:
 * "One taps Forest, Forest and Island for {G}{G}{U}." in place of three lines.
 */
function joinTapLine(g: Game, player: PlayerId, name: string, types: readonly ManaType[]): boolean {
  const last = g.s.log.at(-1);
  if (last?.taps === undefined || last.taps.player !== player || last.turn !== g.s.turn.number || last.privateText !== undefined) return false;
  const names = [...last.taps.names, name];
  const mana = [...last.taps.mana, ...types];
  // a new entry in place of the old one: log entries are shared between copies of a state and never edited
  g.s.log[g.s.log.length - 1] = { ...last, text: `${g.player(player).name} taps ${nameList(names)} for ${manaText(mana)}.`, taps: { player, names, mana } };
  return true;
}

/** "Forest", "Forest and Island", "Forest, Forest and Island". */
export const nameList = (names: readonly string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)!}`);

/**
 * CR 601.2h: a mana payment spending exactly the mana the newest log line told the same player tapping for (nothing else from the pool) is told in that
 * line: "One pays {1}{G} by tapping Forest and Forest." in place of "One taps Forest and Forest for {G}{G}." and "One pays {1}{G} with {G}{G}.".
 */
export function foldPaymentIntoTaps(g: Game, player: PlayerId, costWords: string, spent: readonly ManaType[]): boolean {
  const last = g.s.log.at(-1);
  if (last?.taps === undefined || last.taps.player !== player || last.turn !== g.s.turn.number || last.privateText !== undefined) return false;
  const key = (xs: readonly ManaType[]): string => [...xs].sort().join(',');
  if (spent.length === 0 || key(spent) !== key(last.taps.mana)) return false;
  const { taps, ...rest } = last;
  g.s.log[g.s.log.length - 1] = { ...rest, text: `${g.player(player).name} pays ${costWords} by tapping ${nameList(taps.names)}.`, rules: [...new Set([...(last.rules ?? []), 'CR 601.2h'])] };
  return true;
}

/**
 * CR 106.1b, 605.3b: the source made one type of mana where it could have made another: one of its units had a choice (Breeding Pool's "{G} or {U}", "any
 * color"), or another of its mana abilities makes a type it did not make (Llanowar Wastes's {C} and its {B} or {G}).
 */
function couldMakeOther(s: GameState, source: GameObject, info: ActivatedInfo, made: readonly ManaType[], chose: boolean): boolean {
  if (chose) return true;
  if (source.zone !== 'battlefield') return false;
  for (const a of activatedAbilities(s, source)) {
    if (a.key === info.key || !a.def.isMana) continue;
    for (const st of a.def.effect.steps) if (st.op === 'addMana' && Array.isArray(st.units) && (st.units as ManaType[][]).some((u) => u.some((t) => !made.includes(t)))) return true;
  }
  return false;
}

const MANA_WORDS: Record<ManaType, string> = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green', C: 'colorless' };
const COUNT_WORDS = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** "blue", "green and blue", "three green", for the mana one source made. */
export function manaWords(types: readonly ManaType[]): string {
  const counts = new Map<ManaType, number>();
  for (const t of types) counts.set(t, (counts.get(t) ?? 0) + 1);
  return nameList([...counts].map(([t, n]) => (n === 1 ? MANA_WORDS[t] : `${COUNT_WORDS[n] ?? String(n)} ${MANA_WORDS[t]}`)));
}
