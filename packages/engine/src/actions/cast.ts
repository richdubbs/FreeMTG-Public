/**
 * Casting a spell (CR 601.2a-i). The action names the card, optionally a face (split half, adventure,
 * modal double-faced back face) and a method (an alternative cost such as "flashback" or "evoke"). Everything else
 * is asked as cancellable decisions in the order of the rules, so cancelling reverses the whole action (CR 734.1).
 *
 *   601.3   permission: zone, card type, timing, face, payability and targets are checked first
 *   601.2a  the card moves to the stack (a new object, CR 400.7); the caster controls it
 *   601.2b  the way it is cast (alternative cost = the method, CR 118.9), optional additional costs (kicker, buyback, entwine; mandatory ones are simply added,
 *           CR 118.8), modes (CR 700.2; the kicked / entwined choice comes first because it can change how many modes, CR 601.4), the value of X
 *   601.2c  targets (counts, distinctFrom, groupLimit, onlyIf, chooser), 601.2d the division
 *   601.2f  total cost = base (mana cost or alternative cost) + additional costs + mode costs, then cost modifiers (statics/costmods.ts, WP16), then payment options
 *   601.2g-h  payment (rules/pay.ts)
 *   601.2i  the spell becomes cast: events, log, spells-cast count
 *
 * Owner: WP7. The costs a card offers come from its `additionalCost` / `alternativeCost` statics (actions/cast-options.ts).
 *
 * X (CR 107.3a): announced when ANY cost that will be paid has one (the mana cost, an alternative cost, a mandatory or chosen additional cost, the cost of a chosen
 * mode); every one of those costs is built again with the announced X (`planFromCostDefs`).
 *
 * DEVIATIONS from the design, on purpose:
 *   - EMERGE (CR 702.119) is native here, keyed on the alternative cost NAMED "emerge" (a cost with a sacrifice part), not a `paymentOptions` hook (design 7.3 / 8.2.6):
 *     the PaymentOption contract reduces the mana by a fixed amount per object, while emerge reduces it by the sacrificed creature's MANA VALUE, which is known only
 *     once the creature is named (CR 702.119c, at announcement, before the total cost is determined). The reduction is applied to the TOTAL cost (CR 601.2f).
 *     A keyword expansion for emerge must therefore produce `alternativeCost { name: 'emerge', cost: { mana, other: [sacrifice a creature] } }`.
 *   - Restricted mana (CR 106.6, Cavern of Souls) is enforced where the mana providers are built (rules/sources.ts `buildProviders`, `spendAllows`), not in the solver
 *     (design 15.2): the solver only sees providers that may pay, which is equivalent and keeps the Hungarian matching unchanged.
 *   - "That spell can't be countered" leaves `FLAG_CANT_BE_COUNTERED` in `StackInfo.flags` of the spell; `hookpoints.canBeCountered` consumers (WP10 / WP16) read that flag.
 */
import { oracleTextsOf } from '../rules/ability-label';
import type { Action } from '../types/actions';
import type { AbilityDef, CostDef, CounterSpec, Destination, EffectProgram, EffectStep, KeywordAbilityDef, ObjectFilter, Quantity } from '../types/ability';
import type { CardDef } from '../types/card';
import type { PayCostDecision } from '../types/decisions';
import type { ObjectId, PlayerId } from '../types/ids';
import { castOriginOf, type CastOrigin, type CostsPaid, type GameObject, type GameState, type ManaUnit, type ObjHandle, type StackTargetChoice, type TargetChoice } from '../types/state';
import { findObjects, matchesFilter } from '../rules/filter';
import { filterCtxOutside, filterMentionsX } from '../rules/filter-env';
import { permitOnUseTrigger, putReflexiveTrigger, rewindEvents } from '../triggers/stack';
import { holdStill } from '../statics/stable-scope';
import { keywordRegistry } from '../keywords/registry';
import { Game, IllegalAction } from '../core/game';
import { moveObject } from '../core/zones';
import { canSee, cardLine, seenPublicly, seersOf } from '../core/view';
import { charsOfObject, combinedChars, faceChars, getChars, hasKeyword, hasSubtype, hasType, ptNumbers, type BaseChars, type Chars } from '../rules/characteristics';
import { charAbilitiesOfBase, keywordsOfAbilities, printedKeywordExpansions } from '../statics/abilities';
import { auraTargetProgram } from '../rules/attachment';
import { castRestrictionDenial, castRestrictionOf, isCastRestrictionLine } from '../rules/cast-restriction';
import { colorSymbolCount, type ManaSymbol, type OnlyXColors } from '../types/mana';
import { hasColorlessSymbol, addPlans, costText, applyOnlyX, costFilterHasX, manaCostText, costHasX, countX, emptyPlan, payableXs, planFromCostDef, planFromCostDefs, substituteX, type CostPlan, type CostX, type PlanPart } from '../rules/cost';
import { hasRestrictedMana, type SpendContext } from '../rules/sources';
import { candidatesFor, programFiltersMentionX, specsFeasibility } from '../rules/targets';
import { deny, assertAllowed, throwDenial, type Denial } from '../rules/denial';
import { distinctHistory, happenedCountOf, happenedPlayersOf, opponentsAttackedCount, opponentsAttackedNow } from '../rules/history';
import { gameOf, hookpoints } from '../rules/hookpoints';
import { payPlan, resolveAnyCounts, type Paid } from '../rules/pay';
import { applyAssist, applyPaymentOptions, emergePayableCandidates, emergeReduction, offeringReduction, payableWithOptions, reduceGeneric } from '../rules/payment-options';
import { partCandidates } from '../rules/cost-pick';
import { castsOnlySorcerySpeed, castTiming, flashWithoutOffTimingPermit, sorceryTiming, splitSecondDenial } from '../rules/timing';
import { announceCond, type AnnounceEnv } from './announce-cond';
import { NoPayableTargets, specRequired, withFixedCounts } from './announce-targets';
import { noTargetWithReasons } from '../rules/untargetable';
import { CLEAVE, effectFor } from '../effects/cleave';
import { OVERLOAD, overloadablePrograms } from '../effects/overload';
import { allSpecs, announceTargets, chooseModes, chooseX, describeTargets, effectivePrograms, emitBecameTarget, modeCosts, modeTargetTexts, modesDenial, modesWords, programsDenial } from './announce';
import { CAST_OPTION_PROVIDERS, castOptionProvider, castOptionsOf, isKickerName, type AdditionalOption, type AlternativeOption, type CastOptionProvider, type CastOptions } from './cast-options';
import { announceSplice } from './cast-splice';
import { evalCount } from '../effects/eval';
import { announceFlex, announceFlexUnderFloor, flexVariants, floorOf } from './cast-floor';
import { announceMandatoryCosts, announceMandatoryTypeChoices, announceExtraManaCounters, announceOptionalCosts, commanderTaxCost, countCap, groupedCostsDenial, ungroupedMandatoryCosts, withAnnouncedCount } from './cast-costs';
import { commanderOfCard, isCommander } from '../statics/commander';
import { costModIsNil, costModsFor, costQuantity, modifyMana, type CostModHit } from '../statics/costmods';
import { spellTargetTotal } from '../rules/target-total';
import { charsViewOf, overlayAsSpell, ruleContext, spellAbilityGrantsPossible } from '../statics/rule-sources';
import { evalQuantity } from '../statics/match';
import { otherGraveyardsPermitted, namedPermitPlayedTapped, namedPermitIncreaseUnlessTargets, onCastPermits, anyManaColorPermit, colorlessAnyColorPermit, anyManaTypePermit, type GrantedAlternative, grantedAlternatives, graveyardInsteadPermit, graveyardMethod, graveyardMethodIndex, graveyardPermitUses, type GraveyardUse, isGrantedAltMethod, isLinkedFreeMethod, isNamedFreeMethod, lifeCostOf, linkedPermitLifeCost, linkedPermitUses, type LinkedUse, namedPermit, namedPermitAdventureOnly, namedPermitIncrease, namedPermitSpellKeyword, namedPermitReduce, namedPermitTypesAllow, namedSingleKey, outsideCastUses, paidCastPermitted, playPermitted, staticAnyManaType, topPermitFor, topPermitWays, type TopUse } from '../statics/play-permits';
import { installResolutionCaster, type ResolutionCastOptions } from '../effects/cast-hook';
import { cloneState } from '../util/clone';
import { EFFECT_FACE_DOWN, EFFECT_FACE_DOWN_MASK } from './cast-opt/face-down'; // edh-j-675
import { definedSpellX, opponentXs, recordCastChecks } from './cast-checks';
import { anyTypeChoiceWaiting, lockAsCastGrants, lockNextSpellKeywords, takeNextSpellRiders, useAnyTypeChoice } from '../core/turn-effects';
import { applySpentRiders, giveSpellKeywordUntilEot } from '../core/mana-riders';
import { emitCrime, recordSpellMana } from '../rules/crime';

/**
 * Faces of a layout that a player may choose to cast. Back faces of transform/flip/meld cards are never cast (CR 712.8c, 710.2), except that an effect that
 * casts a transforming double-faced card "transformed" casts only its back face (CR 712.11a; FXC). Any other card can't be cast transformed: no face.
 */
function castableFaces(def: CardDef, transformed = false): number[] {
  if (transformed) return def.layout === 'transform' && def.faces.length > 1 ? [1] : [];
  switch (def.layout) {
    case 'split': // CR 709.3
    case 'adventure': // CR 716.3
    case 'modal_dfc': // CR 712.11b
      return def.faces.map((_, i) => i);
    default:
      return [0];
  }
}

export function keywordOf(c: Chars, keyword: string): KeywordAbilityDef | undefined {
  for (const a of c.abilities) if (a.def.kind === 'keyword' && a.def.keyword === keyword) return a.def;
  return undefined;
}

/**
 * The spell abilities of a face (CR 113.3a): the programs that run when the spell resolves. An Aura spell also requires a target,
 * which its enchant ability defines (CR 303.4a); it has no steps because attaching is part of entering the battlefield (CR 303.4f).
 */
export function spellPrograms(c: Chars, cleaved = false): EffectProgram[] {
  // std-ry3 (CR 601.2c, 702.113b): `faceChars` holds printed abilities only, so the spell abilities a printed keyword stands for (awaken's land target) are
  // expanded here, as castOptionsOf does for costs; a keyword already expanded in `c` is not expanded twice. They follow the printed abilities, as in the
  // characteristics of the spell on the stack (statics/abilities.ts#charAbilitiesOfBase), so the announced targets line up with core/resolve.ts's programs
  const expanded = new Set(c.abilities.flatMap((a) => (a.parent !== undefined ? [a.parent] : [])));
  const all = [...c.abilities, ...printedKeywordExpansions(c.abilities.filter((a) => !expanded.has(a.key)), c)];
  const programs = withModalKeywords(c, all.flatMap((a) => (a.def.kind === 'spell' ? [effectFor(a.def, cleaved)] : [])));
  const aura = auraTargetProgram(c);
  return aura ? [aura, ...programs] : programs;
}

/**
 * M6-5a: a keyword that modifies how many modes are chosen (the keyword data's `modifies: {kind: 'modal', chooseAll: {when}}`): entwine, CR 702.42a "You may
 * choose all modes of this spell instead of just the number specified. If you do, you pay an additional [cost]". It becomes the modal spec's `override`
 * (all modes when the entwine cost was announced, CR 601.2b, 601.4), which actions/announce.ts reads. A spec that already has an override of its own keeps it
 * (no printed card has both); the override is read only while announcing, so the resolution is unchanged (CR 700.2).
 */
function withModalKeywords(c: Chars, programs: EffectProgram[]): EffectProgram[] {
  // edh-mana-keywords-2 (CR 702.120a): escalate: its cost is paid for each mode chosen beyond the first (`ModeSpec.escalate`, read by announce.ts#modeCosts); several escalate
  // abilities on one spell (or one with an unreadable cost) limit it to one mode, below (fail closed)
  const escalates = c.keywords.filter((k) => keywordRegistry.get(k.keyword)?.modifies?.kind === 'escalate' && keywordRegistry.get(k.keyword)?.status === 'implemented' && k.cost !== undefined);
  const hasEscalate = c.keywords.some((k) => keywordRegistry.get(k.keyword)?.modifies?.kind === 'escalate' && keywordRegistry.get(k.keyword)?.status === 'implemented');
  // an escalate that can't be read (two of them, or a cost that didn't parse) allows one mode only: extra modes are never free
  if (hasEscalate && escalates.length !== 1) programs = programs.map((p) => (p.modes ? { ...p, modes: { ...p.modes, min: 1, max: 1 } } : p));
  if (escalates.length === 1) programs = programs.map((p) => (p.modes && p.modes.escalate === undefined ? { ...p, modes: { ...p.modes, escalate: JSON.parse(JSON.stringify(escalates[0]!.cost)) as NonNullable<typeof p.modes.escalate> } } : p));
  const whens = c.keywords.flatMap((k) => {
    const m = keywordRegistry.get(k.keyword)?.modifies;
    return m !== undefined && m.kind === 'modal' && keywordRegistry.get(k.keyword)?.status === 'implemented' ? [m.chooseAll.when] : [];
  });
  if (whens.length === 0) return programs;
  return programs.map((p) => {
    if (!p.modes || p.modes.override) return p;
    const all = p.modes.options.length;
    return { ...p, modes: { ...p.modes, override: { when: whens.length === 1 ? whens[0]! : { cond: 'any', of: whens }, min: all, max: all } } };
  });
}

/** The flag a spell cast with Cavern of Souls mana carries in `StackInfo.flags` (CR 106.6): "that spell can't be countered". Read by `hookpoints.canBeCountered` consumers. */
export const FLAG_CANT_BE_COUNTERED = 'cantBeCountered';

export interface CastInfo {
  object: GameObject;
  face: number;
  chars: Chars;
  method: string | undefined;
  /** The base cost has an X (the mana cost, or the alternative cost when one is used, CR 107.3a); X in an additional cost or a mode's cost is found when those are chosen. */
  baseHasX: boolean;
  /** Both halves of a split card with fuse are cast together (CR 702.102a). */
  fused: boolean;
  programs: EffectProgram[];
  /** The mana cost or alternative cost for a given X (601.2f before additional costs); `'unannounced'` before X is announced (rules/cost.ts#CostX). */
  base: (x: CostX) => CostPlan;
  /** The alternative cost being used (`method`), CR 118.9. */
  alt?: AlternativeOption;
  /** Every additional cost of the card, optional and mandatory (CR 118.8). */
  additional: AdditionalOption[];
  /** M6-0 (m6 design 2.6): the cast option provider of `method` (face down, back face, prototype, prepare, mutate), when the method is one. */
  provider?: CastOptionProvider;
  /**
   * FAST5X E14 INTERFACE CHANGE (additive): cast from the top of the library by a once-each-turn permission ("Once each turn, you may cast ... from the top
   * of your library", CR 601.3): the key of its counter in `GameState.turnActivations`, spent as the card moves to the stack (statics/play-permits.ts).
   */
  topOnce?: string;
  /** edh-h-68 (CR 603.2, 603.12; The Fourth Doctor): the "When you do, ..." of the top-card permission this spell was cast with (PermissionDef.onUse). */
  topOnUse?: LinkedUse['onUse'];
  /**
   * C10 INTERFACE CHANGE (additive): cast from the caster's graveyard by a graveyard permission (CR 601.3; statics/play-permits.ts#graveyardPermitUses): its
   * once-each-turn counter (spent as the card moves to the stack), its additional cost (a mandatory cost of this cast, CR 601.2f, 118.8) and the counters
   * the permanent enters with (CR 614.1c, recorded on the spell).
   */
  gyPermit?: GraveyardUse;
  /** std-exile-play-1-3 (CR 601.2f): "Each spell cast this way costs {1} more to cast": the increase of the permission for named objects it is cast with. */
  permitIncrease?: CostDef;
  /** edh-j-314 (CR 601.2c, 601.2f; Mavinda, Students' Advocate): "If that spell doesn't target a creature you control, it costs {8} more to cast this way": the increase applies unless a target chosen matches `unless`. */
  permitIncreaseUnlessTargets?: { cost: CostDef; unless: ObjectFilter };
  /** edh-d-100 (CR 601.2f, 118.7): "Spells you cast this way cost {2} less to cast": the generic mana the permission for named objects it is cast with takes off the total cost. */
  permitReduce?: number;
  /**
   * std-rx27 INTERFACE CHANGE (additive): cast from exile by a static linked permission with riders (CR 601.3, 607.2a; statics/play-permits.ts#linkedPermitUses):
   * its once-each-turn counter (spent as the card moves to the stack) and the counters the permanent enters with (CR 614.1c, recorded on the spell).
   */
  linkedPermit?: LinkedUse;
  /** std-rx27 (CR 614.1c): cast from the top of the library with a permission whose "enters with" rider applies to this spell (recorded on the spell). */
  topEnters?: { counters: CounterSpec[]; source: string };
  /** edh-cast-12 (CR 611.2c, 702.10a): cast from the top of the library with a permission whose rider gives the spell a keyword until end of turn (PermissionDef.gainsThisTurn). */
  topGains?: { keyword: KeywordAbilityDef; source: string };
  /** edh-k-20 (CR 614.1c, 613.1f; Galea, Kindler of Hope): cast from the top with a permission whose rider gives the permanent the spell becomes these abilities (PermissionDef.entersAbilities). */
  topEntersAbilities?: { abilities: AbilityDef[]; source: string };
  /** edh-d-91 (CR 601.2a, 601.2f, 702.41a): cast with permissions for named objects that give the spell a keyword ("If you do, it has affinity for artifacts", PermissionDef.spellKeyword). */
  permitKeyword?: KeywordAbilityDef;
  /** edh-j-55 (CR 614.1c): cast with a permission for named objects that says "If you do, it enters tapped" (PermissionDef.playedEntersTapped). */
  permitTapped?: true;
  /** std-rx27 (CR 601.3): cast with a one-card permission ("you may play a card exiled with ~"): its counter, spent as the card moves to the stack. */
  singleKey?: string;
  /** std-rx10 (CR 601.3b, 118.8): the additional cost of the permission this spell is cast with as though it had flash ("if you behold a Dragon ..."). */
  flashAddCost?: CostDef;
  /** edht4 (CR 601.3b, 601.2c; Timely Ward): cast as though it had flash only if it targets a match of one of these filters (`PermissionDef.ifTargets`): the targets chosen are checked at announcement. */
  flashIfTargets?: ObjectFilter[];
  /** edh-d-44 (CR 601.3b, 107.3a; Silver Scrutiny): cast as though it had flash only with X at most this number (`PermissionDef.ifXAtMost`, the largest of the permissions that apply): X is offered up to it and checked when announced. */
  flashXLimit?: number;
  /** edh-j-510 (CR 601.3b, 702.194b; Quantum Reduction): cast as though it had flash only when one of these optional costs is announced as paid (`PermissionDef.ifCastUsing`) */
  flashIfCostPaid?: string[];
  /** edh-d-44 (CR 601.2f, 118.8; Into the Pit): the additional cost of the top-card permission the spell is cast with (`PermissionDef.addCost`) */
  topAddCost?: CostDef;
  /** edh-perms-4 (CR 601.3b, 603.7): cast off sorcery timing with only its own flash permission (`PermissionDef.offTimingSacrifice`): recorded on the spell (`StackInfo.offTimingSacrifice`). */
  offTimingSacrifice?: true;
  /**
   * FAST5X E29 INTERFACE CHANGE (additive), CR 609.4b: "mana of any type can be spent to cast that spell" (a permission's `anyManaType`, or a resolving effect's
   * `ResolutionCastOptions.anyManaType`): the spell's payments have `SpendContext.anyType`.
   */
  /** edh-k-42 INTERFACE CHANGE (additive), CR 605.3, 609.4 (Word of Command): the payment takes mana only from lands (`ResolutionCastOptions.landsOnly`, `SpendContext.landsOnly`). */
  landsOnly?: true;
  /** edh-m-23 (CR 609.4b; North Star): `anyManaType` holds only because the player has a waiting "for one spell this turn" grant; castSpell asks before using it up */
  anyTypeChoice?: true;
  anyManaType?: true | 'color' | 'colorless' | 'snow'; // edh-j-316: 'snow', mana from snow sources as though it were mana of any color; edh-d-97: 'colorless', colorless mana as though it were mana of any color
  /**
   * r5-repl INTERFACE CHANGE (additive), CR 614.1a: cast with a permission for this object that says "If that spell would be put into a graveyard, exile it
   * instead" (statics/play-permits.ts#graveyardInsteadPermit): recorded on the spell (`StackInfo.permitGraveyardInstead`).
   */
  permitGraveyard?: { to: Destination; source: string };
  /** edh-next-127 (CR 603.7a, 601.2i): the delayed "When you cast a spell this way" triggers of the permissions it is cast with (statics/play-permits.ts#onCastPermits). */
  permitOnCast?: { steps: EffectStep[]; controller: PlayerId; source: ObjHandle | null; name: string }[];
  /**
   * r3-cost INTERFACE CHANGE (additive), CR 118.9, 601.2b: cast for an alternative cost another object's static ability gives the spell ("You may pay
   * {W}{U}{B}{R}{G} rather than pay the mana cost for spells you cast"; statics/play-permits.ts#grantedAlternatives): its once-each-turn counter is spent as
   * the card moves to the stack; `source` names it in the label.
   */
  grantedAlt?: GrantedAlternative;
}

/** The prefix of a fused cast's method that also names an alternative cost another object gives the spell (`fuse+grantedCost:...`). */
export const FUSE_WITH = 'fuse+';

/** CR 702.102a, 118.9: the methods of fused casts of a split card for the alternative costs other objects give the fused spell (its combined characteristics). */
export function fusedGrantedMethods(s: GameState, player: PlayerId, id: ObjectId): string[] {
  const o = s.objects[id];
  const def = o && s.defs[o.defId];
  if (!def || def.layout !== 'split') return [];
  return grantedAlternatives(s, player, id, combinedChars(def)).map((g) => `${FUSE_WITH}${g.method}`);
}

/**
 * The names of the alternative costs a face offers (the `method` values of a cast action besides "fuse"). M6-0: and the cast option providers that offer the
 * card to its owner (actions/cast-options.ts#CAST_OPTION_PROVIDERS; none in M6-0).
 */
export function castMethods(s: GameState, id: ObjectId, face: number, player?: PlayerId): string[] {
  const o = s.objects[id];
  const def = o && s.defs[o.defId];
  if (!def || face >= def.faces.length) return [];
  const own = castOptionsFor(withGrantedCosts(faceChars(def, face), s, o), faceChars(def, face), s, o).alternatives.map((a) => a.name); // M6-12: granted costs too
  // r3-cost (CR 118.9, 601.2b): the alternative costs other objects' static abilities give the spell, for the player who would cast it (default: its owner)
  // two static abilities of objects that give the same way (two Omniscience: the same cost, from objects of the same name, with no use limit) are one way to cast
  // it (CR 601.3); a permission of a resolved effect, of named objects or of the next spell can differ in what it allows, so each stays its own way
  const seen = new Set<string>();
  const ofStatic = (method: string): boolean => !/^grantedCost:(?:lasting|named|next):/.test(method);
  own.push(...grantedAlternatives(s, player ?? o.owner, id, faceChars(def, face)).filter((g) => {
    const same = g.key === null && ofStatic(g.method) ? JSON.stringify([g.cost, g.source ?? '', g.name, g.flash === true]) : undefined;
    if (same === undefined) return true;
    if (seen.has(same)) return false;
    seen.add(same);
    return true;
  }).map((g) => g.method));
  // C10 (CR 601.3): several graveyard permissions that let its owner cast it in different ways (an additional cost, a rider) are a choice: one method each
  // CR 604.3, 702.73a: the permissions judge the face with the creature types it has where it is, as the cast itself does (permitChars)
  const seenHere = (): Chars => permitChars(s, o, face, faceChars(def, face), false);
  const gy = o.zone === 'graveyard' && o.kind === 'card' ? graveyardPermitUses(s, player ?? o.owner, id, seenHere()) : []; // edh-zones-27: the caster's (any graveyard)
  if (gy.length > 1) own.push(...gy.map((_, i) => graveyardMethod(i + 1)));
  // std-rx27 (CR 601.3): likewise several paid ways linked permissions let the player cast a card from exile (a free one is its granted alternative cost)
  const lnk = o.zone === 'exile' && o.kind === 'card' && player !== undefined ? linkedPermitUses(s, player, id, seenHere()).filter((u) => u.free !== true) : [];
  if (lnk.length > 1) own.push(...lnk.map((_, i) => graveyardMethod(i + 1)));
  // CR 601.3: a card on top of a library that one permission lets the player cast for its mana cost and another for life: one method each (1: mana, 2: life)
  if (o.zone === 'library' && o.kind === 'card' && player !== undefined && topPermitWays(s, player, id, seenHere()).length > 1) own.push(graveyardMethod(1), graveyardMethod(2));
  if (CAST_OPTION_PROVIDERS.length === 0) return own;
  const g = new Game(s); // a reading view: offering changes nothing
  return [...own, ...CAST_OPTION_PROVIDERS.filter((p) => !own.includes(p.name) && p.offers(g, o, o.owner, face)).map((p) => p.name)];
}

/**
 * edhk11 (CR 613.1f, 604.1, 601.3, 702.34a, 702.127a; Yixlid Jailer: "Cards in graveyards lose all abilities", ruling 2021-03-19): has the card lost the abilities printed on the face being
 * cast, so that the permissions they give (flashback, escape, jump-start, aftermath, ...) are gone? True when the characteristics the layers compute now hold no ability that is not
 * granted. Never for a card on the stack or the battlefield, nor a card face down (it has no abilities of its own to read, CR 708.2). Additional costs and the alternative costs that need
 * no zone stay: a spell cast through another effect's permission pays them as usual.
 */
function ownPermissionsLost(c: Chars, s: GameState, o: GameObject): boolean {
  if (o.zone === 'stack' || o.zone === 'battlefield' || o.faceDown === true || c.abilities.length === 0) return false;
  const live = charsOfObject(s, o);
  return (live.combined || live.face === c.face) && live.abilities.every((a) => a.origin === 'granted');
}
/** The cast options of `chars`, without the alternative costs that are cast-from-a-zone permissions of the card itself when it has lost its abilities (see ownPermissionsLost). */
function castOptionsFor(chars: Chars, printed: Chars, s: GameState, o: GameObject): CastOptions {
  const options = castOptionsOf(chars);
  if (!ownPermissionsLost(printed, s, o)) return options;
  // CR 613.7 (layer 6 by timestamp): an ability granted after the loss ("gains flashback until end of turn") is kept, with the permission it gives
  const granted = chars.abilities.filter((a) => a.origin === 'granted');
  const fromGrants = granted.length === 0 ? [] : castOptionsOf({ ...chars, abilities: granted, keywords: keywordsOfAbilities(granted) }).alternatives.filter((a) => a.from !== undefined);
  const kept = options.alternatives.filter((a) => a.from === undefined || a.from === 'hand');
  return { ...options, alternatives: [...kept, ...fromGrants.filter((a) => !kept.some((k) => k.name === a.name))] };
}

/**
 * M6-12 (`feature:castCost.granted`, m6 design 3.8): the characteristics the cast path reads its additional and alternative costs from (CR 601.2b): the face
 * being cast, plus the abilities continuous effects GRANT to the card where it is now (CR 613.1f, 611.2: "target instant or sorcery card in your graveyard gains
 * flashback {2}{R}{G} until end of turn", a granted keyword or a granted cost static). Only the costs: every other check reads the face as before. A card on the
 * stack or the battlefield is not cast (CR 601.2a). Review fix: the grant may come from a permanent's static ability ("instant and sorcery cards in your graveyard
 * have flashback {1}{R}", CR 604.1, 611.3a), which has no entry in `s.continuousEffects`, so the card's characteristics are always read; `charsOfObject` is
 * already free when no layer source exists (`layerSourcesPresent`) and memoized otherwise.
 */
function withGrantedCosts(c: Chars, s: GameState, o: GameObject, caster: PlayerId = o.owner): Chars {
  if (o.zone === 'stack' || o.zone === 'battlefield') return c;
  const granted = charsOfObject(s, o).abilities.filter((a) => a.origin === 'granted');
  // FAST4 T24: and the abilities granted to it AS A SPELL its caster controls (CR 601.2a, 601.2b: its costs are determined on the stack): "each noncreature spell
  // you cast has conspire" (CR 613.1f). The overlay is built only when some permanent could grant one (statics/rule-sources.ts#overlayAsSpell).
  const s2 = spellAbilityGrantsPossible(s, o.id, caster) ? overlayAsSpell(s, o.id, caster) : s;
  if (s2 !== s) for (const a of charsOfObject(s2, s2.objects[o.id]!).abilities) if (a.origin === 'granted' && !granted.some((x) => x.key === a.key)) granted.push(a);
  if (granted.length === 0) return c;
  const abilities = [...c.abilities, ...granted];
  return { ...c, abilities, keywords: keywordsOfAbilities(abilities) };
}

/**
 * M6-0 (m6 design 2.6): the characteristics a cast option gives the spell from the moment it is announced (CR 708.4, 719.3a-b, 712.8c), as the cast path reads
 * them: the provider's base characteristics with their abilities keyed (statics/abilities.ts) and the caster as controller.
 */
function overriddenChars(base: BaseChars, controller: PlayerId): Chars {
  const abilities = charAbilitiesOfBase(base);
  return { ...base, controller, abilities, keywords: keywordsOfAbilities(abilities), cantHave: [] };
}

/**
 * r3-cost (CR 107.3, 601.2b; `AdditionalCostDef.xMax`): the largest X the caster may announce because of "X can't be greater than ..." on a mandatory additional
 * cost (Soul Immolation's "blight X. X can't be greater than the greatest toughness among creatures you control"), read now with the spell's caster as "you";
 * `Infinity` when no cost says one, undefined when one can't be read (the caller refuses the cast: never a guess).
 */
function xCap(s: GameState, player: PlayerId, spell: ObjectId, options: readonly AdditionalOption[]): number | undefined {
  let cap = Infinity;
  for (const o of options) {
    if (o.xMax === undefined || o.optional) continue;
    const n = evalQuantity({ s, all: charsViewOf(s), source: spell, controller: player }, o.xMax);
    if (n === undefined || !Number.isFinite(n)) return undefined;
    cap = Math.min(cap, Math.max(0, Math.floor(n)));
  }
  return cap;
}

/** The mandatory additional costs of a card (CR 118.8: always paid with the spell). */
// M6-5 (m6 design 3.8): a cost of a choice group ("sacrifice a creature or pay {3}", CR 601.2b) is not always paid: actions/cast-costs.ts#groupedCostsDenial
const mandatoryCosts = (options: AdditionalOption[]): CostDef[] => ungroupedMandatoryCosts(options);

/**
 * CR 601.3: may this player begin to cast this card? Pure: used by the action and by legalActions.
 * Includes a payability check at X = 0 (with the mandatory additional costs and the payment options) so "no mana" is rejected before anything is announced.
 */

/** The player who may cast a card on an adventure from exile: the controller of the Adventure spell as it resolved (CR 716.3d), its owner when not recorded. */
export function adventurerOf(o: GameObject): PlayerId {
  const p = o.chosen?.['adventurer'];
  return typeof p === 'string' ? (p as PlayerId) : o.owner;
}

export function castCheck(s: GameState, player: PlayerId, id: ObjectId, requestedFace?: number, method?: string, during?: ResolutionCastOptions): { denial: Denial } | { info: CastInfo } {
  return holdStill(s, () => castCheckIn(s, player, id, requestedFace, method, during)); // P1: pure, so its questions share one cache check of `s`
}

/**
 * Why `player` can't begin to cast the card `id` (its front face, the ordinary way) right now, or null when they can (CR 601.3, 117.1a, 601.2h): for an app
 * to explain a click on a card in the hand that is not offered. Pure; an error while checking reads as "no reason known" (null).
 */
export function castDenial(s: GameState, player: PlayerId, id: ObjectId, face?: number, method?: string): Denial | null {
  try {
    const r = castCheck(s, player, id, face, method); // `face`: one half of a split card or the Adventure of an adventurer card (CR 709.3, 715.3); `method`: 'fuse' for both halves of a split card with fuse (CR 702.102a)
    return 'denial' in r ? r.denial : null;
  } catch {
    return null;
  }
}

/** An overlay of the state in which the card stands on the stack with the status a cast option gives the spell (CR 601.2a; actions/cast-options.ts#onStack). */
function spellOverlay(s: GameState, o: GameObject, provider: CastOptionProvider, face: number, player: PlayerId): GameState {
  const spell: GameObject = { ...o, zone: 'stack', stack: { kind: 'spell', face, targets: [], costsPaid: {}, castFrom: castOriginOf(o, player), caster: player } };
  const out: GameState = { ...s, objects: { ...s.objects, [o.id]: spell } };
  provider.onStack(new Game(out), spell);
  return out;
}

/**
 * CR 601.2a, 601.2h: a spell cast from the hand is on the stack while its costs are paid, so it is not one of the cards its own discard cost can use (Tormenting
 * Voice alone in the hand): the denial of a discard cost says so.
 */
function withOwnCardNote(d: Denial, fromHand: boolean): Denial {
  if (!fromHand || !/^You don't have enough permanents or cards to pay: Discard (?!this card|your hand)/.test(d.message)) return d;
  return { ...d, message: `${d.message} The card you're casting doesn't count: it is on the stack while you pay.`, rules: [...d.rules, 'CR 601.2a'] };
}

/**
 * CR 118.9, 601.2b: the condition of an alternative cost in words, for the reason it can't be used now: surge (CR 702.117a) and spectacle (CR 702.137a) by
 * their rules, a printed "If <condition>, you may ... rather than pay this spell's mana cost" by the card's own words. Undefined when no words are known.
 */
function altConditionWords(chars: Chars, name: string): string | undefined {
  if (name === 'surge') return 'you or a teammate has cast another spell this turn';
  if (name === 'spectacle') return 'an opponent lost life this turn';
  for (const a of chars.abilities) {
    const d = a.def as { kind: string; text?: string; effects?: { s?: string; name?: string }[] };
    if (d.kind !== 'static' || !d.effects?.some((e) => e.s === 'alternativeCost' && e.name === name)) continue;
    const m = /^If ([^,]+), you may /i.exec(d.text ?? '');
    if (m) return m[1]!.replace(/~/g, chars.name);
  }
  return undefined;
}

/** The one denial for casting a card the player can't see (m3). */
export const HIDDEN_CAST = "You can't cast that card.";

function castCheckIn(s: GameState, player: PlayerId, id: ObjectId, requestedFace?: number, castMethod?: string, during?: ResolutionCastOptions): { denial: Denial } | { info: CastInfo } {
  const o = s.objects[id];
  // C10 (CR 601.3): "permission:<n>" is not a way to pay: it picks which of several graveyard permissions the card is cast with (below); otherwise the cast
  // is the plain one
  // CR 702.102a, 118.9: "fuse+<method>" is a fused cast for an alternative cost another object gives the spell ("without paying their mana costs")
  const fusedAlt = castMethod !== undefined && !during && castMethod.startsWith(FUSE_WITH) ? castMethod.slice(FUSE_WITH.length) : undefined;
  const gyPick = castMethod !== undefined && !during && fusedAlt === undefined ? graveyardMethodIndex(castMethod) : null;
  const method = gyPick !== null ? undefined : fusedAlt ?? castMethod;
  // r3-cost (CR 118.9, 601.3): an alternative cost another object gives the spell is a way to pay, not a permission: the card is cast from where it may be cast
  // anyway (the hand, or an effect's permission, below)
  const grantedPick = method !== undefined && !during && isGrantedAltMethod(method);
  // m3 (audit 2026-10-12; CR 400.2, 401.2): a card the player can't see (another player's hand, a library) gets the same answer whatever it is, before
  // anything reads its definition (stub, fuse, faces, alternative costs), and the same answer as an id that names nothing, so guessing ids tells nothing
  // either (m4: which ids another player's hand holds). An effect that lets a player cast a card while it resolves names it (`during`).
  if (!during && (!o || !canSee(s, o, player))) return { denial: deny(HIDDEN_CAST, 'CR 601.3', 'CR 400.2') };
  if (!o) return { denial: deny('That card is not here.') };
  const def = s.defs[o.defId];
  if (!def) return { denial: deny('Unknown card.') };
  // WP24 INTERFACE CHANGE: a stub's characteristics are unknown (contract C4). The real card may be a land, which can't be cast (CR 305.9), or a permanent,
  // which would enter the battlefield (CR 608.3); CR 118.6a lets an alternative cost such as "without paying its mana cost" be paid for a card with no mana
  // cost, so the null cost alone does not stop an effect from casting it. The players move a stub by hand.
  if (def.stub) return { denial: deny(`${def.name}'s characteristics are unknown (a stub): move it by hand.`, 'CR 118.6a', 'CR 305.9', 'CR 608.3') };
  // WP14 INTERFACE CHANGE (`during`): an effect that instructs or allows a player to cast a card while it resolves (CR 608.2g) gives the permission the zone,
  // ownership and timing checks below stand for; casting otherwise follows 601.2a-i unchanged.
  // FAST4 T31 (CR 601.2a, 611.2): "you may play that card this turn": an effect allows this player to cast this very card from where it is (statics/play-permits.ts)
  // edh-next-143 (CR 601.3; Sen Triplets): or a card in another player's hand ("you may ... cast spells from that player's hand", statics/play-permits.ts#handOfCandidates)
  // CR 601.2b, 118.9: a permission lets the card be cast from where it is; the card's own alternative costs that name no zone (dash, blitz, evoke, ...) may be paid
  // for a spell cast with it, as they may for a spell cast from the hand
  const ownAltNoZone = method !== undefined && !during && !grantedPick && !def.stub && (o.zone !== 'hand' || o.owner !== player)
    && def.faces.some((_, f) => castOptionsFor(withGrantedCosts(faceChars(def, f), s, o, player), faceChars(def, f), s, o).alternatives.some((a) => a.name === method && a.from === undefined));
  const permitted = !during && (method === undefined || grantedPick || ownAltNoZone) && (o.zone !== 'hand' || o.owner !== player) && playPermitted(s, player, id, false);
  // FAST5X E14 (CR 601.3, 401.5): the card on top of the player's library that only a top-card permission allows: its qualities are checked below on the
  // face being cast (CR 601.3e)
  const byTop = permitted && o.zone === 'library' && !namedPermit(s, player, id, false);
  // std-rx3 (CR 118.9, 601.2b): a card that only a permission "without paying its mana cost" lets the player cast from here is cast for that alternative cost only
  if (permitted && !isNamedFreeMethod(method) && !paidCastPermitted(s, player, id)) return { denial: deny('That card may be cast this way only without paying its mana cost.', 'CR 118.9', 'CR 601.2b') };
  // edh-j-608 (CR 601.3, 702.34a; Shaman's Trance, ruling 2004-10-04: "You can use Flashback on cards to cast them"): a card in another player's graveyard that a play permission covers ("as though those
  // cards were in your graveyard") may be cast with an alternative cost that casts from the graveyard (flashback, escape, ...) too
  const otherGyMethod = !during && method !== undefined && !permitted && o.zone === 'graveyard' && o.owner !== player && otherGraveyardsPermitted(s, player);
  const adventureCard = o.zone === 'exile' && o.chosen?.onAdventure === true;
  const onAdventure = adventureCard && adventurerOf(o) === player; // CR 716.3d: only the player who cast the Adventure may cast it from exile this way
  if (o.owner !== player && !during && !permitted && !otherGyMethod && !onAdventure) return { denial: deny('You can only cast your own cards.', 'CR 601.3') };
  // M11-1, CR 903.8: "A player may cast a commander they own from the command zone" (the timing and every other check below apply as usual)
  const fromCommand = o.zone === 'command' && o.owner === player && isCommander(s, o);
  // M6-6 INTERFACE CHANGE (CR 723.3c): a copy of a card a cast option provider lists as castable (the exile copy of a prepare spell) may be cast that way
  // FAST5X E26 (CR 707.12): a copy of a card an effect created to be cast ("You may cast the copy", paradigm CR 702.192a) is cast like a card while it resolves
  const castCopy = during?.copy === true && o.kind === 'spellCopy' && o.zone !== 'stack';
  if (o.kind !== 'card' && !castCopy && !(method !== undefined && !during && castOptionProvider(method)?.castable?.(new Game(s), player).includes(id) === true)) {
    return { denial: deny('Only cards can be cast.', 'CR 601.3') };
  }

  // A fused cast uses both halves of a split card with fuse, from the hand only (CR 702.102a).
  const fused = method === 'fuse' || fusedAlt !== undefined;
  if (fusedAlt !== undefined && !grantedPick) return { denial: deny('A fused cast may use only an alternative cost another object gives the spell.', 'CR 702.102a', 'CR 118.9') };
  if (fused) {
    const bothFuse = def.layout === 'split' && def.faces.length === 2 && def.faces.every((f) => f.abilities.some((a) => a.kind === 'keyword' && a.keyword === 'fuse'));
    if (!bothFuse) return { denial: deny('Only a split card with fuse can be cast as both halves.', 'CR 702.102a') };
    if (o.zone !== 'hand' || o.owner !== player) return { denial: deny('A split card with fuse can be cast as both halves only from your hand.', 'CR 702.102a') };
    if (requestedFace !== undefined && requestedFace !== 0) return { denial: deny("A fused cast uses both halves; don't choose one.", 'CR 702.102a') };
  }

  // trek-11 (CR 400.11b, 601.3): the staging object of a card played from outside the game (core/special/play-outside.ts) is cast the plain way, with its mana cost, as a
  // permanent spell some permission that covers cards outside the game allows (checked below on the face as the spell it would be)
  const outside = o.fromOutside === true;
  if (outside && ((during && during.free !== true) || castMethod !== undefined || fused || o.zone !== 'hand' || o.owner !== player)) {
    return { denial: deny('A card from outside the game is cast the plain way, with its mana cost, by its owner.', 'CR 400.11b', 'CR 601.3') };
  }

  // Which face (CR 709.3, 712.11b, 716.3).
  const transformed = during?.transformed === true;
  const allowed = castableFaces(def, transformed);
  if (transformed && allowed.length === 0) return { denial: deny(`${def.name} is not a transforming double-faced card, so it can't be cast transformed.`, 'CR 712.11a') };
  const face = fused ? 0 : requestedFace ?? allowed[0] ?? 0; // CR 712.11a: cast transformed, its back face is up
  if (!allowed.includes(face) || face >= def.faces.length) return { denial: deny("That face of the card can't be cast.", 'CR 712.8c', 'CR 709.3', 'CR 716.3') };
  // trek-11 (CR 712.8a, 400.11): outside the game a card has its front face's characteristics only, so only the front face is played from there
  if (outside && face !== 0) return { denial: deny("Outside the game a card has only its front face's characteristics: only the front face can be cast from there.", 'CR 712.8a', 'CR 400.11') };
  if (adventureCard && face !== 0) return { denial: deny('A card on an adventure can only be cast as the creature (or other normal) half.', 'CR 716.3d') };
  // r5-dig (CR 716.3, 716.3a): a card an effect lets you cast from where it is only "as an Adventure" is cast as that face only; its other face only by another
  // permission, a graveyard permission that covers that face (checked as one below: `byGraveyard`)
  const adventureOnly = permitted && o.zone !== 'hand' && !adventureCard && !fromCommand && namedPermitAdventureOnly(s, player, id) && !hasSubtype(faceChars(def, face), 'Adventure');
  if (adventureOnly && !(o.zone === 'graveyard' && o.owner === player && graveyardPermitUses(s, player, id, faceChars(def, face)).length > 0)) {
    return { denial: deny(`${def.name} may be cast this way only as an Adventure.`, 'CR 716.3', 'CR 716.3a') };
  }
  // edh-zones-11 (CR 601.3, 205.2; Vivien, Champion of the Wilds): "you may cast it if it's a creature spell": a permission for named objects with a limit of card types
  // covers the face being cast only when it has one of them (statics/play-permits.ts#namedPermitTypesAllow)
  if (permitted && !fused && o.zone !== 'hand' && !fromCommand && !namedPermitTypesAllow(s, player, id, faceChars(def, face))) {
    return { denial: deny(`${def.name} may be cast this way only as a spell of the card types the permission names.`, 'CR 601.3', 'CR 205.2') };
  }
  const printed = fused ? combinedChars(def) : faceChars(def, face);
  // M6-0 (m6 design 2.6): a method that is not one of the card's own alternative costs may be a cast option provider's (face down, back face, prototype,
  // prepare, mutate). Its characteristics apply from the moment the spell is announced (CR 708.4, 719.3a-b, 712.8c), so every check below (timing, "can't
  // cast", prohibitions, costs) is judged on them. None is registered in M6-0.
  // M6-12 (feature:castCost.granted): the cast costs of abilities granted to the card where it is ("gains flashback {2}{R}{G} until end of turn", CR 613.1f)
  // Read when first needed (pure): a card the timing check below turns away never builds the card-as-a-spell overlay withGrantedCosts reads
  let costCharsMemo: Chars | undefined;
  const costChars = (): Chars => (costCharsMemo ??= during ? printed : withGrantedCosts(printed, s, o, player));
  const provider = during?.faceDown === true ? (during.mask === true ? EFFECT_FACE_DOWN_MASK : EFFECT_FACE_DOWN) // edh-j-675 (CR 708.4): an effect has the card cast face down
    : !fused && !during && method !== undefined && !castOptionsFor(costChars(), printed, s, o).alternatives.some((a) => a.name === method) ? castOptionProvider(method) : undefined;
  const view = provider ? new Game(s) : undefined; // a reading view for the provider's questions
  const chars = provider?.charsOverride ? overriddenChars(provider.charsOverride(def, face), player) : printed;
  // Aftermath: this half can be cast only from a graveyard (CR 702.127a).
  // edh-j-737 (CR 702.127a by analogy; unverified for the new type; Hela, Mistress of Darkness // Dark Tutor, "(Cast only from your graveyard. Then exile it.)"): a Vengeance half is cast
  // only from a graveyard, and is exiled as it leaves the stack, as an aftermath half is (core/resolve.ts)
  const aftermath = !fused && ((hasKeyword(chars, 'aftermath') && !ownPermissionsLost(printed, s, o)) /* edhk11: a lost ability gives no permission */ || hasSubtype(chars, 'Vengeance'));
  let optionsMemo: ReturnType<typeof castOptionsFor> | undefined;
  const optionsNow = (): ReturnType<typeof castOptionsFor> => (optionsMemo ??= castOptionsFor(chars === printed ? costChars() : chars, printed, s, o));
  // CR 604.3, 702.73a, 601.3e: a permission or flash grant that names creature types judges the face being cast with the creature types it has where it is (a
  // characteristic-defining ability, changeling, and effects on cards outside the battlefield, Maskwood Nexus), not only the printed ones
  const seen = permitChars(s, o, face, chars, fused || provider !== undefined);

  // Where from, and how (CR 601.3).
  let alt: AlternativeOption | undefined;
  let grantedUse: GrantedAlternative | undefined;
  if (during) {
    if (method !== undefined) return { denial: deny('A card cast as an effect resolves is cast the way the effect says.', 'CR 608.2g', 'CR 118.9a') };
    if (o.zone === 'stack' || o.zone === 'battlefield') return { denial: deny('Only a card that is not a spell or a permanent can be cast.', 'CR 601.2a') };
    if (aftermath && o.zone !== 'graveyard') return { denial: deny(`${chars.name} has aftermath: it can't be cast from any zone other than a graveyard.`, 'CR 702.127a') };
    // M6-12: "by paying [cost] rather than paying its mana cost" (madness, CR 702.35b): an alternative cost, followed as in CR 601.2b, 601.2f-h
    if (during.alternative) {
      if (during.free) return { denial: deny('Only one alternative cost can be applied to a spell.', 'CR 118.9a') };
      alt = { name: during.alternative.name, cost: during.alternative.cost };
    }
    // edh-next-49 (CR 118.9, 202.3): "by paying life equal to its mana value rather than paying its mana cost" on a spell cast as an effect resolves: the spell's own life payment
    if (during.lifeManaValue === true) {
      if (during.free || during.alternative) return { denial: deny('Only one alternative cost can be applied to a spell.', 'CR 118.9a') };
      const life = lifeCostOf(chars);
      if (life === 'unsupported') return { denial: deny(`${chars.name} has a {Y} or {Z} in its mana cost: pay its life cost by hand.`, 'CR 118.9', 'CR 107.3') };
      alt = { name: 'payLife', cost: life };
    }
    // edh-d-100 (CR 118.9, 202.3, 107.14; Amped Raptor): "by paying an amount of {E} equal to its mana value rather than paying its mana cost": the energy payment of the spell's own mana value
    if (during.energyManaValue === true) {
      if (during.free || during.alternative || during.lifeManaValue === true) return { denial: deny('Only one alternative cost can be applied to a spell.', 'CR 118.9a') };
      const life = lifeCostOf(chars);
      if (life === 'unsupported') return { denial: deny(`${chars.name} has a {Y} or {Z} in its mana cost: pay its energy cost by hand.`, 'CR 118.9', 'CR 107.3') };
      const amount = life.other?.[0]?.kind === 'payLife' ? life.other[0].amount : 0;
      alt = { name: 'payEnergy', cost: { other: [{ kind: 'payEnergy', amount }] } };
    }
    // edh-j-333 (CR 118.9, 702.62a; The Face of Boe): "pay its suspend cost rather than its mana cost": the cost of the spell's own suspend keyword (an X in it, or no usable suspend, refuses the cast)
    if (during.suspendCost === true) {
      if (during.free || during.alternative || during.lifeManaValue === true || during.energyManaValue === true) return { denial: deny('Only one alternative cost can be applied to a spell.', 'CR 118.9a') };
      const sus = chars.keywords.filter((k) => k.keyword === 'suspend');
      const first = sus[0];
      const costs = new Set(sus.map((k) => JSON.stringify(k.cost ?? null)));
      if (first?.cost === undefined || costs.size !== 1 || JSON.stringify(first.cost).includes('"kind":"variable"')) return { denial: deny(`${chars.name} has no suspend cost that can be paid this way.`, 'CR 702.62a', 'CR 118.9') };
      alt = { name: 'suspend', cost: first.cost };
    }
  } else if (method === undefined || fused) {
    if (o.zone === 'hand') {
      if (aftermath) return { denial: deny(`${chars.name} has aftermath: it can't be cast from any zone other than a graveyard.`, 'CR 702.127a') };
    } else if (o.zone === 'graveyard' && aftermath) {
      // CR 702.127a: "You may cast this half of this split card from your graveyard."
    } else if (!onAdventure && !(permitted && !fused) && !(fromCommand && !fused)) {
      return { denial: deny('You can only cast cards from your hand unless an effect lets you cast them from elsewhere.', 'CR 601.3', 'CR 601.2a') };
    }
    // FAST4 T31: a permission to play the card does not let an aftermath half be cast from anywhere but a graveyard (CR 702.127a)
    if (permitted && aftermath && o.zone !== 'graveyard') return { denial: deny(`${chars.name} has aftermath: it can't be cast from any zone other than a graveyard.`, 'CR 702.127a') };
  } else if (grantedPick) {
    // r3-cost (CR 118.9, 601.2b, 601.3): the alternative cost a static ability gives this spell; where the card is cast from is checked as for its mana cost
    if (o.zone !== 'hand' && !onAdventure && !permitted && !fromCommand) {
      return { denial: deny('You can only cast cards from your hand unless an effect lets you cast them from elsewhere.', 'CR 601.3', 'CR 601.2a') };
    }
    if (aftermath && o.zone !== 'graveyard') return { denial: deny(`${chars.name} has aftermath: it can't be cast from any zone other than a graveyard.`, 'CR 702.127a') };
    grantedUse = grantedAlternatives(s, player, id, chars).find((g) => g.method === method);
    if (!grantedUse) return { denial: deny(`No effect lets you pay that alternative cost for ${chars.name} now.`, 'CR 118.9', 'CR 601.2b') };
    alt = { name: grantedUse.name, cost: grantedUse.cost, ...(grantedUse.flash === true ? { instantSpeed: true } : {}) }; // edh-d-44 (CR 601.3b): "If you cast a spell this way, you may cast it as though it had flash"
  } else if (provider) {
    // M6-0: the provider decides where from (CR 702.37a: any zone it could be cast from) and the cost (an alternative cost, CR 118.9, or the normal one)
    if (!provider.offers(view!, o, player, face)) return { denial: deny(`${printed.name} can't be cast that way (${provider.name}) now.`, 'CR 601.2b', 'CR 601.3') };
    const cost = provider.cost(view!, o, face);
    if (cost) alt = { name: provider.name, cost };
  } else {
    alt = optionsNow().alternatives.find((a) => a.name === method);
    if (!alt) return { denial: deny(`Unknown way to cast: ${method}.`, 'CR 601.2b') };
    if (/^flashback:\d+$/.test(alt.name)) alt = { ...alt, name: 'flashback' }; // a second flashback ability (CR 702.34a): the spell is cast with flashback, for that cost
    // M11-1, CR 903.8: an alternative cost that does not name a zone may be used for a commander cast from the command zone too (CR 118.9)
    if (alt.from !== undefined ? o.zone !== alt.from : !(o.zone === 'hand' || onAdventure || fromCommand || permitted)) {
      return { denial: deny(alt.name === 'flashback' ? 'Flashback casts a card from your graveyard.' : `${chars.name} can be cast with ${alt.name.replace(/:\d+$/, '')} only from your ${alt.from ?? 'hand'}.`, alt.name === 'flashback' ? 'CR 702.34a' : 'CR 118.9') };
    }
  }

  // CR 702.102a, 702.102c, 118.9: a fused split spell cast for an alternative cost another object gives it, judged on the combined characteristics of both halves
  if (fusedAlt !== undefined) {
    grantedUse = grantedAlternatives(s, player, id, chars).find((g) => g.method === method);
    if (!grantedUse) return { denial: deny(`No effect lets you pay that alternative cost for ${chars.name} now.`, 'CR 118.9', 'CR 601.2b') };
    alt = { name: grantedUse.name, cost: grantedUse.cost, ...(grantedUse.flash === true ? { instantSpeed: true } : {}) };
  }
  if (hasType(chars, 'Land')) return { denial: deny('Lands are played, not cast.', 'CR 305.1', 'CR 116.2a') };
  // std-ru (CR 118.9, 601.2b, 601.3): a card exiled with an object whose linked permission says "If you cast a spell this way, pay life equal to its mana value rather
  // than pay its mana cost" (Valgavoth, Terror Eater) is cast for that cost when that permission is what lets it be cast (statics/play-permits.ts#linkedPermitLifeCost)
  // std-exile-play-2-1: and a card a resolved permission with that rider names, in any zone ("You may play those cards this turn. If you cast a spell this way, ...")
  if (!during && !fused && ownAltNoZone && permitted && linkedPermitLifeCost(s, player, id, seen) !== null) {
    return { denial: deny(`${chars.name} is cast this way for life rather than its mana cost: no other alternative cost applies.`, 'CR 118.9', 'CR 118.9a') };
  }
  if (!during && !fused && method === undefined && alt === undefined && permitted) {
    const life = linkedPermitLifeCost(s, player, id, seen);
    if (life === 'unsupported') return { denial: deny(`${chars.name} has a {Y} or {Z} in its mana cost: pay its life cost by hand.`, 'CR 118.9', 'CR 107.3') };
    if (life !== null) alt = { name: 'payLife', cost: life };
  }
  // FAST5X E14 (CR 601.3, 601.3e): "You may cast creature spells from the top of your library": the permission must cover this face as the spell it would be
  const topAddCostOk = (u: TopUse): boolean => u.addCost === undefined || payableWithOptions(s, player, id, planFromCostDef(u.addCost, 0)) === null;
  // CR 601.3: with a permission to cast it for its mana cost and another to cast it for life, the player picks one (`permission:1` mana, `permission:2` life)
  if (byTop && gyPick === null && method === undefined && topPermitWays(s, player, id, seen, topAddCostOk).length > 1) return { denial: deny(`Several effects let you cast ${chars.name} from the top of your library in different ways: choose which one you use.`, 'CR 601.3') };
  const topUse = byTop ? topPermitFor(s, player, id, false, seen, (u) => topAddCostOk(u) && (gyPick === null || (gyPick === 2) === (u.lifeCost === true))) : null;
  if (byTop && topUse === null) return { denial: deny(`No effect lets you cast ${chars.name} from the top of your library${gyPick !== null ? ' this way' : ''}.`, 'CR 601.3', 'CR 601.3e') };
  // std-exile-play-1-1 (CR 118.9, 118.9a, 202.3): "If you cast a spell this way, pay life equal to its mana value rather than pay its mana cost" on the top-card permission
  // used (Gwenom, Remorseless): that alternative cost is the spell's, and no other alternative cost can be combined with it
  if (topUse?.lifeCost === true) {
    if (during || fused || method !== undefined || alt !== undefined) return { denial: deny(`${chars.name} is cast from the top of your library for life rather than its mana cost: no other way to cast it applies.`, 'CR 118.9', 'CR 118.9a') };
    const life = lifeCostOf(chars);
    if (life === 'unsupported') return { denial: deny(`${chars.name} has a {Y} or {Z} in its mana cost: pay its life cost by hand.`, 'CR 118.9', 'CR 107.3') };
    alt = { name: 'payLife', cost: life };
  }
  // C10 (CR 601.3, 601.3e): a card in the caster's own graveyard that only a graveyard permission allows (an aftermath half needs none, CR 702.127a; a
  // permission that names the card wins: it adds nothing to the cost): the permission must cover this face as the spell it would be, and with several
  // different ways the player picks one (the `permission:<n>` methods)
  const byGraveyard = permitted && o.zone === 'graveyard' && !aftermath && !fused && (!namedPermit(s, player, id, false) || adventureOnly); // edh-zones-27: and a card in another graveyard a permission "from any graveyard" names
  // edh-zones-27 (review; CR 702.127a, 404.1): an aftermath half is cast from its owner's graveyard by its own ability; in another player's graveyard only a permission "from any graveyard" that covers it lets it be cast
  if (permitted && aftermath && o.zone === 'graveyard' && o.owner !== player && graveyardPermitUses(s, player, id, seen).length === 0) return { denial: deny(`No effect lets you cast ${chars.name} from that graveyard.`, 'CR 601.3', 'CR 702.127a') };
  let gyUse: GraveyardUse | undefined;
  if (byGraveyard) {
    const uses = graveyardPermitUses(s, player, id, seen);
    if (uses.length === 0) return { denial: deny(`No effect lets you cast ${chars.name} from your graveyard.`, 'CR 601.3', 'CR 601.3e') };
    // std-rx27 (CR 601.3): ways that differ only in which once-each-turn permission they spend ("a permanent spell of each permanent type") need no choice: the
    // first is used unless the player picks another (the `permission:<n>` methods)
    const way = (u: GraveyardUse): string => JSON.stringify([u.lifeCost ?? null, u.addCost ?? null, u.entersWith ?? null, u.exileOnLeave ?? null, u.graveyardInstead ?? null, u.anyManaColor ?? null]); // p2-graveyard-2; edh-j-333: and where it goes instead
    const sameWay = uses.every((u) => way(u) === way(uses[0]!));
    if (gyPick === null && uses.length > 1 && !sameWay) return { denial: deny(`Several effects let you cast ${chars.name} from your graveyard in different ways: choose which one you use.`, 'CR 601.3') };
    gyUse = uses[gyPick === null ? 0 : gyPick - 1];
    if (gyUse === undefined) return { denial: deny(`There is no such way to cast ${chars.name} from your graveyard.`, 'CR 601.3') };
    // edhj170 (CR 118.9, 118.9a, 202.3; Eye of Duskmantle): "If you cast a spell this way, you pay life equal to its mana value rather than paying its mana cost" on the graveyard permission used:
    // that alternative cost is the spell's, and no other alternative cost can be combined with it
    if (gyUse.lifeCost === true) {
      if (during || fused || method !== undefined || alt !== undefined) return { denial: deny(`${chars.name} is cast from your graveyard for life rather than its mana cost: no other way to cast it applies.`, 'CR 118.9', 'CR 118.9a') };
      const life = lifeCostOf(chars);
      if (life === 'unsupported') return { denial: deny(`${chars.name} has a {Y} or {Z} in its mana cost: pay its life cost by hand.`, 'CR 118.9', 'CR 107.3') };
      alt = { name: 'payLife', cost: life };
    }
  }
  // trek-11 (CR 400.11b, 601.3, 601.3e): a card played from outside the game: a permission that covers cards outside the game must cover this face as the spell it
  // would be; all such uses spend the one counter of the permission (shared with its graveyard casts and land plays)
  if (outside && !during) {
    const uses = outsideCastUses(s, player, id, seen);
    if (uses.length === 0) return { denial: deny(`No effect lets you cast ${chars.name} from outside the game.`, 'CR 400.11b', 'CR 601.3', 'CR 601.3e') };
    gyUse = uses[0];
  }
  // std-rx27 (CR 601.3, 601.3e, 607.2a): a card in exile that only linked permissions allow (one that names the card wins, as above): one of them must cover this
  // face as the spell it would be; a free one is used through its granted alternative cost (grantedAlternatives), a paid one picked like a graveyard one
  const byLinked = permitted && o.zone === 'exile' && !fused && !namedPermit(s, player, id, false);
  let linkUse: LinkedUse | undefined;
  if (byLinked) {
    const uses = linkedPermitUses(s, player, id, seen);
    const free = isLinkedFreeMethod(method);
    const ways = uses.filter((u) => (u.free === true) === free);
    if (ways.length === 0) return { denial: deny(`No effect lets you cast ${chars.name} from exile this way.`, 'CR 601.3', 'CR 601.3e') };
    if (!free && gyPick === null && ways.length > 1) return { denial: deny(`Several effects let you cast ${chars.name} from exile in different ways: choose which one you use.`, 'CR 601.3') };
    linkUse = free ? ways[0] : ways[gyPick === null ? 0 : gyPick - 1];
    if (linkUse === undefined) return { denial: deny(`There is no such way to cast ${chars.name} from exile.`, 'CR 601.3') };
  } else if (gyPick !== null && !byGraveyard && !(byTop && gyPick <= 2)) {
    return { denial: deny(`That way of casting ${chars.name} is for a card in your graveyard that an effect lets you cast from there.`, 'CR 601.3') };
  }

  if (alt?.name === 'flashback') {
    if (!hasType(chars, 'Instant') && !hasType(chars, 'Sorcery')) return { denial: deny('Flashback only works on instants and sorceries.', 'CR 702.34a') };
  } else if (alt?.name === 'beam me up') {
    // trek-7 (Star Trek reminder text of Scotty, Miracle Worker, "Only instant and sorcery spells can be cast this way"; the set is newer than the rules in rules/cr)
    if (!hasType(chars, 'Instant') && !hasType(chars, 'Sorcery')) return { denial: deny('Beam me up only works on instants and sorceries.', 'CR 118.9') };
  } else if (!alt && chars.manaCost === null && !during?.free) {
    return { denial: deny(`${chars.name} has no mana cost, so it can't be cast without an alternative cost.`, 'CR 202.1b', 'CR 118.6') };
  }

  // CR 702.61a: nothing but mana abilities and special actions while a spell with split second is on the stack.
  const split = splitSecondDenial(s);
  if (split) return { denial: split };

  // CR 608.2g: cast during the resolution, whatever the card type's timing. FAST5X E7 (CR 702.190a): an alternative cost that may be paid "any time you could
  // cast an instant" (sneak) gives the spell instant timing; its `when` (checked below) keeps it to the step it names
  // edh-cast-3 (CR 101.2, 117.1a; Teferi, Time Raveler): a player who can cast spells only any time they could cast a sorcery gets no sneak timing and no priced flash either
  // (the restriction wins over a permission); a cast during a resolution (cascade) is not judged by timing here
  // (CR 307.5: a cast during a resolution (cascade, discover) is not "any time they could cast a sorcery" either: the player has no priority and the stack is not empty)
  const sorceryOnly = castsOnlySorcerySpeed(s, player);
  let timing = during ? (sorceryOnly ? deny('An effect says you can cast spells only any time you could cast a sorcery, which a resolving effect is not.', 'CR 307.5', 'CR 101.2') : null)
    : alt?.instantSpeed === true && !sorceryOnly ? null : castTiming(s, player, id, seen);
  // FAST5 T56 (CR 601.3b, 601.2f): "You may cast this spell as though it had flash if you pay {2} more to cast it": only when it could not be cast now without the permission, and
  // then the increase is part of the total cost (an additional cost besides the mana cost); the cheapest of several such permissions
  let flashExtra = 0;
  // std-rx10 (CR 601.3b, 601.2b, 118.8): "... as though it had flash if you behold a Dragon as an additional cost to cast it": a permission whose price is an
  // additional cost; only one such permission (two would be a choice of which cost to pay that this build does not offer, so none is used then)
  let flashAddCost: CostDef | undefined;
  if (timing && !sorceryOnly) {
    const prices = hookpoints.castFlashCosts(gameOf(s), id, player, chars);
    if (prices.length > 0) { flashExtra = Math.min(...prices); timing = null; }
  }
  if (timing && !sorceryOnly) {
    const adds = hookpoints.castFlashAddCosts(gameOf(s), id, player, chars);
    if (adds.length === 1) { flashAddCost = adds[0]; timing = null; }
  }
  // edht4 (CR 601.3b, 601.2c; Timely Ward): "... as though it had flash if it targets a commander": the player may begin to cast it when something it could target matches (601.3b); the targets
  // chosen are then required to include a match (announcement, below)
  let flashIfTargets: ObjectFilter[] | undefined;
  if (timing && !sorceryOnly) {
    const fs = hookpoints.castFlashIfTargets(gameOf(s), id, player, chars);
    const fctx = fs.length > 0 ? filterCtxOutside(s, { controller: player, sourceId: id }) : undefined;
    if (fctx !== undefined && fs.some((f) => findObjects(s, f, fctx).length > 0)) { flashIfTargets = fs; timing = null; }
  }
  // edh-d-44 (CR 601.3b, 601.2b, 107.3a; Silver Scrutiny): "... as though it had flash if X is 3 or less": the player may begin to cast it (601.3b); X is announced next and may not exceed the limit
  let flashXLimit: number | undefined;
  if (timing && !sorceryOnly) {
    const limits = hookpoints.castFlashXLimit(gameOf(s), id, player, chars);
    if (limits.length > 0) { flashXLimit = Math.max(...limits); timing = null; }
  }
  // edh-j-510 (CR 601.3b, 601.2b, 702.194b; Quantum Reduction): "... as though it had flash if it's cast using teamwork": the player may begin to cast it (601.3b); the optional cost is announced next and must be paid
  let flashIfCostPaid: string[] | undefined;
  if (timing && !sorceryOnly) {
    const names = hookpoints.castFlashIfCostPaid(gameOf(s), id, player, chars);
    if (names.length > 0) { flashIfCostPaid = names; timing = null; }
  }
  // edh-d-44 (CR 601.3b, 702.8a; Elsha of the Infinite): "If you cast a spell this way, you may cast it as though it had flash": the top-card permission it is cast with
  if (timing && !sorceryOnly && topUse?.flash === true) timing = null;
  if (timing) return { denial: timing };
  const options = optionsNow();
  // edh-perms-4 (CR 601.3b, 603.7; Necromancy): "If you cast it any time a sorcery couldn't have been cast, ... sacrifices it": the card's own flash permission is the only thing that lets it be cast now
  // (not during another spell's resolution, CR 608.2g, which needs no permission; not with another source of flash, which the player would use)
  const offTimingSacrifice = !during && alt?.instantSpeed !== true && !hasType(chars, 'Instant') && chars.abilities.some((a) => hasOffTimingPermit(a.def)) && sorceryTiming(s, player, 'cast a spell', 'CR 117.1a') !== null
    && !flashWithoutOffTimingPermit(s, player, id, seen);
  // CR 205.4e (AF1, audit FAST1 defect 1): a rule that applies however the spell is cast, from a resolving effect too (CR 601.3).
  const legendary = legendarySpellDenial(s, player, chars);
  if (legendary) return { denial: legendary };
  // Casting restrictions printed on the card (CR 601.3, 101.2).
  for (const a of chars.abilities) {
    if (a.def.kind === 'static' && castRestrictionOf(a.def)) {
      const d = castRestrictionDenial(s, player, a.def);
      if (d) return { denial: d };
    }
  }
  // Restrictions imposed by other objects' static abilities ("can't cast", CR 101.2) come through the rule hookpoints (WP16 fills them in).
  const hook = hookpoints.canCast(gameOf(s), id, player, face, { ...(method !== undefined ? { method } : {}), ...(fused ? { fused: true } : {}), ...(chars !== printed ? { chars } : {}), ...(during?.free === true ? { xZero: true as const } : {}) }); // CR 709.3a: the face being cast; M6-0: a cast option's characteristics
  if (hook) return { denial: hook };

  // FAST5X E6 (CR 702.187b): mayhem: "As long as you discarded this card this turn": the card in the graveyard is the object a discard put there this turn
  if (alt?.discardedThisTurn && !discardedThisTurn(s, o)) {
    return { denial: deny(`${chars.name} can be cast with ${alt.name.replace(/:\d+$/, '')} only if you discarded it this turn.`, 'CR 702.187b', 'CR 400.7') };
  }
  // FAST5X E6 (CR 702.180a): "exile this card instead of putting it anywhere else any time it would leave the stack" would also keep a permanent spell from
  // entering the battlefield; this build applies it only where an instant or sorcery leaves the stack (core/resolve.ts#leaveStack), so it is not offered for others
  if (alt?.exileOnLeave && !hasType(chars, 'Instant') && !hasType(chars, 'Sorcery')) {
    return { denial: deny(`This engine build casts ${alt.name.replace(/:\d+$/, '')} only for instants and sorceries.`, 'CR 702.180a') };
  }
  // p2-cost-statics-1 (CR 118.9, 601.2b): an alternative cost's condition reads this turn's history ("If an opponent cast a blue spell this turn", model/forms.ts
  // 'altCost'), complete whenever a spell can be cast (it is written before a player receives priority, CR 117.3)
  const aenv: AnnounceEnv = { s, player, sourceId: id, costsPaid: alt ? { alternative: alt.name } : {}, castFrom: castOriginOf(o, player), ...(alt?.when ? { history: true as const } : {}) };
  if (alt?.when) {
    // p2-modal-2 (CR 601.2b, 118.9): the alternative cost is chosen as the spell is cast, so "If you've cast another white spell this turn" reads the turn's history so
    // far (model/cap-walk.ts declares the condition in position 'mode', as a mode count's override: both read the history, model/forms.ts)
    const ok = announceCond({ ...aenv, history: true }, alt.when);
    if (ok === undefined) return { denial: deny(`This engine build can't check the condition for casting ${chars.name} with ${alt.name} yet, so it is not offered.`, 'CR 118.9', 'CR 601.2b') };
    if (!ok) {
      const words = altConditionWords(chars, alt.name);
      return { denial: deny(`${chars.name} can't be cast with ${alt.name === 'alternative' ? 'its alternative cost' : alt.name} right now${words ? `: only if ${words}` : ''}.`, 'CR 118.9', ...(alt.name === 'surge' ? ['CR 702.117a'] : alt.name === 'spectacle' ? ['CR 702.137a'] : [])) };
    }
  }

  // M6-0: targets a cast option adds (mutate's non-Human creature with the same owner, CR 702.140a) are announced with the spell's own (CR 601.2c)
  const extra = provider?.extraTargets?.(view!, o);
  // edh-next-100 (CR 702.148a-b; Wash Away): cast for its cleave cost the spell is read without the words in square brackets (SpellAbilityDef.cleave); a spell that has no such
  // reading (the parser read only one) is not offered for it (fail closed)
  if (alt?.name === CLEAVE && !chars.abilities.some((a) => a.def.kind === 'spell' && a.def.cleave !== undefined)) {
    return { denial: deny(`This engine build has no reading of ${chars.name} without the words in square brackets, so it is not offered with cleave.`, 'CR 702.148a') };
  }
  const cleaved = alt?.name === CLEAVE;
  const ownPrograms = extra && extra.length > 0 ? [...spellPrograms(chars, cleaved), { targets: extra, steps: [] }] : spellPrograms(chars, cleaved);
  // CR 702.96a-b: cast for its overload cost the spell has no targets and says "each" where it said "target" (actions/overload.ts); a spell that can't be rewritten
  // faithfully is not offered for it (fail closed)
  const manualSpell = chars.abilities.some((a) => a.def.kind === 'manual' && (a.def.shape === 'spell' || a.def.shape === 'unknown'));
  const overloaded = alt?.name === OVERLOAD ? (manualSpell ? null : overloadablePrograms(ownPrograms)) : undefined;
  if (alt?.name === OVERLOAD && overloaded === null) {
    return { denial: deny(`This engine build can't change "target" to "each" in ${chars.name}, so it is not offered with overload.`, 'CR 702.96a') };
  }
  const programs = overloaded ?? ownPrograms;
  const altCost = alt?.cost;
  // The mana is for this spell: restricted mana (Cavern of Souls) pays only if the spell matches (CR 106.6).
  // "Without paying its mana cost" (CR 118.9, 608.2g; WP14) pays nothing for the base cost; additional costs are still paid (CR 118.9d).
  // FAST5X E29 (CR 609.4b): "mana of any type can be spent to cast that spell" (the permission it is cast with, or the resolving effect)
  // CLOUD std-fdn (CR 609.4b): or a static ability lets the caster spend mana of any type to cast spells like this one ("... to cast creature spells")
  // Standard round I (CR 609.4b, 107.4c): 'color' when a static ability only lets the caster spend mana as though it were mana of any color
  // edh-d-97 (CR 609.4b, 107.4c; Abstruse Appropriation): 'colorless' when the permission only lets colorless mana be spent as though it were mana of any color (any wider one wins)
  const anyManaType0: boolean | 'color' = during?.anyManaType === true || (permitted && !byTop && !fused && anyManaTypePermit(s, player, id))
    || linkUse?.anyManaType === true // std-rx27: the linked permission it is cast with
    ? true : staticAnyColorOrType(staticAnyManaType(s, player, id, chars), (permitted && !byTop && !fused && anyManaColorPermit(s, player, id)) || linkUse?.anyManaColor === true || (!fused && topUse?.anyManaColor === true) || gyUse?.anyManaColor === true); // edh-next-62: the linked permission it is cast with; edh-next-143: the top-card permission of another player's library it is cast with
  const anyManaType1: boolean | 'color' | 'colorless' | 'snow' = anyManaType0 !== false ? anyManaType0 : permitted && !byTop && !fused && colorlessAnyColorPermit(s, player, id) ? 'colorless' : linkUse?.snowAnyColor === true ? 'snow' : false; // edh-j-316 (CR 609.4b; Draugr Necromancer): the linked permission it is cast with
  // edh-m-23 (CR 609.4b; North Star): payable as though any type when its player has a waiting "for one spell this turn" grant and says yes (castSpell asks)
  const viaAnyTypeChoice = anyManaType1 === false && !fused && during?.free !== true && altCost === undefined && (chars.manaCost ?? []).some((m) => m.kind !== 'generic' && m.kind !== 'variable') && anyTypeChoiceWaiting(s, player); // only a cost with a colored, {C} or other typed symbol gains from it
  const anyManaType: boolean | 'color' | 'colorless' | 'snow' = viaAnyTypeChoice ? true : anyManaType1;
  // FAST5X E23 (CR 601.2a, 708.4, 202.3e): the spell is read as it would be: this face, face down when cast face down, with the X the plan is for
  const spendFor = (x: CostX): SpendContext => ({
    kind: 'spell', id, face, ...(fused ? { fused: true as const } : {}), ...(provider?.name === 'prototype' || provider?.name === 'bestow' ? { castAs: provider.name } : {}), ...(during?.landsOnly === true ? { landsOnly: true as const } : {}), ...(altCost === undefined && during?.free !== true ? { plain: true as const } : {}), ...(provider?.faceDown === true ? { faceDown: true as const } : {}), ...(alt !== undefined ? { viaAlt: alt.name } : {}), ...(hasColorlessSymbol(altCost !== undefined ? altCost.mana : during?.free === true ? undefined : chars.manaCost) ? { cCost: true as const } : {}) /* edh-e-89 (CR 106.6, 107.4c): the cost paid contains {C} */, ...(typeof x === 'number' ? { x } : {}), ...(anyManaType ? { anyType: anyManaType === 'color' || anyManaType === 'colorless' || anyManaType === 'snow' ? anyManaType : (true as const) } : {}),
  });
  // edh-next-85 (CR 107.3a, 106.6; Consume Spirit): "Spend only black mana on X." is the spell's own, its mana cost's X is paid with that color only
  // edh-j-407 (CR 107.3a, 106.6; Emblazoned Golem): "Spend only colored mana on X. No more than one mana of each color may be spent this way." is a static ability of the card itself (rule `xPaidWithDistinctColors`)
  const distinctX = chars.abilities.some((a) => a.def.kind === 'static' && a.def.effects.some((e) => e.s === 'rule' && e.rule === 'xPaidWithDistinctColors'));
  const onlyX: OnlyXColors | undefined = (chars.abilities.find((a) => a.def.kind === 'spell')?.def as { spendOnlyX?: OnlyXColors } | undefined)?.spendOnlyX ?? (distinctX ? 'distinct' : undefined);
  const base = (x: CostX): CostPlan => {
    const plan: CostPlan = { ...(altCost ? planFromCostDef(altCost, x) : during?.free ? emptyPlan() : { ...emptyPlan(), mana: substituteX(chars.manaCost, typeof x === 'number' ? x : 0) }), spend: onlyX !== undefined && typeof x === 'number' ? ({ ...spendFor(x), onlyX } as SpendContext) : spendFor(x) };
    return flashExtra > 0 ? addPlans(plan, planFromCostDef({ mana: [{ kind: 'generic', amount: flashExtra }] }, x)) : plan; // FAST5 T56
  };
  // M11-1, CR 903.8: the commander tax is a mandatory additional cost (CR 118.9d: paid however the spell is cast)
  const tax = commanderTaxCost(s, o);
  // C10 (CR 601.2f, 118.8): "by paying 3 life in addition to paying their other costs": the graveyard permission's cost is paid with the others
  // std-exile-play-2-1 (CR 601.2f, 118.8): likewise a linked permission's ("by removing three counters from among creatures you control in addition to ...")
  // std-exile-play-1-3 (CR 601.2f, 601.3): "Each spell cast this way costs {1} more to cast" on the permission for named objects the card is cast with (one without the
  // increase is used first: statics/play-permits.ts#namedPermitIncrease)
  const permitIncrease = permitted && !byTop && !fused && !during ? namedPermitIncrease(s, player, id) : null;
  // edh-d-100 (CR 601.2f, 118.7; Urianger Augurelt): "Spells you cast this way cost {2} less to cast" on the permission for named objects the card is cast with: generic mana off the total
  const permitReduce = permitted && !byTop && !fused && !during && o.zone !== 'hand' ? namedPermitReduce(s, player, id) : 0;
  const mandatory = [...mandatoryCosts(options.additional), ...(tax ? [tax] : []), ...(gyUse?.addCost ? [gyUse.addCost] : []), ...(during?.addCost ? [during.addCost] : []), ...(linkUse?.addCost ? [linkUse.addCost] : []), ...(flashAddCost ? [flashAddCost] : []), ...(topUse?.addCost ? [topUse.addCost] : []), ...(permitIncrease ? [permitIncrease] : [])];
  // CR 601.2f: what is paid is the total cost after cost increases and reductions (WP16), so the check is made on the modified cost.
  // CR 601.2f (Trinisphere ruling): a "costs at least N mana" floor is applied after every reduction, those taken off below included
  const floor = floorOf(s, player, id, chars, provider?.faceDown === true, alt?.name);
  const payNow1 = (plan: CostPlan, assist = true): Denial | null => {
    const m0 = modifiedPlan(s, player, id, plan, chars, provider?.faceDown === true, alt?.name);
    if ('denial' in m0) return m0.denial;
    const m = permitReduce > 0 ? { plan: { ...m0.plan, mana: reduceGeneric(m0.plan.mana, permitReduce).mana } } : m0; // edh-d-100
    const sac = sacrificeReductionOf(alt);
    if (floor === null) return sac ? emergePayable(s, player, id, m.plan, sac) : alt?.tapReduces ? tapReducePayable(s, player, id, m.plan) : payableWithOptions(s, player, id, m.plan, assist);
    if (sac) return emergePayable(s, player, id, m.plan, { ...sac, reduce: (st, p, c) => { const r = sac.reduce(st, p, c); return r && floor(r); } });
    if (alt?.tapReduces) return tapReducePayable(s, player, id, m.plan, floor);
    const total = floor(m.plan);
    return total === null ? floorDenial : payableWithOptions(s, player, id, total, assist);
  };
  // CR 601.2b, 601.2f: under a floor, the way each Phyrexian or {2/W} symbol is paid is announced first: the spell can be cast when some way can be paid
  const payNow = (plan: CostPlan, assist = true): Denial | null => {
    const d = payNow1(plan, assist);
    if (d === null || floor === null) return d;
    return flexVariants(plan).some((v) => payNow1(announceFlex(plan, v), assist) === null) ? null : d;
  };
  const baseHasX = altCost ? costHasX(altCost) : !during?.free && countX(chars.manaCost) > 0; // CR 107.3a: X in an alternative cost is announced; without one X is 0 (CR 107.3b)
  // edh-d-98 (CR 107.3, 107.3b, 601.2b; Mind Grind ruling 2013-01-24): a spell whose own "X can't be 0" (SpellAbilityDef.xMin) can't be cast with no X announced (without
  // paying its mana cost, X is 0)
  const ownXMin = (chars.abilities.find((a) => a.def.kind === 'spell')?.def as { xMin?: number } | undefined)?.xMin ?? 0;
  // edh-j-18 (CR 107.3, 107.3b, 601.2b; Light Up the Night): "If you cast this spell this way, X can't be 0." of an alternative cost that announces no X (X would be 0) can't be met: not offered
  if (!baseHasX && (info0SpellXIs(chars) !== undefined)) return { denial: deny(`${chars.name} can't be cast without paying its mana cost's X: its text defines X.`, 'CR 107.3', 'CR 107.3b') }; // edh-j-317
  if (!baseHasX && (alt?.xMin ?? 0) > 0) return { denial: deny(`${chars.name} can't be cast this way: its X can't be 0 and this cost announces no X.`, 'CR 107.3', 'CR 107.3b', 'CR 601.2b') };
  if (!baseHasX && ownXMin > 0) return { denial: deny(`${chars.name} can't be cast without announcing its X (X can't be 0).`, 'CR 107.3', 'CR 107.3b', 'CR 601.2b') };
  // r3-cost (CR 107.3, 601.2b): "X can't be greater than ..." must be readable now
  if (xCap(s, player, id, options.additional) === undefined) return { denial: deny(`This engine build can't read the largest X ${chars.name} allows, so it is not offered.`, 'CR 107.3', 'CR 601.2b') };

  // CR 601.2c, 601.2h: a target filter that reads X needs SOME X the player can pay for to have a target (WP30 review: the legal actions are exact enough for the
  // UI). The bound is the largest X the base and mandatory costs allow (the X of optional costs and modes comes later and only adds to the cost); a spell
  // with no X to announce has X = 0.
  // pc-statics-1: and a spell with X in its cost, whose targets may be protected from "mana value N or less" (rules/targets.ts#targetOptions judges it with the largest X)
  if (programs.some(programFiltersMentionX) || baseHasX) {
    const hasX = baseHasX || mandatory.some(costHasX);
    const scanAll = costFilterHasX(altCost) || mandatory.some(costFilterHasX);
    // CR 601.2b-c, 702.132a: castSpell offers only the X the caster's own mana pays (edh-e-29: a helper may pay less, or nothing), so the X the targets are judged with is the same
    const xs = hasX ? payableXs((n) => payNow(addPlans(base(n), planFromCostDefs(mandatory, n)), false) === null, scanAll) : [0];
    aenv.xMax = xs.length ? xs[xs.length - 1]! : 0;
    // CR 601.2b, 202.3e: a "can't cast" effect that reads the mana value forbids the spell when it forbids every X the caster could pay for
    if (baseHasX && xs.length > 0 && during?.free !== true) {
      const xDenial = hookpoints.canCast(gameOf(s), id, player, face, { ...(method !== undefined ? { method } : {}), ...(fused ? { fused: true } : {}), ...(chars !== printed ? { chars } : {}), xValues: xs });
      if (xDenial) return { denial: xDenial };
    }
    if (baseHasX) aenv.castingSpell = true; // pc-statics-1
    // edh-d-98 (CR 107.3, 601.2b; Mind Grind): "X can't be 0.": some payable X at least that, or the spell is not castable now
    const floorX = Math.max(ownXMin, alt?.xMin ?? 0); // edh-j-18: and the "X can't be 0" of an alternative cost (Light Up the Night)
    if (baseHasX && floorX > 0 && !xs.some((n) => n >= floorX)) return { denial: deny(`You can't pay for ${chars.name} with any value of X it allows (X can't be 0).`, 'CR 107.3', 'CR 601.2b', 'CR 601.2h') };
  }
  const noTarget = deny(`${chars.name} needs a target but there is no legal one.`, 'CR 601.2c', 'CR 115.1');
  // CR 601.2a, 115.5: the card is on the stack as its targets are chosen, so it is never a target of its own (a flashback card in the graveyard is no "target card from your graveyard")
  // CR 601.2a, 601.2c, 702.103b, 712.11a: targets are chosen with the card on the stack as the spell it is cast as (a bestowed Aura spell, a back face up), so
  // protection and the like are judged against that spell, not the card where it is now
  const asSpell = provider !== undefined && chars !== printed && programs.some((p) => p.targets.length > 0 || p.modes !== undefined) ? spellOverlay(s, o, provider, face, player) : s;
  const denied = programsDenial(asSpell, programs, player, id, noTarget, id, aenv);
  // CR 115.1: what is on the table but can't be chosen, and why (hexproof, shroud, protection), so the denial explains itself
  const unplayable = denied === noTarget ? noTargetWithReasons(asSpell, programs.flatMap(allSpecs), player, id, noTarget) : denied;

  const required = addPlans(base('unannounced'), planFromCostDefs(mandatory, 'unannounced'));
  let blocked = unplayable ?? payNow(required);
  // FAST5X E23 (CR 601.2b, 106.6, 202.3e): mana restricted to spells of some mana value may pay for an X spell only with a large enough X ("spells with mana
  // value 4 or greater"): such a spell is castable when SOME X is payable
  // (only with restricted mana at hand: every value of X up to the cap is tried, CR 107.3a)
  if (blocked && !unplayable && (baseHasX || mandatory.some(costHasX)) && hasRestrictedMana(s, player)
    && payableXs((n) => payNow(addPlans(base(n), planFromCostDefs(mandatory, n))) === null, true).length > 0) blocked = null;
  // FAST5X E1 (CR 601.2b-c, 601.2f): an optional additional cost the player may announce can make the spell castable: its targets (gift's "instead counter
  // target spell", CR 702.174m) or a reduction that reads it ("costs {2} less to cast if it's bargained")
  if (blocked && !optionalCostMakesCastable(s, o, face, player, options.additional, required, {
    targets: (paid) => programsDenial(asSpell, programs, player, id, noTarget, id, { ...aenv, costsPaid: { ...aenv.costsPaid, ...paid } }) === null,
    manaOf: sacrificeReductionOf(alt) || alt?.tapReduces ? undefined : (st, plan) => {
      const m = modifiedPlan(st, player, id, plan, chars, provider?.faceDown === true, alt?.name);
      return 'denial' in m ? null : JSON.stringify([m.plan.mana, m.plan.tap, m.plan.untap, m.plan.loyalty ?? null]);
    },
    payable: (st, plan) => {
      const m = modifiedPlan(st, player, id, plan, chars, provider?.faceDown === true, alt?.name);
      return !('denial' in m) && (sacrificeReductionOf(alt) ? emergePayable(st, player, id, m.plan, sacrificeReductionOf(alt)!) : alt?.tapReduces ? tapReducePayable(st, player, id, m.plan) : payableWithOptions(st, player, id, m.plan)) === null;
    },
  })) return { denial: withOwnCardNote(blocked, o.zone === 'hand') };
  // M6-5, CR 601.2b, 601.2h: one cost of every mandatory choice group must be payable with the rest
  const noGroup = groupedCostsDenial(options.additional, (chosen) => payNow(addPlans(required, planFromCostDefs(chosen, 'unannounced'))) === null, chars.name);
  if (noGroup) return { denial: noGroup };
  // CR 601.2b, 700.2: the number of modes the card requires must be choosable AND payable (each mode's own cost is added, CR 700.2h); a spell that can't get its modes isn't castable.
  const noModes = modesDenial(s, programs, player, id, id, aenv, (costs) => payNow(addPlans(required, planFromCostDefs(costs, 'unannounced'))) === null);
  if (noModes) return { denial: noModes };

  const info: CastInfo = { object: o, face, chars, method, baseHasX, fused, programs, base, additional: options.additional };
  if (alt) info.alt = alt;
  if (provider) info.provider = provider;
  if (topUse?.key) info.topOnce = topUse.key;
  if (topUse?.onUse) info.topOnUse = topUse.onUse; // edh-h-68
  if (topUse?.addCost) info.topAddCost = topUse.addCost; // edh-d-44
  if (topUse?.gainsThisTurn) info.topGains = { keyword: topUse.gainsThisTurn, source: topUse.source ?? '' }; // edh-cast-12
  if (topUse?.entersAbilities) info.topEntersAbilities = { abilities: topUse.entersAbilities, source: topUse.source ?? '' }; // edh-k-20
  if (topUse?.entersWith) info.topEnters = { counters: topUse.entersWith, source: topUse.source ?? '' }; // std-rx27 (CR 614.1c)
  if (gyUse) info.gyPermit = gyUse;
  if (permitIncrease) info.permitIncrease = permitIncrease; // std-exile-play-1-3
  const permitIncreaseIf = permitted && !byTop && !fused && !during ? namedPermitIncreaseUnlessTargets(s, player, id) : null;
  if (permitIncreaseIf) info.permitIncreaseUnlessTargets = permitIncreaseIf; // edh-j-314
  const permitKeyword = permitted && !byTop && !fused && !during ? namedPermitSpellKeyword(s, player, id) : null;
  if (permitKeyword !== null) info.permitKeyword = permitKeyword; // edh-d-91
  if (permitted && !byTop && !fused && !during && o.zone !== 'hand' && namedPermitPlayedTapped(s, player, id, false)) info.permitTapped = true; // edh-j-55 (CR 614.1c)
  if (permitReduce > 0) info.permitReduce = permitReduce; // edh-d-100
  const singleKey = permitted && !byTop && !fused && namedPermit(s, player, id, false) ? namedSingleKey(s, player, id, false, method) : null;
  if (singleKey !== null) info.singleKey = singleKey; // std-rx27
  if (linkUse && (linkUse.key !== null || linkUse.entersWith || linkUse.addCost)) info.linkedPermit = { ...linkUse, key: linkUse.free ? null : linkUse.key }; // std-rx27 (a free one's key: grantedAlt)
  if (flashAddCost) info.flashAddCost = flashAddCost;
  if (flashIfTargets) info.flashIfTargets = flashIfTargets; // edht4
  if (flashXLimit !== undefined) info.flashXLimit = flashXLimit; // edh-d-44
  if (flashIfCostPaid !== undefined) info.flashIfCostPaid = flashIfCostPaid; // edh-j-510
  if (offTimingSacrifice) info.offTimingSacrifice = true; // edh-perms-4
  if (during?.landsOnly === true) info.landsOnly = true; // edh-k-42
  if (viaAnyTypeChoice) info.anyTypeChoice = true; // edh-m-23
  if (anyManaType) info.anyManaType = anyManaType === 'color' || anyManaType === 'colorless' || anyManaType === 'snow' ? anyManaType : true; // edh-d-97 (review): the payment keeps the narrow rider
  // r5-repl (CR 614.1a, 400.7): "If that spell would be put into a graveyard, exile it instead" of the permission it is cast with (not a top-card one)
  const gyInstead = permitted && !byTop && !fused ? graveyardInsteadPermit(s, player, id) : undefined;
  if (gyInstead) info.permitGraveyard = gyInstead;
  // p2-graveyard-2 (CR 614.1a, 400.7): ... and of the graveyard permission it is cast with ("If a spell cast this way would be put into your graveyard, exile it instead");
  // the card is its owner's, so "your graveyard" is the graveyard it would go to (CR 400.3)
  else if (gyUse?.graveyardInstead && (gyUse.graveyardInstead.yours !== true || o.owner === player)) info.permitGraveyard = { to: gyUse.graveyardInstead.to, source: gyUse.source };
  // edh-next-127 (CR 603.7a; The Ruinous Powers): "When you cast a spell this way, ..." of the named-object permission it is cast with (not a top-card one)
  const onCast = permitted && !byTop && !fused ? onCastPermits(s, player, id) : [];
  if (onCast.length > 0) info.permitOnCast = onCast;
  if (grantedUse) info.grantedAlt = grantedUse;
  return { info };
}

/**
 * FAST5X E1 (CR 601.2b-c, 601.2f, 702.166a, 702.174m): a spell that can't be cast without its optional additional costs may still be castable with one of
 * them announced: its targets depend on it ("Counter target creature spell. If the gift was promised, instead counter target spell.") or a cost reduction
 * reads it ("This spell costs {2} less to cast if it's bargained"). Each optional cost (not a choice group's) is tried alone: the targets with that cost
 * announced, and the total cost with the card looked at as the spell it would be (a hypothetical stack record on a copy of the state, read by
 * statics/match.ts `wasCast`) and that cost added to the plan. A cost that is choosing an opponent needs one (CR 702.174a). Pure.
 */
function optionalCostMakesCastable(
  s: GameState, o: GameObject, face: number, player: PlayerId, additional: readonly AdditionalOption[], required: CostPlan,
  check: { targets: (paid: CostsPaid) => boolean; payable: (s: GameState, plan: CostPlan) => boolean; manaOf?: (s: GameState, plan: CostPlan) => string | null },
): boolean {
  for (const opt of additional) {
    if (!opt.optional || opt.choiceGroup !== undefined || opt.name === undefined) continue;
    if (opt.choosePlayer === 'opponent' && !s.players.some((p) => p.id !== player && !p.hasLost)) continue;
    // std-costs-1 (CR 601.2b, 601.2f): a cost whose announced number a reduction reads ("for each permanent sacrificed this way") is tried with each number
    if (opt.announceCount === true) {
      // the mana to pay for each number already found unpayable: one more object to give up with the same mana is no easier to pay
      const failed = new Set<string>();
      for (let n = 1; n <= countCap(s, player, opt.cost); n++) {
        const fixed = withAnnouncedCount(opt.cost, n);
        if (fixed === null) break;
        const paidN: CostsPaid = { additional: [opt.name], counts: { [opt.name]: n } };
        if (!check.targets(paidN)) break;
        const hypoN: GameState = { ...s, objects: { ...s.objects, [o.id]: { ...o, stack: { kind: 'spell', face, targets: [], costsPaid: paidN, caster: player } } } };
        const planN = addPlans(required, planFromCostDefs([fixed], 'unannounced'));
        const mana = check.manaOf?.(hypoN, planN) ?? null;
        if (mana !== null && failed.has(mana)) continue;
        if (check.payable(hypoN, planN)) return true;
        if (mana !== null) failed.add(mana);
      }
      continue;
    }
    const costsPaid: CostsPaid = { additional: [opt.name], ...(isKickerName(opt.name) ? { kicked: 1 } : {}) };
    if (!check.targets(costsPaid)) continue;
    const hypo: GameState = { ...s, objects: { ...s.objects, [o.id]: { ...o, stack: { kind: 'spell', face, targets: [], costsPaid, caster: player } } } };
    if (check.payable(hypo, addPlans(required, planFromCostDefs([opt.cost], 'unannounced')))) return true;
  }
  return false;
}

/**
 * CR 205.4e: "A player can't cast a legendary instant or sorcery spell unless that player controls a legendary creature or a legendary planeswalker." `chars`
 * are the characteristics of the face (or fused halves) being cast; the permanents are read after continuous effects (CR 613: a creature that lost Legendary,
 * an animated legendary land, a control change via `controllerOf`). Pure.
 */
/** `chars` (the face being cast) with the creature types the card has where it is, when that face is the one it shows there. */
function permitChars(s: GameState, o: GameObject, face: number, chars: Chars, other: boolean): Chars {
  if (other || o.face !== face || o.faceDown) return chars;
  const live = getChars(s, o.id);
  if (live.name !== chars.name || JSON.stringify(live.subtypes) === JSON.stringify(chars.subtypes)) return chars;
  return { ...chars, subtypes: live.subtypes };
}

/** Could every required target of `programs` be chosen with X announced as `x`? A spec whose count can't be read yet counts as feasible (the announcement decides). */
function targetsFeasibleAt(g: Game, player: PlayerId, stackId: ObjectId, programs: readonly EffectProgram[], aenv: AnnounceEnv, x: number, memo?: Map<string, boolean>): boolean {
  const raw = programs.flatMap((p) => p.targets);
  if (raw.length === 0) return true;
  const env: AnnounceEnv = { ...aenv, x };
  try {
    const specs = raw.map((sp) => withFixedCounts(env, sp));
    // the same specs (their counts fixed with X) and the same required ones have the same answer for every X, unless a spec reads X itself (a filter, a count,
    // a divided amount: "X target creatures", "X damage divided as you choose")
    const key = memo === undefined ? '' : `${filterMentionsX(specs) ? x : ''}|${JSON.stringify(specs)}|${specs.map((sp) => specRequired(env, sp)).join(',')}`;
    const hit = memo?.get(key);
    if (hit !== undefined) return hit;
    const ok = specsFeasibility(g.s, specs, (sp) => specRequired(env, sp), player, stackId, stackId, x) !== 'no';
    memo?.set(key, ok);
    return ok;
  } catch (e) {
    if (e instanceof IllegalAction) return true;
    throw e;
  }
}

export function legendarySpellDenial(s: GameState, player: PlayerId, chars: Chars): Denial | null {
  if (!chars.supertypes.includes('Legendary') || !(hasType(chars, 'Instant') || hasType(chars, 'Sorcery'))) return null;
  for (const pid of s.zones.battlefield) {
    const p = s.objects[pid];
    if (!p || p.phasedOut) continue;
    const c = charsOfObject(s, p);
    if (c.controller === player && c.supertypes.includes('Legendary') && (hasType(c, 'Creature') || hasType(c, 'Planeswalker'))) return null;
  }
  return deny(`${chars.name} is a legendary ${hasType(chars, 'Instant') ? 'instant' : 'sorcery'}: you can cast it only while you control a legendary creature or a legendary planeswalker.`, 'CR 205.4e', 'CR 601.3');
}

/**
 * edh-combat-7 (CR 702.119a, 702.48a): the alternative costs that name a permanent to sacrifice as they are announced and reduce the total cost by it: emerge (its mana value, generic) and
 * offering (its mana cost, CR 702.48c). Null for any other cost.
 */
type SacrificeReduction = { method: 'emerge' | 'offering'; reduce: typeof emergeReduction; rule: string };
/**
 * How a spell cast with an alternative cost another permanent grants is named in the log (CR 118.9): "without paying its mana cost" when the cost is nothing
 * at all, "by paying {G}" (a paid {0} included), "by paying 3 life", or "by paying its alternative cost (Discard a card)".
 */
function grantedHow(cost: CostDef): string {
  const nothing = Object.values(cost as Record<string, unknown>).every((v) => v === undefined || v === false || (Array.isArray(v) && v.length === 0));
  if (nothing) return ' without paying its mana cost';
  const t = costText(planFromCostDef(cost, 0));
  if (/^\{[^}]*\}( ?\{[^}]*\})*$/.test(t)) return ` by paying ${t}`;
  if (/^Pay [^,]+$/.test(t)) return ` by paying ${t.slice(4)}`;
  return ` by paying its alternative cost (${t.replace(/(^|, )([A-Z])(?=[a-z])/g, (_, sep: string, c: string) => `${sep}${c.toLowerCase()}`)})`; // each part as an instruction in the sentence
}

function sacrificeReductionOf(alt: { name: string } | undefined): SacrificeReduction | null {
  if (alt?.name === 'emerge') return { method: 'emerge', reduce: emergeReduction, rule: 'CR 702.119a' };
  if (alt?.name === 'offering') return { method: 'offering', reduce: offeringReduction, rule: 'CR 702.48a' };
  return null;
}

/** CR 702.119, 702.48: the emerge or offering cost can be paid when SOME permanent can be sacrificed for it and the reduced total is payable. */
function emergePayable(s: GameState, player: PlayerId, id: ObjectId, plan: CostPlan, how: SacrificeReduction): Denial | null {
  if (emergePayableCandidates(s, player, id, plan, how.reduce).length > 0) return null;
  return payableWithOptions(s, player, id, plan) ?? deny(`You have no permanent to sacrifice for the ${how.method} cost.`, how.rule);
}

/**
 * FAST5X E6 (CR 702.187b, 400.7): mayhem's "as long as you discarded this card this turn": this turn's history has a discard (CR 701.9) whose subject is this
 * very object (the history names the card by its id in the zone it went to, rules/history.ts), by its owner (only the hand's owner discards from it). A card
 * discarded and then returned to the graveyard another way is a new object, so it does not count. Pure.
 */
export function discardedThisTurn(s: GameState, o: GameObject): boolean {
  return s.history.some((h) => h.turn === s.turn.number && h.ev === 'action' && h.facts['verb'] === 'discard' && h.subject === o.id && (h.actor === undefined || h.actor === o.owner));
}

/** FAST5X E6 (CR 702.180a): the part of a harmonize cost that taps the chosen creature ("tapping up to one untapped creature you control"). */
const tapReducePart = (chosen?: ObjectId): PlanPart => ({ kind: 'tapUntapped', filter: { types: ['Creature'] }, count: 1, ...(chosen !== undefined ? { chosen: [chosen] } : {}) });

/** The power a creature tapped for a harmonize cost reduces the total cost by (CR 702.180a: generic mana equal to its power; none below 0), or null when unknown. */
function tapReduceAmount(s: GameState, id: ObjectId): number | null {
  const o = s.objects[id];
  if (!o) return null;
  const p = ptNumbers(charsOfObject(s, o)).power;
  return p === null ? null : Math.max(0, p);
}

/**
 * FAST5X E6 (CR 702.180a-b, 601.2f, 118.7a): the total cost with the creature chosen for the harmonize cost: reduced by generic mana equal to its power, and the
 * creature tapped as part of the payment (an already chosen tap part, paid before the mana, rules/pay.ts). Null when its power can't be read.
 */
export function tapReduction(s: GameState, plan: CostPlan, id: ObjectId): CostPlan | null {
  const n = tapReduceAmount(s, id);
  if (n === null) return null;
  return { ...plan, mana: reduceGeneric(plan.mana, n).mana, other: [...plan.other, tapReducePart(id)] };
}

/** The creatures that may be tapped for a harmonize cost whose total cost is `plan` (untapped creatures the player controls, CR 702.180a) and keep it payable. */
export function tapReduceCandidates(s: GameState, player: PlayerId, spellId: ObjectId, plan: CostPlan, floor?: (plan: CostPlan) => CostPlan | null): ObjectId[] {
  return partCandidates(s, player, null, tapReducePart(), plan).filter((c) => {
    const reduced0 = tapReduction(s, plan, c);
    const reduced = reduced0 !== null && floor ? floor(reduced0) : reduced0;
    return reduced !== null && payableWithOptions(s, player, spellId, reduced) === null;
  });
}

/** CR 702.180a: a harmonize cost can be paid with no creature tapped ("up to one") or with some creature whose tap leaves the total payable. */
function tapReducePayable(s: GameState, player: PlayerId, id: ObjectId, plan: CostPlan, floor?: (plan: CostPlan) => CostPlan | null): Denial | null {
  const whole = floor ? floor(plan) : plan;
  const plain = whole === null ? floorDenial : payableWithOptions(s, player, id, whole);
  if (plain === null || tapReduceCandidates(s, player, id, plan, floor).length > 0) return null;
  return plain;
}

/** A floor ("costs three mana to cast") that can't be applied to the total cost: the way of paying a Phyrexian or {2/W} symbol decides it (CR 601.2b, 601.2f). */
const floorDenial: Denial = deny('The total cost of this spell under a "costs at least N mana" effect depends on how its Phyrexian or hybrid mana is paid, which is not announced.', 'CR 601.2b', 'CR 601.2f');

/** Cost increases and reductions (CR 601.2f, 118.7): the modifiers of statics/costmods.ts applied to the plan's mana. A cost that can't be worked out reverses the cast. */
export function applyCostModifiers(g: Game, player: PlayerId, spell: GameObject, plan: CostPlan): CostPlan {
  const m = modifiedPlan(g.s, player, spell.id, plan);
  if ('denial' in m) throwDenial(m.denial);
  return m.plan;
}

/**
 * CR 601.2f, 118.7: how much generic mana the cost modifiers now in play add to casting this card's face with X = 0 (Thalia, Sphere of Resistance, Damping
 * Sphere; negative for a reduction), for a bot's planning; 0 when there is no such card or the change can't be worked out. Pure.
 */
export function castCostChange(s: GameState, player: PlayerId, id: ObjectId, face = 0): number {
  const o = s.objects[id];
  const def = o ? s.defs[o.defId] : undefined;
  if (!o || !def || face < 0 || face >= def.faces.length) return 0;
  const chars = faceChars(def, face);
  const mana = (chars.manaCost ?? []).filter((m) => m.kind !== 'variable');
  const m = modifiedPlan(s, player, id, { mana, tap: false, untap: false, other: [] }, chars);
  if ('denial' in m) return 0;
  const count = (ms: readonly ManaSymbol[]): number => ms.reduce((n, x) => n + (x.kind === 'generic' ? x.amount : x.kind === 'variable' ? 0 : 1), 0);
  return count(m.plan.mana) - count(mana);
}

/**
 * CR 601.2f: the names of the other objects whose cost changes apply to casting this card's face now (Ruby Medallion, Thalia, Guardian of Thraben), each
 * once, in timestamp order; the card's own changes (affinity) are left out. An app shows them beside the change `castCostChange` gives.
 */
export function castCostSources(s: GameState, player: PlayerId, id: ObjectId, face = 0): string[] {
  const o = s.objects[id];
  const def = o ? s.defs[o.defId] : undefined;
  if (!o || !def || face < 0 || face >= def.faces.length) return [];
  const chars = faceChars(def, face);
  const hits = costModsFor(s, id, player, chars);
  const base = (chars.manaCost ?? []).filter((m) => m.kind !== 'variable');
  return [...new Set(namedCostHits(base, hits).filter((h) => h.source !== id && h.unknown !== true && !costModIsNil(h)).map((h) => h.name))];
}

/**
 * The plan with the cost modifiers that apply to the spell (a card about to be cast, seen as the face `chars`, or the spell on the stack), or why its total cost
 * can't be determined (a modifier's amount the engine can't evaluate: never a guess, design 1.1.4). Pure. The history count (`happenedCount`: "for each creature
 * that died this turn") is evaluated here because statics may not read rules/history.ts (design 5.4). Owner of the modifiers: WP16 (statics/costmods.ts).
 */
export function modifiedPlan(s: GameState, player: PlayerId, spell: ObjectId, plan: CostPlan, chars?: Chars, faceDown = false, via?: string): { plan: CostPlan } | { denial: Denial } {
  const hits = costModsFor(s, spell, player, chars, faceDown, via);
  if (hits.length === 0) return { plan: applyOnlyX(plan) };
  // trek-15 (CR 506.3, 601.2f; Own the Day): "for each opponent you attacked this turn", the modifier's controller's attacks of the turn (a combat's own count has no cost)
  const history = (q: Quantity, hit: CostModHit): number | undefined =>
    typeof q === 'number' ? undefined
    : q.q === 'happenedCount' ? happenedCountOf(s, q, { you: hit.controller, ...(hit.source !== null ? { sourceId: hit.source } : {}) })
    : q.q === 'happenedDistinct' ? distinctHistory(s, q.event, q.scope, q.by, { you: hit.controller, ...(hit.source !== null ? { sourceId: hit.source } : {}) }, q.what) // edh-next-58 (CR 205.2a, 601.2f; Korvold, Gleeful Glutton): the card types among the permanents sacrificed this turn
    : q.q === 'costSymbols' ? colorSymbolCount((chars ?? hit.cx.all.get(spell))?.manaCost, q.color) // edhj381 (CR 107.4, 202.1, 601.2f; Drought): the symbols of the spell's own printed mana cost, whatever is paid (an alternative cost, kicker, a free cast); a face-down spell has none
    : q.q === 'casterSpellsCastThisTurn' ? s.players.find((p) => p.id === player)?.turnStats.spellsCast ?? 0 // edh-next-12 (CR 601.2f, 601.2i; Damping Sphere): the spells the caster cast before this one
    : q.q === 'casterControlledCount' ? findObjects(s, { ...q.filter, controller: 'you' }, filterCtxOutside(s, { controller: player, x: null })).length // edh-c-73 (CR 601.2f, 109.4; Hum of the Radix): the permanents the caster controls
    : q.q === 'lifeGainedThisTurn' ? s.players.find((p) => p.id === hit.controller)?.turnStats.lifeGained ?? 0 // edh-next-9 (CR 119.3, 601.2f): the life the caster gained so far this turn
    : q.q === 'opponentsAttacked' && q.scope === 'turn' ? opponentsAttackedCount(s, hit.controller, null)
    : q.q === 'opponentsAttacked' && q.present === true && q.scope === undefined ? opponentsAttackedNow(s, hit.controller) // edh-e-16 (CR 506.3, 601.2f): "for each opponent you're attacking"
    // edh-next-9 (CR 601.2f, 102.3, 120.2a; Gnoll War Band ruling 2022-06-10: opponents who left the game are not counted): "for each opponent who was dealt damage this turn", the players of `of` still in the game with enough matching events in the history, each judged alone
    : q.q === 'happenedPlayers' && q.of.ref === 'each' && (q.of.who === 'opponent' || q.of.who === 'player')
      ? happenedPlayersOf(s, s.players.filter((p) => !p.hasLost && (q.of.ref === 'each' && q.of.who === 'player' || p.id !== hit.controller)).map((p) => p.id), q.event, q.scope, q.times, { you: hit.controller, ...(hit.source !== null ? { sourceId: hit.source } : {}) }).length
    : undefined;
  const r = modifyMana(plan.mana, hits, history);
  if ('unknown' in r) return { denial: deny(`The engine can't work out the cost change "${r.unknown.text}" (${r.unknown.name}), so the total cost of this spell is unknown.`, 'CR 601.2f') };
  // r5-cost (CR 601.2f, 119.4): "cost an additional 3 life to cast": the total cost includes paying that life (`CostModDef.change.life`)
  // edh-e-46 (CR 601.2f, 119.4; Phyrexian Purge): with `times`, "costs 3 life more to cast for each target": the life is paid once for each time (a count that can't be worked out makes the cost unknown)
  let lifeUnknown: CostModHit | undefined;
  const life = hits.flatMap((h) => {
    if (h.def.change.kind !== 'increase' || h.def.change.life === undefined || h.def.change.life <= 0) return [];
    const t = h.def.change.times === undefined ? 1 : costQuantity(h, h.def.change.times, history);
    if (t === undefined) { lifeUnknown ??= h; return []; }
    const amount = h.def.change.life * Math.max(0, Math.floor(t));
    return amount > 0 ? [{ kind: 'payLife' as const, amount }] : [];
  });
  if (lifeUnknown) return { denial: deny(`The engine can't work out the cost change "${lifeUnknown.name}", so the total cost of this spell is unknown.`, 'CR 601.2f') };
  // edhj381 (CR 601.2f, 118.8; Drought): "cost an additional "Sacrifice a Swamp" to cast for each black mana symbol": one sacrifice part for each such modifier (a count that can't be worked out leaves the cost unknown)
  let sacUnknown: CostModHit | undefined;
  const sacrifices = hits.flatMap((h) => {
    const f = h.def.change.sacrifice;
    if (h.def.change.kind !== 'increase' || f === undefined) return [];
    const t = h.def.change.times === undefined ? 1 : costQuantity(h, h.def.change.times, history);
    if (t === undefined) { sacUnknown ??= h; return []; }
    const count = Math.max(0, Math.floor(t));
    return count > 0 ? [{ kind: 'sacrifice' as const, filter: f, count }] : [];
  });
  if (sacUnknown) return { denial: deny(`The engine can't work out the cost change "${(sacUnknown as CostModHit).name}", so the total cost of this spell is unknown.`, 'CR 601.2f') };
  const extra = [...life, ...sacrifices];
  return { plan: applyOnlyX({ ...plan, mana: r.mana, ...(extra.length > 0 ? { other: [...plan.other, ...extra] } : {}) }) }; // edh-next-85: "Spend only black mana on X" after every cost change (CR 601.2f)
}

/**
 * CR 601.2f, 118.7: the cost modifiers that change the total cost of `base`, the ones a payment and the log name. A reduction of generic mana alone changes
 * nothing on a cost with no generic mana to take off ({G}{G}{G} with "cost {1} less"). A "costs at least N mana" floor (Trinisphere) changes nothing on a cost
 * that is already N mana or more; of several floors only the largest is named (a second Trinisphere adds nothing to the first).
 */
function namedCostHits(base: readonly ManaSymbol[], hits: readonly CostModHit[]): CostModHit[] {
  const manaKey = (m: readonly ManaSymbol[]): string => m.map((y) => JSON.stringify(y)).sort().join('|');
  const same = (a: readonly CostModHit[], b: readonly CostModHit[]): boolean => {
    const x = modifyMana(base, a);
    const y = modifyMana(base, b);
    return 'mana' in x && 'mana' in y && manaKey(x.mana) === manaKey(y.mana);
  };
  const floors = hits.filter((h) => h.def.change.kind === 'floor');
  const floorOf = (h: CostModHit): number => (typeof h.def.change.generic === 'number' ? h.def.change.generic : 0);
  const topFloor = floors.reduce<CostModHit | undefined>((a, b) => (a === undefined || floorOf(b) > floorOf(a) ? b : a), undefined);
  const floorsIdle = same(hits, hits.filter((o) => o.def.change.kind !== 'floor'));
  const idle = (h: CostModHit): boolean => {
    const c = h.def.change;
    if (c.kind === 'floor') return floorsIdle || h !== topFloor;
    if (c.kind !== 'reduce' || (c.mana ?? []).length > 0 || c.loyalty !== undefined || c.sacrifice !== undefined || c.life !== undefined) return false;
    return same(hits, hits.filter((o) => o !== h));
  };
  return hits.filter((h) => !idle(h));
}

/** The cost modifiers of a spell as the `payCost` decision names them (CR 601.2f): one per modifier whose amount is known. */
function costChangesOf(hits: readonly CostModHit[]): NonNullable<PayCostDecision['costChanges']> {
  return hits.filter((h) => h.unknown !== true && !costModIsNil(h)).map((h) => ({ source: h.name, text: h.text.trim().replace(/~/g, h.name) || resolvedCostChangeText(h.def.change.kind), kind: h.def.change.kind }));
}

/** CR 611.2: a cost change made by a spell or ability that already resolved has no ability text of its own; it is named by what it does. */
function resolvedCostChangeText(kind: CostModHit['def']['change']['kind']): string {
  return kind === 'reduce' ? 'a cost reduction from an effect that resolved earlier' : kind === 'increase' ? 'a cost increase from an effect that resolved earlier' : 'a cost change from an effect that resolved earlier';
}

/** A cost's text after "by paying": its parts without their own verb "Pay" ("Pay 3 life" is "3 life"; "{2}{U}" stays). */
const paidWords = (text: string): string => text.split(', ').map((part) => part.replace(/^Pay (?=\S)/, '')).join(', ');

/**
 * What a spell remembers when it becomes a permanent (CR 400.7d, 607.2i): the costs paid (kicker, buyback, the alternative cost), X, the zone it was cast from
 * and the turn. Copied to `GameObject.cast` by the resolution (core/resolve.ts), so "if it was kicked" and "when it enters, if it was cast" work after the spell has gone.
 */
export function castRecordOf(spell: GameObject, turn: number): NonNullable<GameObject['cast']> | undefined {
  const info = spell.stack;
  if (!info || info.kind !== 'spell') return undefined;
  const paid = JSON.parse(JSON.stringify(info.costsPaid)) as typeof info.costsPaid;
  if (info.isCopy || info.notCast === true) {
    // CR 707.10: a copy of a spell copies the costs paid for it (kicked, evoked, dashed, squad) and its X; it was not cast, so no mana was spent on it and no one cast it
    delete paid.manaSpent; delete paid.assisted; delete paid.convoked; delete paid.costLinks;
    return { costsPaid: paid, ...(info.x !== undefined ? { x: info.x } : {}), ...(paid.alternative !== undefined ? { via: paid.alternative } : {}), turn, copy: true };
  }
  return { costsPaid: paid, ...(info.x !== undefined ? { x: info.x } : {}), from: info.castFrom ?? 'hand', ...(paid.alternative !== undefined ? { via: paid.alternative } : {}), turn, ...(info.caster !== undefined ? { by: info.caster } : {}),
    ...(info.controlLost === true ? { controlLost: true as const } : {}), ...(info.castChecks !== undefined ? { castChecks: { ...info.castChecks } } : {}), ...(info.castOrdinal !== undefined ? { nth: info.castOrdinal.turn } : {}) }; // edh-d-111: its place among its caster's spells that turn // std-rx22: CR 702.62a, the caster lost control of the spell; edh-next-37: the "as you cast" answers stay on the permanent
}

export function castSpell(g: Game, action: Extract<Action, { type: 'cast' }>, during?: ResolutionCastOptions): void {
  const { player } = action;
  const check = castCheck(g.s, player, action.card, action.face, action.method, during);
  if ('denial' in check) {
    assertAllowed(check.denial);
    return;
  }
  const { info } = check;
  const name = g.player(player).name;
  const faceDown = info.provider?.faceDown === true; // M6-3 INTERFACE CHANGE: CR 708.4, 708.5 (actions/cast-options.ts#CastOptionProvider.faceDown)
  const spellName = faceDown ? 'a face-down spell' : info.chars.name;

  // Casting restrictions the engine can't check (conditional wording) are shown, never silently skipped.
  for (const a of info.chars.abilities) {
    if (a.def.kind !== 'manual') continue;
    for (const line of a.def.text.split('\n')) {
      if (isCastRestrictionLine(line)) {
        g.log(`${spellName} has a casting restriction the engine can't check yet: "${line.trim()}" Make sure it was legal to cast.`, { rules: ['CR 601.3'], level: 'manual' });
      }
    }
  }

  // M11-1, CR 903.8: a commander cast from the command zone: its tax (an additional cost) and, once cast, one more cast counted (read before it moves)
  const taxCost = commanderTaxCost(g.s, info.object);
  const fromCommandZone = info.object.zone === 'command' && isCommander(g.s, info.object);

  // CR 601.2a: the card becomes a spell on the stack, controlled by the caster.
  // edh-next-143 (CR 601.2a; Sen Triplets): a card in another player's hand is cast from no hand of the caster's ('otherHand')
  const castFrom: CastOrigin = castOriginOf(info.object, player); // edh-next-143: 'otherHand' for a card in another player's hand; // trek-11 (CR 400.11): 'outside' for a card from outside the game
  const castReduce = info.object.castReduce; // edh-next-132 (CR 601.2f, 707.12): the reduction a copy of a card was created with stays with the spell it becomes
  const stackId = moveObject(g, info.object.id, 'stack', { face: info.face, controller: player, cause: 'cast', ...(faceDown ? { faceDown: true } : {}) }); // M6-3: CR 708.4
  if (!stackId) throw new IllegalAction('The card could not be put on the stack.', ['CR 601.2a']);
  if (info.object.ownedByCaster === true) g.s.objects[stackId]!.owner = player; // edh-e-115 (CR 112.2a; Reversal of Fortune): the player who creates a copy of a card and casts it owns the copy
  if (info.topOnce !== undefined) g.s.turnActivations[info.topOnce] = (g.s.turnActivations[info.topOnce] ?? 0) + 1; // FAST5X E14: "once each turn" (CR 601.3)
  const gyKey = info.gyPermit?.key;
  if (gyKey) g.s.turnActivations[gyKey] = (g.s.turnActivations[gyKey] ?? 0) + 1; // C10: "once during each of your turns" (CR 601.3)
  if (info.singleKey) g.s.turnActivations[info.singleKey] = (g.s.turnActivations[info.singleKey] ?? 0) + 1; // std-rx27: "a card" (CR 601.3)
  const lnkKey = info.linkedPermit?.key;
  if (lnkKey) g.s.turnActivations[lnkKey] = (g.s.turnActivations[lnkKey] ?? 0) + 1; // std-rx27: "once each turn, you may cast ... from among cards exiled with ~" (CR 601.3)
  const altKey = info.grantedAlt?.key;
  if (altKey) g.s.turnActivations[altKey] = (g.s.turnActivations[altKey] ?? 0) + 1; // r3-cost: "once each turn, you may pay {0} rather than ..." (CR 118.9)
  const spell = g.obj(stackId);
  if (castReduce !== undefined) spell.castReduce = castReduce; // edh-next-132
  spell.stack = { kind: 'spell', face: info.face, targets: [], costsPaid: info.alt ? { alternative: info.alt.name } : {}, castFrom, caster: player }; // FAST4 T27: the caster (CR 601.2a)
  if (info.fused) spell.stack.fused = true; // CR 702.102a
  // C10 (CR 614.1c): "If you cast a spell this way, that artifact enters with a finality counter on it": the spell remembers it (effects/rule-replacements/permit-enters.ts)
  if (info.gyPermit?.exileOnLeave === true) spell.stack.exileOnLeave = true; // std-rx24 (CR 702.133a): jump-start, as harmonize below
  if (info.permitGraveyard) spell.stack.permitGraveyardInstead = info.permitGraveyard; // r5-repl (CR 614.1a): effects/rule-replacements/permit-graveyard.ts
  if (info.gyPermit?.entersWith) {
    spell.stack.permitEnters = { counters: JSON.parse(JSON.stringify(info.gyPermit.entersWith)) as NonNullable<typeof info.gyPermit.entersWith>, source: info.gyPermit.source };
    if (info.gyPermit.entersSubtypes) spell.stack.permitEnters.subtypes = [...info.gyPermit.entersSubtypes]; // std-freecast-2 (CR 614.1c, 205.1b)
  }
  // edh-next-68 (CR 614.1c; Edgar, Master Machinist): "If you cast a spell this way, that artifact enters tapped"
  if (info.gyPermit?.entersTapped === true) spell.stack.permitEnters = { ...(spell.stack.permitEnters ?? { counters: [], source: info.gyPermit.source }), tapped: true };
  // edh-zones-22 (CR 614.1c; Serra Paragon): "If you do, it gains ...": the permanent the spell becomes has these abilities (no counters)
  if (info.gyPermit?.entersAbilities) {
    spell.stack.permitEnters = { counters: [], source: info.gyPermit.source, abilities: JSON.parse(JSON.stringify(info.gyPermit.entersAbilities)) as NonNullable<typeof info.gyPermit.entersAbilities> };
  }
  // std-rx27 (CR 614.1c): "If you cast a spell this way, that creature enters with a finality counter on it" of the linked permission it is cast with
  if (info.topEnters) spell.stack.permitEnters = { counters: JSON.parse(JSON.stringify(info.topEnters.counters)) as CounterSpec[], source: info.topEnters.source }; // std-rx27
  if (info.topEntersAbilities) spell.stack.permitEnters = { counters: [], source: info.topEntersAbilities.source, abilities: JSON.parse(JSON.stringify(info.topEntersAbilities.abilities)) as AbilityDef[] }; // edh-k-20
  if (info.topGains) giveSpellKeywordUntilEot(g, player, stackId, info.topGains.keyword, info.topGains.source); // edh-cast-12 (CR 611.2c): "it gains haste until end of turn"
  if (info.permitTapped === true) spell.stack.permitEnters = { ...(spell.stack.permitEnters ?? { counters: [], source: 'the permission it was cast with' }), tapped: true }; // edh-j-55 (CR 614.1c; effects/rule-replacements/permit-enters.ts)
  if (info.permitKeyword) giveSpellKeywordUntilEot(g, player, stackId, info.permitKeyword, 'the permission it was cast with'); // edh-d-91 (CR 601.2a, 601.2f): "If you do, it has affinity for artifacts"
  if (info.linkedPermit?.entersWith) spell.stack.permitEnters = { counters: JSON.parse(JSON.stringify(info.linkedPermit.entersWith)) as NonNullable<typeof info.linkedPermit.entersWith>, source: info.linkedPermit.source };
  // FAST5X E2 (CR 702.185a, 400.7g): the static ability of the alternative cost that functions on the stack ("exile the permanent this spell becomes at the
  // beginning of the next end step"), kept with the spell so a granted warp still applies to it; core/resolve.ts creates the delayed triggered ability
  if (info.alt?.delay) spell.stack.altDelay = JSON.parse(JSON.stringify(info.alt.delay)) as NonNullable<typeof info.alt.delay>;
  if (info.offTimingSacrifice) spell.stack.offTimingSacrifice = true; // edh-perms-4 (CR 601.3b, 603.7): core/resolve.ts#offTimingSacrifice
  if (info.alt?.exileOnLeave) spell.stack.exileOnLeave = true; // FAST5X E6 (CR 702.180a): harmonize's "exile this card ... any time it would leave the stack"
  if (info.alt?.graveyardInstead) spell.stack.permitGraveyardInstead = { to: { zone: 'exile' }, source: info.alt.name }; // edh-next-68 (CR 614.1a): Glimpse the Cosmos, effects/rule-replacements/permit-graveyard.ts
  // edh-h-5 (CR 614.1c, 118.9; Worldheart Phoenix): "If you do, it enters with two +1/+1 counters on it": the spell cast with this alternative cost remembers the counters
  if (info.alt?.entersWith !== undefined && info.alt.entersWith.length > 0 && info.alt.entersWith.every((c) => typeof c.count === 'number' && c.count > 0)) spell.stack.permitEnters = { counters: JSON.parse(JSON.stringify(info.alt.entersWith)) as CounterSpec[], source: `its ${info.alt.name} cost` };
  info.provider?.onStack(g, spell); // M6-0 (m6 design 2.6): the status a cast option gives the spell (face down, prototyped, back face up, mutating)
  lockNextSpellKeywords(g, player, stackId); // std-rx26: "the next spell you cast this turn has convoke" applies from now on, while its costs are determined (CR 601.2a, 601.2f)
  lockAsCastGrants(g, stackId); // edh-next-133 (CR 611.3d, 400.7b, 601.2a): "... spells you cast gain evoke {4} as you cast them": the spell keeps the grant
  const paid = spell.stack.costsPaid;
  const aenv: AnnounceEnv = { s: g.s, player, sourceId: stackId, costsPaid: paid, castFrom, mustTarget: true /* edh-e-148 */ };

  // the spell is on the stack now: its new object is what restricted mana is checked against; FAST5X E29: any type of mana (CR 609.4b)
  // edh-m-23 (CR 609.4b, 601.2f, 611.2; North Star): the player chooses whether this is the spell the grant is used for; yes uses it up, no leaves it waiting for a later spell
  if (info.anyTypeChoice === true) {
    const use = g.choose({ kind: 'yesNo', player, prompt: `Spend mana as though it were mana of any type to cast ${spellName}?`, yesLabel: 'Yes', noLabel: 'No', rules: ['CR 609.4b'] }).yes;
    if (use) useAnyTypeChoice(g, player);
    else delete info.anyManaType;
  }
  const stackSpend = { kind: 'spell' as const, id: stackId, ...(info.landsOnly === true ? { landsOnly: true as const } : {}), ...(info.alt ? { viaAlt: info.alt.name } : {}), ...((info.base(0).spend as { plain?: true } | undefined)?.plain === true ? { plain: true as const } : {}), ...((info.base(0).spend as { cCost?: true } | undefined)?.cCost === true ? { cCost: true as const } : {}), ...(info.anyManaType ? { anyType: info.anyManaType === 'color' || info.anyManaType === 'colorless' || info.anyManaType === 'snow' ? info.anyManaType : (true as const) } : {}) };
  // FAST5X E23 (CR 202.3e, 106.6): planned for a value of X, the spell's mana value counts it ("spells with mana value 4 or greater")
  const basePlan = (x: CostX): CostPlan => ({ ...info.base(x), spend: typeof x === 'number' ? { ...stackSpend, x, ...((info.base(x).spend as { onlyX?: OnlyXColors } | undefined)?.onlyX !== undefined ? { onlyX: (info.base(x).spend as { onlyX: OnlyXColors }).onlyX } : {}) /* edh-next-85 */ } : stackSpend });

  // CR 601.2f: cost modifiers (hook), then the emerge reduction of the sacrificed creature's mana value (CR 702.119a) on the TOTAL cost. `pick` is set below.
  let pick: ObjectId | undefined;
  // FAST5X E6 (CR 702.180a-b): the creature chosen to be tapped for a harmonize cost; its power reduces the total cost (read as the total is determined, 601.2f)
  let tapped: ObjectId | undefined;
  const finish0 = (plan: CostPlan): CostPlan => {
    const modified0 = applyCostModifiers(g, player, spell, plan);
    const modified = info.permitReduce !== undefined ? { ...modified0, mana: reduceGeneric(modified0.mana, info.permitReduce).mana } : modified0; // edh-d-100 (CR 601.2f, 118.7)
    const emerged = pick === undefined ? modified : (sacrificeReductionOf(info.alt) ?? { reduce: emergeReduction }).reduce(g.s, modified, pick) ?? modified;
    const reduced = tapped === undefined ? emerged : tapReduction(g.s, emerged, tapped);
    if (!reduced) throw new IllegalAction(`The power of ${g.nameOf(tapped!)} can't be read, so the total cost of ${spellName} is unknown.`, ['CR 702.180a', 'CR 601.2f']);
    return floorTotal(reduced);
  };
  // CR 601.2f (Trinisphere ruling): a "costs at least N mana" floor applies after every increase and reduction, the ones taken off above included
  const floorTotal = (plan: CostPlan): CostPlan => {
    const fl = floorOf(g.s, player, stackId);
    if (fl === null) return plan;
    const r = fl(plan);
    if (r === null) throwDenial(floorDenial);
    return r!;
  };
  // edh-e-89 (CR 601.2f, 106.6, 107.4c; review): "pay a cost that contains {C}" reads the TOTAL cost, kicker and other additional costs included (Sowing Mycospawn)
  const finish = (plan: CostPlan): CostPlan => {
    const total = finish0(plan);
    if (total.spend?.kind !== 'spell') return total;
    const { cCost: _c, ...spend } = total.spend;
    return { ...total, spend: hasColorlessSymbol(total.mana) ? { ...spend, cCost: true as const } : spend };
  };
  // Could the player pay this plan (every payment option considered, CR 601.2f-h) once the modifiers and the emerge reduction are applied?
  // edh-k-1013 (CR 601.2i, 601.2f, 702.132a; Yume, Chronicler of Valor): "the first spell you cast during each of your turns has assist" must hold while the cost is determined and paid, before the
  // spell is cast (601.2i), so the place the spell will take among the spells its caster cast this turn is known now; the real record below replaces it
  {
    const ts = g.player(player).turnStats;
    const from = castFrom ?? 'hand';
    const counts = ts.castFromCount ?? {};
    spell.stack.castOrdinal = {
      turn: ts.spellsCast + 1, all: g.s.players.reduce((n, p) => n + p.turnStats.spellsCast, 0) + 1, fromZone: (counts[from] ?? 0) + 1,
      notHand: from === 'hand' ? 0 : Object.entries(counts).filter(([z]) => z !== 'hand').reduce((n, [, c]) => n + (c ?? 0), 0) + 1,
    };
  }
  const payable = (plan: CostPlan): boolean => payableWithOptions(g.s, player, stackId, finish(plan)) === null;
  // edh-e-29: the X offered counts only the caster's own mana (a computer caster picks the largest X and cannot rely on a helper); assist still makes a fixed cost castable
  const payableOwn = (plan: CostPlan): boolean => payableWithOptions(g.s, player, stackId, finish(plan), false) === null;
  // CR 601.2b-f: X is announced before the targets, so a cost modifier that counts the targets ("costs {1} less for each target") is read for each number of targets
  // the spell could have; a plan payable with one of them is payable
  const countsTargets = costModsFor(g.s, stackId, player).some((h) => JSON.stringify(h.def.change).includes('"spellTargetCount"'));
  // the numbers of targets the spell's specs allow with this X (each at most the objects and players that exist; a divided amount of X gives at most X targets)
  const targetCounts = (n: number): number[] => {
    const specs = programs.flatMap((p) => p.targets);
    if (specs.length === 0) return [];
    const most = g.s.players.length + g.s.zones.battlefield.length + g.s.players.reduce((k, p) => k + (g.s.zones.graveyard[p.id]?.length ?? 0), 0);
    let lo = 0;
    let hi = 0;
    for (const sp of specs) {
      const mx = Math.min(evalCount(sp.max, { x: n }), most, sp.divide !== undefined ? n : Infinity);
      lo += Math.min(evalCount(sp.min, { x: n }), mx);
      hi += mx;
    }
    const out: number[] = [];
    for (let k = Math.max(1, lo); k <= Math.min(hi, 10); k++) out.push(k);
    return out;
  };
  // CR 601.2b-f: and a reduction that reads what the spell targets ("spells you cast that target a creature cost {2} less", "spells that target ~ cost {2} less",
  // "spells you cast that target enchanted player cost {1} less") is read with a single legal target for one of the target specs: one target for each
  // different set of such reductions it brings in, so the search stays small on a large board
  const reducesByTargets = (ruleContext(g.s)?.sources ?? []).some((src) => src.effect.s === 'costMod' && src.effect.change.kind === 'reduce' && src.effect.applies.spells?.targets !== undefined);
  const layoutsByX = new Map<number, StackTargetChoice[][][]>();
  const targetLayouts = (n: number): StackTargetChoice[][][] => {
    const key = programs.some(programFiltersMentionX) ? n : -1;
    const known = layoutsByX.get(key);
    if (known) return known;
    const specs = programs.flatMap((p) => p.targets);
    const was = spell.stack!.targets;
    const bySources = new Map<string, StackTargetChoice[][]>();
    try {
      for (let si = 0; si < specs.length; si++) {
        let opts: { objects: readonly ObjectId[]; players: readonly PlayerId[] };
        try { opts = candidatesFor(g.s, specs[si]!, player, stackId, stackId, new Map(), n); } catch (e) { if (e instanceof IllegalAction) continue; throw e; }
        const choices: StackTargetChoice[] = [...opts.objects.map((id) => ({ kind: 'object' as const, id })), ...opts.players.map((id) => ({ kind: 'player' as const, id }))];
        for (const c of choices.slice(0, 300)) {
          const layout = specs.map((_, i) => (i === si ? [c] : []));
          spell.stack!.targets = layout;
          let sources: string;
          try {
            sources = costModsFor(g.s, stackId, player).filter((h) => h.def.change.kind === 'reduce' && h.def.applies.spells?.targets !== undefined).map((h) => h.source ?? '').sort().join(',');
          } catch (e) { if (e instanceof IllegalAction) continue; throw e; }
          if (sources !== '' && !bySources.has(sources)) bySources.set(sources, layout);
        }
      }
    } finally { spell.stack!.targets = was; }
    const out = [...bySources.values()];
    layoutsByX.set(key, out);
    return out;
  };
  const payableOwnWithATarget = (plan: CostPlan, n: number): boolean => {
    const layouts = targetLayouts(n);
    const was = spell.stack!.targets;
    try {
      for (const layout of layouts) {
        spell.stack!.targets = layout;
        try { if (payableOwn(plan)) return true; } catch (e) { if (!(e instanceof IllegalAction)) throw e; }
      }
      return false;
    } finally { spell.stack!.targets = was; }
  };
  // the values of X payable only with some targets: the targets offered for them are then only the ones that keep the total cost payable (CR 601.2c, 601.2h)
  const xByTargets = new Set<number>();
  const payableOwnSomeTargets = (plan: CostPlan, n: number): boolean => {
    if (payableOwn(plan)) return true;
    if (reducesByTargets && payableOwnWithATarget(plan, n)) { xByTargets.add(n); return true; }
    if (!countsTargets) return false;
    try {
      const ok = targetCounts(n).some((k) => { spell.stack!.plannedTargetCount = k; try { return payableOwn(plan); } catch (e) { if (e instanceof IllegalAction) return false; throw e; } });
      if (ok) xByTargets.add(n);
      return ok;
    } finally { delete spell.stack!.plannedTargetCount; }
  };

  // CR 601.2b, 118.8: the costs paid besides the base cost: mandatory additional costs, chosen optional ones (kicker, buyback, entwine; multikicker any number of
  // times) and the costs of the chosen modes. They are kept as definitions so that each is built again with the announced X (CR 107.3a).
  const costs: CostDef[] = [];
  announceMandatoryCosts(info.additional, paid, costs); // moved unchanged to actions/cast-costs.ts (M6-0, m6 design 4.1)
  announceMandatoryTypeChoices(g, player, spellName, stackId, info.additional, paid); // edh-f-39 (CR 601.2b, 607.2d): a mandatory cost that is the choice of a creature type
  if (taxCost) costs.push(taxCost); // M11-1: CR 903.8, 118.8
  if (info.topAddCost) costs.push(info.topAddCost); // edh-d-44 (CR 601.2f, 118.8): the top-card permission's additional cost
  if (during?.addCost) costs.push(during.addCost); // edh-j-386: the additional cost of a cast made while an effect resolves (CR 601.2f, 118.8)
  if (info.gyPermit?.addCost) costs.push(info.gyPermit.addCost); // C10: the graveyard permission's additional cost (CR 601.2f, 118.8)
  if (info.linkedPermit?.addCost) costs.push(info.linkedPermit.addCost); // std-exile-play-2-1: the linked permission's (CR 601.2f, 118.8)
  if (info.permitIncrease) costs.push(info.permitIncrease); // std-exile-play-1-3: the permission's cost increase (CR 601.2f)
  if (info.flashAddCost) costs.push(info.flashAddCost); // std-rx10: the flash permission's additional cost (CR 601.3b, 118.8)

  announceFlexUnderFloor(g, player, name, spellName, stackId, info, (plan) => addPlans({ ...plan, spend: basePlan('unannounced').spend! }, planFromCostDefs(costs, 'unannounced')), (plan) => { try { return payable(plan); } catch (e) { if (e instanceof IllegalAction) return false; throw e; } }, (plan) => { try { return finish(plan); } catch (e) { if (e instanceof IllegalAction) return null; throw e; } });
  // CR 601.2b: the way it is cast. An emerge cost names the permanent to sacrifice now (CR 702.119c); only ones that leave the total payable are offered.
  const sacrificeHow = sacrificeReductionOf(info.alt);
  if (sacrificeHow !== null) {
    // CR 601.2f, 702.119a: judged on the total cost after increases and reductions, as castCheck judges it (WP16 review fix)
    const fl = floorOf(g.s, player, stackId);
    const candidates = emergePayableCandidates(g.s, player, stackId, applyCostModifiers(g, player, spell, addPlans(basePlan('unannounced'), planFromCostDefs(costs, 'unannounced'))), fl === null ? sacrificeHow.reduce : (st, p, c) => { const r = sacrificeHow.reduce(st, p, c); return r && fl(r); });
    if (candidates.length === 0) throw new IllegalAction(`You have no permanent to sacrifice that leaves the ${sacrificeHow.method} cost of ${spellName} payable.`, [sacrificeHow.rule, 'CR 601.2h']);
    // edh-combat-7 (CR 702.48b): offering names the permanent as the choices for the spell are made (601.2b) and sacrifices it as the total cost is paid (601.2h), as emerge does (702.119c)
    pick = g.choose({
      kind: 'chooseObjects', player, prompt: `Choose the permanent to sacrifice for the ${sacrificeHow.method} cost of ${spellName}.`, options: candidates, min: 1, max: 1, cancellable: true, rules: [sacrificeHow.rule, sacrificeHow.method === 'emerge' ? 'CR 702.119c' : 'CR 702.48b', 'CR 601.2b'],
    }).ids[0]!;
  }
  // FAST5X E6 (CR 702.180b, 601.2b): a harmonize cost: choose up to one untapped creature you control to tap as the total cost is paid. Only creatures whose tap
  // leaves the total payable are offered; none is required when the cost can be paid without one.
  if (info.alt?.tapReduces === 'power') {
    const total = applyCostModifiers(g, player, spell, addPlans(basePlan('unannounced'), planFromCostDefs(costs, 'unannounced')));
    const fl = floorOf(g.s, player, stackId) ?? undefined;
    const candidates = tapReduceCandidates(g.s, player, stackId, total, fl);
    const plainOk = payableWithOptions(g.s, player, stackId, total) === null;
    const method = info.alt.name.replace(/:\d+$/, '');
    if (candidates.length === 0 && !plainOk) throw new IllegalAction(`You can't pay the ${method} cost of ${spellName}.`, ['CR 702.180a', 'CR 601.2h']);
    if (candidates.length > 0) {
      tapped = g.choose({
        kind: 'chooseObjects', player, prompt: `You may choose an untapped creature you control to tap for the ${method} cost of ${spellName}: the cost is reduced by generic mana equal to its power.`,
        options: candidates, min: plainOk ? 0 : 1, max: 1, cancellable: true, rules: ['CR 702.180a', 'CR 702.180b', 'CR 601.2b'],
      }).ids[0];
      if (tapped !== undefined) g.log(`${name} chooses to tap ${g.nameOf(tapped)} for the ${method} cost of ${spellName}.`, { rules: ['CR 702.180b'], level: 'info' });
    }
  }

  announceOptionalCosts({ g, player, name, spellName, stackId, additional: info.additional, programs: info.programs, paid, aenv, costs, basePlan, payable }); // actions/cast-costs.ts (M6-0)
  // edh-j-510 (CR 601.3b, 702.194b; Quantum Reduction): cast now only through "as though it had flash if it's cast using teamwork": that optional cost must have been announced
  if (info.flashIfCostPaid !== undefined && !info.flashIfCostPaid.some((n) => (paid.additional ?? []).includes(n))) {
    throw new IllegalAction(`${spellName} can be cast now only if it is cast using ${info.flashIfCostPaid.join(' or ')}; that cost was not paid.`, ['CR 601.3b', 'CR 702.194b']);
  }
  announceExtraManaCounters({ g, player, name, spellName, stackId, additional: info.additional, programs: info.programs, paid, aenv, costs, basePlan, payable }); // edh-j-410 (CR 601.2b, 614.1c): "you may pay any amount of mana"
  // edh-next-69 (CR 702.47a-b, 601.2b): a card with splice in the hand may be revealed and its splice cost paid; its spell abilities are added to this spell (after
  // the modes below are chosen, the spell's own programs come first). Only a spell of the kind the splice names is offered one (actions/cast-splice.ts).
  const spliced = announceSplice({ g, player, name, spellName, stackId, programs: info.programs, paid, aenv, costs, basePlan, payable });
  if (spliced.texts.length > 0) spell.stack.splice = spliced.texts;

  // edh-next-139 (CR 601.2b, 601.4; Doomsday Confluence): "Choose X.": the modes are chosen with the largest X the caster can pay for in mind, and X is then their number (below)
  // edh-j-504 (CR 601.2c, 612.1, 613.1c; Swirl the Mists): the spell is on the stack while its modes and targets are chosen, so a text-changing effect already applies to the words
  // they come from; only a plain spell (no cast option, no cleave) whose text changed in place (the same number of spell abilities) is read again
  if (info.provider === undefined && info.alt === undefined && !info.fused) {
    const live = spellPrograms(getChars(g.s, stackId));
    if (live.length === info.programs.length && JSON.stringify(live) !== JSON.stringify(info.programs)) info.programs = live;
  }
  const modesAreX = info.programs.some((p) => p.modes?.countIsX === true);
  if (modesAreX) {
    // review fix (CR 107.3b): a cast that does not pay the mana cost with {X} (free, an alternative cost without X) has X = 0, so no mode
    const xs = info.baseHasX ? payableXs((n) => payableOwn(addPlans(basePlan(n), planFromCostDefs(costs, n))), false) : [0];
    aenv.xMax = xs.length ? xs[xs.length - 1]! : 0;
  }
  // CR 601.2b, 700.2: modes. The additional costs announced above may change how many (kicked, entwine, CR 601.4); the cost of the whole chosen SET is checked (CR 700.2h).
  // CR 601.2f, 601.2h, 608.2g: a spell cast while an effect resolves can't be taken back, so it is offered only as many modes as its escalate cost can be paid for
  if (during !== undefined) aenv.capModesToPayable = true;
  const modes = chooseModes(g, player, info.programs, stackId, stackId, spellName, aenv, (modeCs) => payable(addPlans(basePlan('unannounced'), planFromCostDefs([...costs, ...modeCs], 'unannounced'))));
  if (modes) spell.stack.modes = modes;
  aenv.modeTexts = modeTargetTexts(info.programs, modes);
  const programs = [...effectivePrograms(info.programs, modes), ...spliced.texts.flatMap((t) => t.programs)]; // edh-next-69 (CR 702.47b): the spliced text follows the spell's own
  let allCosts = [...costs, ...modeCosts(info.programs, modes)];
  const planAt = (x: number): CostPlan => addPlans(basePlan(x), planFromCostDefs(allCosts, x));

  // CR 601.2b, 107.3a: X, announced when any cost that will be paid has one. The largest X is what the player can pay for with every payment option considered;
  // with an X in a cost part's filter ("sacrifice a creature with mana value X") only some values can be paid, and every value up to the cap is tried.
  let x = 0;
  const announcedX = info.baseHasX || allCosts.some(costHasX);
  // edh-d-98 (CR 107.3, 601.2b; Mind Grind): the spell's own "X can't be 0" is a floor for the X announced (castCheckIn refuses a cast with no X announced)
  const spellXMin = info.baseHasX ? (info.chars.abilities.find((a) => a.def.kind === 'spell')?.def as { xMin?: number } | undefined)?.xMin ?? 0 : 0;
  if (announcedX) {
    // FAST5X E23 (CR 106.6, 202.3e): restricted mana may pay only from some X on ("spells with mana value 4 or greater"): then every value is tried
    // r3-cost (CR 107.3, 601.2b): and no larger than an additional cost's "X can't be greater than ..." allows
    const cap = xCap(g.s, player, stackId, info.additional);
    if (cap === undefined) throw new IllegalAction(`The largest X ${spellName} allows can't be read.`, ['CR 107.3', 'CR 601.2b']);
    // edh-perms-24 (CR 107.3, 601.2b; Thieving Skydiver): "X can't be 0" on an optional cost that was paid is a floor for X
    // edh-d-98 (CR 107.3, 601.2b; Mind Grind): and "X can't be 0." of the spell itself is a floor for the X of its mana cost
    const floor = Math.max(0, spellXMin, info.alt?.xMin ?? 0, ...info.additional.filter((o) => o.xMin !== undefined && (paid.additional ?? []).includes(o.name ?? 'additional')).map((o) => o.xMin!));
    // every probe reads the same board, so it is held still for the whole search: the characteristics, the rule sources and the player's mana sources are read
    // once (a probe's number of targets, `plannedTargetCount`, is put back before the next one and changes none of them)
    const xs = holdStill(g.s, () => payableXs((n) => payableOwnSomeTargets(planAt(n), n), costFilterHasX(info.alt?.cost) || allCosts.some(costFilterHasX) || hasRestrictedMana(g.s, player))).filter((n) => n <= cap && n >= floor);
    if (xs.length === 0) throw new IllegalAction(`You can't pay for ${spellName} with any value of X.`, ['CR 601.2h', 'CR 107.3a']);
    // edh-cast-4 (CR 601.2b, 202.3e; Void Winnower): only the values of X that leave the spell castable are offered (a "can't cast" effect that reads its mana value)
    // (and, for the permission that limits the mana value, a value of X that keeps the spell within it: CR 202.3e, "mana value 3 or less" is judged with the X chosen, Serra Paragon)
    const permitOf = info.gyPermit?.of;
    const fctx = permitOf === undefined ? undefined : filterCtxOutside(g.s, { controller: player, sourceId: stackId });
    let okXs = xs.filter((n) => info.flashXLimit === undefined || n <= info.flashXLimit).filter((n) => !modesAreX || n === (modes ?? []).length).filter((n) => { spell.stack!.x = n; return hookpoints.canCast(gameOf(g.s), stackId, player, info.face, { xAnnounced: true }) === null && (permitOf === undefined || matchesFilter(g.s, g.s.objects[stackId]!, permitOf, fctx!)); });
    delete spell.stack.x;
    // CR 601.2b-c, 115.1: X is announced before the targets, and a value of X for which the spell's required targets can't all be chosen ("X target creatures",
    // "target creature with mana value X") leaves it uncastable, so it is not offered; when no value has targets the announcement of targets refuses the cast
    const feasible = new Map<string, boolean>();
    const withTargets = okXs.length > 1 ? holdStill(g.s, () => okXs.filter((n) => targetsFeasibleAt(g, player, stackId, programs, aenv, n, feasible))) : okXs;
    const noTargets = withTargets.length > 0 ? okXs.filter((n) => !withTargets.includes(n)) : [];
    if (withTargets.length > 0) okXs = withTargets;
    if (okXs.length === 0) assertAllowed(hookpoints.canCast(gameOf(g.s), stackId, player, info.face, { xAnnounced: true }) ?? deny(`No value of X leaves ${spellName} castable.`, 'CR 601.2b', 'CR 202.3e'));
    // edh-j-317 (CR 107.3, 601.2b; Spoils of War, ruling 2008-08-01): "X is the number of ... as you cast this spell": X is exactly that count, not a choice
    const spellXIs = (info.chars.abilities.find((a) => a.def.kind === 'spell')?.def as { xIs?: Quantity } | undefined)?.xIs;
    if (spellXIs !== undefined) {
      // edh-j-391 (ruling 2008-08-01): "in an opponent's graveyard" is ONE opponent's: X is the count of any one of them that can be paid for
      const ofOpponents = opponentXs(g, stackId, player, spellXIs);
      if (ofOpponents !== null) {
        const payable = ofOpponents.filter((n) => okXs.includes(n));
        if (payable.length === 0) throw new IllegalAction(`${spellName} can be cast only with X equal to the number in one opponent's graveyard${ofOpponents.length === 0 ? ' (no opponent is in the game)' : ` (${ofOpponents.join(', ')}), none of which you can pay for`}.`, ['CR 107.3', 'CR 601.2b', 'CR 601.2h']);
        x = payable.length === 1 ? payable[0]! : chooseX(g, player, payable[payable.length - 1]!, spellName, payable, undefined, info.alt ? 1 : countX(info.chars.manaCost));
      } else {
      const defined = definedSpellX(g, stackId, player, spellXIs);
      if (defined === undefined || !okXs.includes(defined)) throw new IllegalAction(`${spellName} can be cast only with X equal to the number its text defines${defined === undefined ? ' (it can\'t be read)' : ` (${defined}), which you can't pay for`}.`, ['CR 107.3', 'CR 601.2b', 'CR 601.2h']);
      x = defined;
      }
    } else {
      // CR 601.2f: the total cost with each value of X (increases and reductions applied), shown with the question; a cost that can't be read leaves it out
      const costOf = (n: number): string | undefined => {
        try { spell.stack!.x = n; return costText(finish(planAt(n))); } catch { return undefined; } finally { delete spell.stack!.x; }
      };
      x = chooseX(g, player, okXs[okXs.length - 1]!, spellName, okXs, noTargets, info.alt ? 1 : countX(info.chars.manaCost), costOf);
    }
    spell.stack.x = x;
  }
  // edh-cast-4 (CR 601.2b, 202.3e, 107.3b; Void Winnower ruling): a spell with {X} has the value chosen for X (0 when none is announced), so a "can't cast" effect that reads its
  // mana value is judged again now that it is known
  if (announcedX || countX(info.chars.manaCost) > 0) assertAllowed(hookpoints.canCast(gameOf(g.s), stackId, player, info.face, { xAnnounced: true }));

  // CR 601.2c-d: targets (none for target-less spells) and the division.
  aenv.x = x;
  // edh-j-314 (CR 601.2c, 601.2f; Mavinda, Students' Advocate): the permission's increase is part of the total cost unless one of the targets chosen matches its filter;
  // std-costs-1: CR 601.2f, the total cost reads the chosen targets
  const costsWith = (targets: readonly (readonly TargetChoice[])[]): CostDef[] => {
    let cs = allCosts;
    if (info.permitIncreaseUnlessTargets !== undefined) {
      const ictx = filterCtxOutside(g.s, { controller: player, sourceId: stackId });
      const spared = targets.flat().some((t) => t.kind === 'object' && g.s.objects[t.id] !== undefined && (info.permitIncreaseUnlessTargets!.unless.zone !== undefined || g.s.objects[t.id]!.zone === 'battlefield') /* CR 109.2: a bare "creature" is a permanent */ && matchesFilter(g.s, g.s.objects[t.id]!, info.permitIncreaseUnlessTargets!.unless, ictx));
      if (!spared) cs = [...cs, info.permitIncreaseUnlessTargets.cost];
    }
    return withTargetTotals(cs, spellTargetTotal(g.s, targets));
  };
  // CR 601.2f, 601.2h, 608.2g: a spell cast while an effect resolves can't be taken back, so it is offered only targets with which its total cost can be paid;
  // so is a spell whose X is payable only with some targets
  if (during !== undefined || xByTargets.has(x)) {
    aenv.targetsPayable = (targets) => {
      const was = spell.stack!.targets;
      spell.stack!.targets = targets.map((t) => [...t]);
      try {
        return payable(addPlans(basePlan(x), planFromCostDefs(costsWith(targets), x)));
      } finally {
        spell.stack!.targets = was;
      }
    };
    aenv.targetsCost = (targets) => {
      const was = spell.stack!.targets;
      spell.stack!.targets = targets.map((t) => [...t]);
      try {
        const plan = finish(addPlans(basePlan(x), planFromCostDefs(costsWith(targets), x)));
        return plan.mana.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : m.kind === 'monoHybrid' ? m.generic : 1), 0) + plan.other.length;
      } finally {
        spell.stack!.targets = was;
      }
    };
  }
  // CR 601.2c, 601.2f, 601.2h: a total cost that grows with the targets (their total mana value): every legal target is offered, and an answer that leaves the cost
  // unpayable is refused with the reason (actions/announce-targets.ts)
  else if (info.permitIncreaseUnlessTargets === undefined && JSON.stringify(allCosts).includes('"spellTargetTotal"')) {
    aenv.targetsCostDenial = (targets) => {
      const was = spell.stack!.targets;
      spell.stack!.targets = targets.map((t) => [...t]);
      try {
        return payableWithOptions(g.s, player, stackId, finish(addPlans(basePlan(x), planFromCostDefs(costsWith(targets), x))))?.message ?? null;
      } catch {
        return null; // a total that can't be worked out is refused by the cost step after the targets, as before
      } finally {
        spell.stack!.targets = was;
      }
    };
  }
  if (info.flashIfTargets !== undefined) aenv.targetsMustInclude = info.flashIfTargets;
  let announced: ReturnType<typeof announceTargets>;
  try {
    announced = announceTargets(g, player, programs, stackId, stackId, spellName, aenv);
  } catch (e) {
    // CR 601.2c, 601.2f-h, 608.2g: no choice of targets leaves the total cost payable: the casting is illegal and is reversed (the resolution caster below)
    if (during !== undefined && e instanceof NoPayableTargets) throw new UnpayableResolutionCast(spellName);
    throw e;
  }
  delete aenv.targetsPayable;
  delete aenv.targetsCost;
  delete aenv.targetsCostDenial;
  delete aenv.targetsMustInclude;
  // edht4 (CR 601.3b, 601.2c; Timely Ward): cast off timing only through "as though it had flash if it targets <filter>": the targets chosen must include such an object, or the spell can't be cast
  if (info.flashIfTargets !== undefined) {
    const fctx = filterCtxOutside(g.s, { controller: player, sourceId: stackId });
    const hit = announced.targets.flat().some((t) => t.kind === 'object' && g.s.objects[t.id] !== undefined && info.flashIfTargets!.some((f) => matchesFilter(g.s, g.s.objects[t.id]!, f, fctx)));
    if (!hit) throw new IllegalAction(`${spellName} can be cast now only if one of its targets is the kind of object its flash permission names; none is.`, ['CR 601.3b', 'CR 601.2c']);
  }
  spell.stack.targets = announced.targets;
  if (Object.keys(announced.division).length > 0) spell.stack.division = announced.division;
  allCosts = costsWith(spell.stack.targets);

  // CR 601.2f-h, 608.2g: a spell cast while an effect resolves can't be taken back by its caster; when its total cost can't be paid at all (every payment option,
  // assist too, considered before any is used), the casting is illegal and is reversed (the resolution caster below puts the game back as it was before the cast began)
  if (during !== undefined && !payable(planAt(x))) throw new UnpayableResolutionCast(spellName);

  // CR 601.2e: the game checks that the proposed spell can be cast; CR 601.2f: total cost, then the payment options (convoke, delve, improvise).
  const helperSpent: Paid['manaSpent'] = [];
  const helpers: PlayerId[] = []; // edh-k-1013 (CR 702.132a): the players who paid some of the generic mana with assist
  const total = applyAssist(g, player, stackId, applyPaymentOptions(g, player, stackId, resolveAnyCounts(g, player, null, finish(planAt(x)), spellName), spellName), spellName,
    (gg, helper, share) => { if (!helpers.includes(helper)) helpers.push(helper); helperSpent.push(...payPlan(gg, helper, null, share, spellName, {}).manaSpent); }); // edh-e-29: assist (CR 702.132)

  // CR 601.2f: the effects that changed the total cost are named in the payment decision and the log
  const costHits = costModsFor(g.s, stackId, player);
  const costChanges = costChangesOf(namedCostHits(planAt(x).mana, costHits));
  const ownChange = (c: (typeof costChanges)[number]): boolean => costHits.some((h) => h.source === stackId && h.name === c.source);
  if (costChanges.length > 0) g.log(`The total cost of ${spellName} is changed by ${costChanges.map((c) => `${ownChange(c) ? 'its own ability' : c.source} ("${c.text}")`).join(', ')}.`, { rules: ['CR 601.2f'], level: 'info' });
  // CR 601.2g-h: payment.
  const paidNow = payPlan(g, player, null, total, spellName, { announcedX, ...(costChanges.length > 0 ? { costChanges } : {}) });
  if (total.convoked?.length) paid.convoked = [...total.convoked]; // edh-mana-keywords-8: "each creature that convoked this spell" (CR 702.51a)
  paidNow.manaSpent = [...helperSpent, ...paidNow.manaSpent]; // the mana another player paid with assist is mana spent to cast the spell too (CR 601.2h)
  paid.manaSpent = paidNow.manaSpent;
  if (helpers.length > 0) paid.assisted = helpers; // edh-k-1013 (CR 702.132a, 601.2h)
  // edh-cast-8 (CR 106.3, 205.2a, 601.2h; Inga and Esika): the card types of the source of each mana spent, as it was as the mana was paid (its last known information when it left the
  // battlefield to pay, a sacrificed creature)
  for (const u of paidNow.manaSpent) {
    if (u.sourceId === undefined) continue;
    // only a permanent on the battlefield is a "creature" (CR 109.2): mana of a card exiled or discarded to pay (Elvish Spirit Guide) is from no creature
    const lki = g.s.lki[u.sourceId];
    const src = g.s.objects[u.sourceId];
    const types = lki !== undefined ? (lki.leftZone === 'battlefield' ? lki.chars?.types : undefined) : src !== undefined && src.zone === 'battlefield' ? charsOfObject(g.s, src).types : undefined;
    if (types !== undefined && types.length > 0) u.sourceTypes = [...types];
  }
  // Mana that makes the spell uncounterable (Cavern of Souls, CR 106.6) leaves a flag on the spell for hookpoints.canBeCountered.
  if (paidNow.manaSpent.some((u) => u.restriction?.spellRider === 'cantBeCountered')) (spell.stack.flags ??= []).push(FLAG_CANT_BE_COUNTERED);
  applySpentRiders(g, player, stackId, paidNow.manaSpent); // std-mana-1: "if that mana is spent on <spells>, it gains <keyword> until end of turn" (CR 106.6)
  if (paidNow.lifePaid) paid.lifePaid = paidNow.lifePaid;
  if (paidNow.rolled !== undefined) paid.rolled = paidNow.rolled; // edh-d-49 (CR 706.2, 601.2h): the die a `rollDie` cost part rolled, read as the result by the spell's effect
  if (paidNow.phyrexianLife) paid.phyrexianLife = paidNow.phyrexianLife; // edh-top-2: compleated (CR 702.150a)
  if (paidNow.costObjects.length) paid.costObjects = paidNow.costObjects;
  if (paidNow.sacrificed?.length) paid.sacrificed = paidNow.sacrificed; // FAST3 T18: "the sacrificed creature" (CR 608.2h)
  if (paidNow.tapped?.length) paid.tapped = paidNow.tapped; // edh-next-104 (CR 601.2b, 608.2h): "the creatures tapped this way" of a spell's additional tap cost (ObjRef costTapped; Burn at the Stake)
  if (paidNow.returned?.length) paid.returned = paidNow.returned; // FAST5X E7: "the returned creature" (CR 608.2h, 702.188a, 702.190b)
  if (paidNow.discarded?.length) paid.discarded = paidNow.discarded; // CLOUD C8: "the discarded card" of an additional cost (CR 601.2b, 400.7j)
  if (paidNow.exiled) paid.exiled = paidNow.exiled; // CLOUD C8: "the exiled card" of an additional cost (CR 601.2b, 400.7j)
  if (paidNow.beheld?.length) paid.beheld = paidNow.beheld; // FAST5X E11: "if a Dragon was beheld" (CR 701.4b)
  if (paidNow.chosenObjects?.length) paid.chosenObjects = paidNow.chosenObjects; // std-costs-2: "the chosen creature or card" (ObjRef costChosenObject)
  if (paidNow.revealed?.length) paid.revealed = paidNow.revealed; // p2-refs-1: "the revealed card" (ObjRef costRevealed)
  if (paidNow.costLinks) paid.costLinks = paidNow.costLinks; // FAST5X E11: "behold a Goblin and exile it" ... "the exiled card" (CR 607.2q)
  // std-rq (CR 702.194a, 601.2h): each creature tapped for the spell's teamwork cost "becomes tapped to pay a teamwork cost" as the cost is paid (the one cast-time
  // cost that taps creatures by total power)
  if ((paid.additional ?? []).includes('teamwork')) for (const id of paidNow.tappedPower ?? []) g.emit({ type: 'crewTapped', objectId: stackId, by: id, as: 'teamwork', player });
  // FAST5X E7 (CR 702.190b, 601.2h): the permanent this spell becomes will attack what the creature returned for the cost was attacking as it left (its last
  // known information: leaving the battlefield removed it from combat, CR 506.4)
  if (info.alt?.entersAttacking === 'returned') {
    const was = paidNow.returned?.[0] !== undefined ? g.s.lki[paidNow.returned[0]]?.combat : undefined;
    spell.stack.entersAttacking = { defender: was?.defender ?? null, defendingPlayer: was?.defendingPlayer ?? null };
  }

  // CR 601.2i: the spell has been cast.
  // Storm (CR 702.40a) counts the spells cast this turn by ALL players before this one, not only the caster's.
  const spellsBefore = g.s.players.reduce((n, p) => n + p.turnStats.spellsCast, 0);
  g.player(player).turnStats.spellsCast++;
  // pc-exile-play-2 (CR 601.2i): the spell's place among the spells its caster cast this turn, and among those cast from the same zone ("the first spell you cast from exile each turn")
  {
    const ts = g.player(player).turnStats;
    const counts = (ts.castFromCount ??= {});
    counts[castFrom ?? 'hand'] = (counts[castFrom ?? 'hand'] ?? 0) + 1;
    spell.stack.castOrdinal = { turn: ts.spellsCast, all: spellsBefore + 1, fromZone: counts[castFrom ?? 'hand']!, notHand: (castFrom ?? 'hand') === 'hand' ? 0 : Object.entries(counts).filter(([z]) => z !== 'hand').reduce((n, [, c]) => n + (c ?? 0), 0) };
    // edh-mana-keywords-12 (CR 106.3, 601.2i; Rain of Riches): and among the spells that had mana from a source of each subtype spent on them (each subtype once per spell)
    const fromSubtypes = [...new Set(paid.manaSpent.flatMap((u) => u.sourceSubtypes ?? []))];
    if (fromSubtypes.length > 0) {
      const byKind = (ts.castManaFromCount ??= {});
      const manaFromOrdinal: Record<string, number> = {};
      for (const st of fromSubtypes) manaFromOrdinal[st] = byKind[st] = (byKind[st] ?? 0) + 1;
      spell.stack.castOrdinal.manaFrom = manaFromOrdinal;
    }
  }
  // M11-1, CR 903.8, 702.124d: one more cast of THIS commander from the command zone, counted as it becomes cast whatever happens to the spell later
  const commander = fromCommandZone ? commanderOfCard(g.s, spell.cardId) : undefined;
  if (commander) commander.rec.casts++;
  lockNextSpellKeywords(g, player, stackId); // edh-mana-keywords-12 (CR 601.2g, 601.2i): a keyword rider made while the spell was being paid for (Solar Array tapped for mana) is the next spell's too, before the cast triggers
  takeNextSpellRiders(g, player, stackId); // Standard round 10: "the next spell you cast this turn can't be countered" applies as the spell becomes cast (CR 601.2i, 101.2)
  recordCastChecks(g, stackId, player, programs, info.chars.abilities.filter((a) => a.def.kind === 'triggered' || a.def.kind === 'static').map((a) => a.def)); // FAST5X E17: "if you controlled a Mount as you cast this spell" is decided now (CR 601.2i)
  // FAST5X E19 (CR 106.3, 601.2h): the subtypes of the source of each mana spent, when any had some ("if mana from a Treasure was spent to cast it")
  // edh-cast-8 (CR 106.3, 205.2a): ... and the card types of the source ("mana from creatures"), listed with the subtypes: a card type is never a subtype's name
  const manaFrom = paid.manaSpent.some((u) => u.sourceSubtypes !== undefined || u.sourceTypes !== undefined) ? paid.manaSpent.map((u) => [...(u.sourceSubtypes ?? []), ...(u.sourceTypes ?? [])]) : undefined;
  // std-lci (CR 106.3): the sources of the mana spent ("whenever you cast a permanent spell using mana produced by ~", triggers/match.ts)
  const manaSources = [...new Set(paid.manaSpent.flatMap((u) => (u.sourceId !== undefined ? [u.sourceId] : [])))];
  g.emit({ type: 'spellCast', objectId: stackId, player, spellsBefore, manaSpent: paid.manaSpent.length, ...(manaFrom ? { manaFrom } : {}), ...(manaSources.length > 0 ? { manaSources } : {}) }); // FAST5X E9: increment (CR 702.191a) reads the mana spent
  copyForEachTriggers(g, stackId, player, info.additional, paid); // edh-cast-15: "When you do, copy this spell for each creature sacrificed this way" (CR 603.12, 707.10)
  permitCastTriggers(g, stackId, player, info.permitOnCast); // edh-next-127: "When you cast a spell this way, ..." (CR 603.7a)
  // edh-d-100 (CR 603.2, 601.2i; Share the Spoils): "When they do, ...": the linked permission it was cast with triggers (PermissionDef.onUse)
  if (info.linkedPermit?.onUse !== undefined) permitOnUseTrigger(g, info.linkedPermit.onUse, player, { ev: 'cast', roles: { spell: { objects: [{ id: stackId, zone: 'stack' }] }, player: { players: [player] } }, before: {} });
  if (info.topOnUse !== undefined) permitOnUseTrigger(g, info.topOnUse, player, { ev: 'cast', roles: { spell: { objects: [{ id: stackId, zone: 'stack' }] }, player: { players: [player] } }, before: {} }); // edh-h-68 (CR 603.12)
  manaSpentTriggers(g, stackId, player, paid.manaSpent); // std-copy-3: "When that mana is spent to cast a red instant or sorcery spell, ..." (CR 106.6, 603.2)
  emitBecameTarget(g, stackId, player, spell.stack.targets);
  emitCrime(g, stackId, player, spell.stack.targets); // FAST5X E20: CR 700.13
  recordSpellMana(g, player, paid.manaSpent.length); // FAST5X E20: CR 700.14, expend
  const how = info.alt ? `${info.alt.name === 'flashback' ? ' with flashback' : info.alt.name === 'granted' || info.alt.name === 'alternative' ? grantedHow(info.alt.cost) : /[a-z][A-Z]/.test(info.alt.name) ? (Object.keys(info.alt.cost).length === 0 ? ' without paying its mana cost' : ` by paying ${paidWords(costText(planFromCostDef(info.alt.cost, 0)))}`) : ` with ${info.alt.name.replace(/:\d+$/, '')}`}${during ? ' while an effect resolves' : ''}` : during ? `${during.free ? ' without paying its mana cost' : ''} while an effect resolves` : '';
  // an optional additional cost named by an internal word ("collectEvidence") is said as its cost in words ("collect evidence 6", CR 601.2b, 601.2f)
  const extraWords = (n: string): string => {
    if (!/[a-z][A-Z]/.test(n)) return n;
    const opt = info.additional.find((o) => o.name === n);
    return opt !== undefined ? costText(planFromCostDef(opt.cost, 0)).replace(/^[A-Z]/, (c) => c.toLowerCase()) : n.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  };
  const extras = (paid.additional ?? []).filter((n) => !isKickerName(n) && n !== 'additional').map(extraWords);
  // an optional additional cost with no keyword name ("As an additional cost to cast this spell, you may blight 1"): its cost in words (CR 601.2b, 601.2f)
  const unnamed = (paid.additional ?? []).includes('additional') ? info.additional.find((o) => o.optional === true && o.name === undefined) : undefined;
  const unnamedWords = unnamed !== undefined ? ` paying its additional cost (${costText(planFromCostDef(unnamed.cost, 0)).replace(/^[A-Z]/, (c) => c.toLowerCase())})` : (paid.additional ?? []).includes('additional') ? ' paying its additional cost' : '';
  const taxText = taxCost?.mana ? manaCostText(taxCost.mana) : `${taxCost?.other?.find((x) => x.kind === 'payLife')?.amount ?? 0} life`; // CMD2: a tax paid in life (CR 903.8)
  // CR 702.133a, 702.81a, 702.127a: the card's own way from its graveyard (jump-start, retrace, aftermath) is named, as flashback and escape are
  const ownGyWay = castFrom !== 'graveyard' ? undefined
    : info.gyPermit ? (info.gyPermit.source === spellName || info.gyPermit.source === g.nameOf(spell.id) ? ['jump-start', 'retrace'].find((k) => hasKeyword(info.chars, k)) : undefined)
    : !info.alt && hasKeyword(info.chars, 'aftermath') ? 'aftermath' : undefined;
  const taxPaid = taxCost ? ` from the command zone (commander tax ${taxText})` : fromCommandZone ? ' from the command zone'
    : ownGyWay ? ` from their graveyard with ${ownGyWay}`
    : info.gyPermit ?(castFrom === 'outside' ? ` from outside the game (${info.gyPermit.source})` : ` from their graveyard (${info.gyPermit.source})`) // C10; trek-11
    // CR 601.2a, 400.2: the card moved to the stack from a public zone or the library, which every player is told
    : castFrom === 'library' || castFrom === 'graveyard' ? ` from ${spell.owner === player ? 'their' : `${g.player(spell.owner).name}'s`} ${castFrom}` : castFrom === 'exile' ? ' from exile' : '';
  g.log(`${name} casts ${spellName}${taxPaid}${how}${info.fused ? ' as a fused split spell' : ''}${info.provider?.name === 'prototype' ? ' as a prototype' : ''}${x > 0 || announcedX ? ` with X = ${x}` : countX(info.chars.manaCost) > 0 ? ' with X = 0' : ''}${paid.kicked ? (paid.kicked > 1 ? ` kicked ${paid.kicked} times` : ' kicked') : ''}${extras.length ? ` (${extras.join(', ')})` : ''}${unnamedWords}${modesWords(info.programs, spell.stack.modes, spellName, oracleTextsOf(g.s, spell.defId))}${describeTargets(g, spell.stack.targets, spell.stack.division, programs.flatMap((p) => p.targets))}.`, {
    rules: ['CR 601.2', ...(info.alt?.name === 'flashback' ? ['CR 702.34a'] : []), ...(info.fused ? ['CR 702.102a'] : []), ...(info.provider?.name === 'prototype' ? ['CR 719.3'] : []), ...(fromCommandZone ? ['CR 903.8'] : []), ...(info.gyPermit ? ['CR 601.3'] : [])],
    level: 'action',
  });
}

/**
 * std-copy-3 (CR 106.6, 603.2, 601.2i): the mana spent to cast the spell that carries "When that mana is spent to cast <spells>, <do>" (`ManaUnit.whenSpent`): each such
 * unit spent on a spell that matches its filter as it becomes cast triggers once, put on the stack the next time a player would receive priority, its controller and
 * source those of the ability that added the mana, "that spell" the spell (the event of a `cast`). A unit spent otherwise triggers nothing.
 */
/**
 * edh-cast-15 (CR 603.12, 707.10, 601.2b; Plumb the Forbidden): the optional additional cost "you may sacrifice one or more creatures" with the reflexive "When you do, copy this spell for
 * each creature sacrificed this way" (`AdditionalCostDef.copyForEach`): when the cost was paid with a number of objects, a triggered ability goes on the stack (the next time a player
 * would receive priority) that copies the spell once for each, the copies keeping every choice made for it (no new targets). Paying nothing triggers nothing.
 */
function copyForEachTriggers(g: Game, stackId: ObjectId, player: PlayerId, additional: readonly AdditionalOption[], paid: CostsPaid): void {
  for (const opt of additional) {
    if (opt.copyForEach !== true || opt.name === undefined || !(paid.additional ?? []).includes(opt.name)) continue;
    const n = paid.counts?.[opt.name] ?? 0;
    if (n < 1) continue;
    putReflexiveTrigger(g, {
      source: { id: stackId, zone: 'stack' }, controller: player,
      text: `When you do, copy ${g.nameOf(stackId)} for each creature sacrificed this way.`, targets: [],
      steps: [{ op: 'copy', what: { ref: 'self' }, result: 'spell', who: { ref: 'you' }, count: n }],
      context: { ev: 'cast', roles: { spell: { objects: [{ id: stackId, zone: 'stack' }] }, player: { players: [player] } }, before: {} },
    });
    g.log(`${g.nameOf(stackId)} was cast with ${n} sacrificed: its copy trigger triggers.`, { rules: ['CR 603.12', 'CR 707.10'], level: 'info' });
  }
}

/**
 * edh-next-127 (CR 603.7a, 603.7c, 601.2i; The Ruinous Powers): the delayed triggered ability a permission carries, "When you cast a spell this way, its owner loses life equal to its mana value": once the
 * spell is cast with that permission, it triggers, put on the stack the next time a player would receive priority (above the spell), controlled by the permission's controller; "it" is the spell.
 */
function permitCastTriggers(g: Game, stackId: ObjectId, player: PlayerId, triggers: CastInfo['permitOnCast']): void {
  for (const t of triggers ?? []) {
    putReflexiveTrigger(g, {
      source: t.source ?? { id: stackId, zone: 'stack' }, controller: t.controller,
      text: `When you cast a spell this way (${t.name}), its triggered ability resolves.`, targets: [], steps: structuredClone(t.steps),
      context: { ev: 'cast', roles: { spell: { objects: [{ id: stackId, zone: 'stack' }] }, player: { players: [player] } }, before: {} },
    });
    g.log(`${g.nameOf(stackId)} was cast with ${t.name}'s permission: its "when you cast a spell this way" ability triggers.`, { rules: ['CR 603.7a', 'CR 601.2i'], level: 'info' });
  }
}

export function manaSpentTriggers(g: Game, stackId: ObjectId, player: PlayerId, spent: readonly ManaUnit[], kind: 'spell' | 'ability' = 'spell'): void {
  const o = g.s.objects[stackId];
  if (!o) return;
  for (const u of spent) {
    const t = u.whenSpent;
    if (t === undefined) continue;
    // edh-cast-15 (CR 106.6, 602.2): spent to activate an ability: only a trigger that says "or activate an ability" (`orAbilities`) reads it; the spell filter is for spells
    if (kind === 'ability' ? t.orAbilities !== true : !matchesFilter(g.s, o, t.spells, filterCtxOutside(g.s, { controller: t.controller, sourceId: t.sourceId }))) continue;
    const source = g.s.objects[t.sourceId];
    putReflexiveTrigger(g, {
      source: { id: t.sourceId, zone: source?.zone ?? g.s.lki[t.sourceId]?.leftZone ?? 'battlefield' }, controller: t.controller,
      text: kind === 'ability' ? `When that mana is spent to activate an ability, its triggered ability resolves.` : `When that mana is spent to cast ${g.nameOf(stackId)}, its triggered ability resolves.`, targets: [], steps: structuredClone(t.do),
      context: { ev: kind === 'ability' ? 'activate' : 'cast', roles: { spell: { objects: [{ id: stackId, zone: 'stack' }] }, player: { players: [player] } }, before: {} },
    });
    g.log(`The mana ${g.nameOf(t.sourceId)} added was spent to ${kind === 'ability' ? 'activate an ability' : `cast ${g.nameOf(stackId)}`}: its triggered ability triggers.`, { rules: ['CR 106.6', 'CR 603.2'], level: 'info' });
  }
}

/**
 * WP14 INTERFACE CHANGE: casting a card while an effect resolves (CR 608.2g, the `cast` op of effects/handlers/tokens-cast.ts). The interpreter can't import this
 * module (design 5.4), so it is reached through effects/cast-hook.ts, installed here when the module loads. A card with several castable faces (split, modal
 * double-faced, adventure) asks which one (CR 709.3, 712.11b, 716.3); a face that can't be cast now is not offered.
 * WP32 INTERFACE CHANGE (additive): `opts.maxManaValue` offers only the faces whose resulting spell has at most that mana value (cascade CR 702.85a, discover
 * CR 701.57a: "if the resulting spell's mana value is less than ..."); cast without paying its mana cost, X is 0 (CR 107.3b), so it is the face's own.
 */
function castableFacesNow(g: Game, player: PlayerId, card: ObjectId, opts: ResolutionCastOptions): number[] {
  const def = g.s.defs[g.obj(card).defId];
  if (!def) return [];
  return castableFaces(def, opts.transformed === true).filter((f) => withinManaValue(def, f, opts) && !('denial' in castCheck(g.s, player, card, f, undefined, opts)));
}

// CR 712.8c: faceChars gives the back face of a transforming double-faced card the mana value of its front face (rules/base-chars.ts#costForManaValue).
const withinManaValue = (def: CardDef, face: number, opts: ResolutionCastOptions): boolean =>
  (opts.maxManaValue === undefined || faceChars(def, face).manaValue <= opts.maxManaValue) && (opts.exactManaValue === undefined || faceChars(def, face).manaValue === opts.exactManaValue); // edh-cast-9: exactManaValue (CR 202.3)

/** A spell being cast during a resolution whose total cost can't be paid (CR 601.2f-h): thrown by castSpell, caught by the resolution caster, which reverses the cast. */
class UnpayableResolutionCast extends Error {
  constructor(readonly spellName: string) {
    super(`The total cost of ${spellName} can't be paid.`);
  }
}

installResolutionCaster({
  check: (g, player, card, opts) => {
    if (castableFacesNow(g, player, card, opts).length > 0) return null;
    const def = g.s.defs[g.obj(card).defId];
    if (def && opts.exactManaValue !== undefined && !castableFaces(def, opts.transformed === true).some((f) => withinManaValue(def, f, opts))) {
      return deny(`The spell would not have a mana value of ${opts.exactManaValue}.`, 'CR 202.3', 'CR 601.2');
    }
    if (def && opts.maxManaValue !== undefined && !castableFaces(def, opts.transformed === true).some((f) => withinManaValue(def, f, opts))) {
      return deny(`The spell would have a mana value greater than ${opts.maxManaValue}.`, 'CR 702.85a', 'CR 701.57a');
    }
    const r = castCheck(g.s, player, card, undefined, undefined, opts);
    return 'denial' in r ? r.denial : deny('No face of that card can be cast now.', 'CR 601.3');
  },
  cast: (g, player, card, opts) => {
    const faces = castableFacesNow(g, player, card, opts);
    if (faces.length === 0) return null;
    let face = faces[0]!;
    if (faces.length > 1) {
      const def = g.s.defs[g.obj(card).defId]!;
      const ans = g.choose({
        kind: 'chooseOption', player, prompt: `Which half of ${def.name} do you cast?`, min: 1, max: 1,
        options: faces.map((f) => ({ id: String(f), label: def.faces[f]!.name })), rules: ['CR 709.3', 'CR 712.11b', 'CR 716.3'],
      });
      face = Number(ans.ids[0] ?? face);
    }
    // CR 601.2, 601.2f-h: an illegal cast is reversed: everything it did is undone (the card goes back where it was, nothing was paid) and the resolution goes on.
    // The state is put back in place (callers hold `g.s`); the counters and the definitions keep what the attempt added, so no id is handed out twice.
    const before = cloneState(g.s);
    const events = g.events.length;
    try {
      castSpell(g, { type: 'cast', player, card, face }, opts);
    } catch (e) {
      if (!(e instanceof UnpayableResolutionCast)) throw e;
      const { counters, defs } = g.s;
      for (const k of Object.keys(g.s)) if (!(k in before)) delete (g.s as unknown as Record<string, unknown>)[k];
      Object.assign(g.s, before, { counters: { ...counters }, defs });
      g.events.length = events;
      rewindEvents(g, events);
      // CR 400.2: the card is back where it was; in a hidden zone it is named, with the reason, only to the players who can see it and the player who tried
      const named = `${g.player(player).name} can't cast ${g.nameOf(card)}: ${e.message}`;
      const back = g.s.objects[card];
      const line = cardLine(g.s, [player, ...(back ? seersOf(g.s, back) : [])], named, `${g.player(player).name} can't cast or play a card now.`, back !== undefined && seenPublicly(g.s, back));
      g.log(line.text, {
        ...(line.privateText ? { privateText: line.privateText } : {}),
        rules: ['CR 601.2', 'CR 601.2f', 'CR 601.2h', 'CR 608.2g'], level: 'info',
      });
      return null;
    }
    return g.s.lki[card]?.newId ?? null; // CR 400.7h: the new object on the stack
  },
});

/**
 * std-costs-1 (CR 601.2c, 601.2f, 701.59a; Urgent Necropsy): "As an additional cost to cast this spell, collect evidence X, where X is the total mana value of the
 * permanents this spell targets": the targets are chosen before the total cost is determined, so once they are, the quantity of each cost that reads them
 * (`{q:'spellTargetTotal'}`, rules/target-total.ts) becomes that number. Costs that read no targets are returned as they are.
 */
function withTargetTotals(costs: CostDef[], total: number): CostDef[] {
  if (!JSON.stringify(costs).includes('"spellTargetTotal"')) return costs;
  const fix = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(fix);
    if (typeof v !== 'object' || v === null) return v;
    if ((v as { q?: unknown }).q === 'spellTargetTotal') return total;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)]));
  };
  return costs.map((c) => fix(c) as CostDef);
}

/** pc-exile-play-1 (CR 609.4b, 107.4c): mana of any type (a static ability's) wins over mana as though of any color (a static ability's or the permission's). */
function staticAnyColorOrType(fromStatic: boolean | 'color', colorPermit: boolean): boolean | 'color' {
  return fromStatic === true ? true : colorPermit ? 'color' : fromStatic;
}

/** edh-perms-4: the card's own static ability "You may cast this spell as though it had flash. If you cast it any time a sorcery couldn't have been cast, ... sacrifices it" (Necromancy), working in its owner's hand. */
function hasOffTimingPermit(def: AbilityDef): boolean {
  return def.kind === 'static' && def.zone?.includes('hand') === true && def.effects.some((e) => e.s === 'permit' && e.action === 'haveFlash' && e.offTimingSacrifice === true && e.of?.self === true);
}

/** edh-j-317: the `xIs` of a spell's own ability (SpellAbilityDef.xIs). */
function info0SpellXIs(chars: { abilities: readonly { def: { kind: string } }[] }): unknown {
  return (chars.abilities.find((a) => a.def.kind === 'spell')?.def as { xIs?: unknown } | undefined)?.xIs;
}
