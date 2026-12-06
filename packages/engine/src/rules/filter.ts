/**
 * Evaluating ObjectFilter (types/ability.ts) against objects: costs ("sacrifice a creature"), targets (CR 115) and effects ("destroy all creatures you
 * control"). Characteristics always come from the characteristics function (CR 109.3), never from `state.defs`.
 *
 * Owner: WP4. `matchesFilter` evaluates EVERY field of `ObjectFilter` (design 3.3). All present fields are ANDed; `anyOf` is an OR and `not` a NOT. A field
 * the build does not know, or a reference / quantity the caller gave no way to resolve (`FilterContext.env`), makes the whole filter NOT MATCH: a filter is
 * never approximately right (design D2), and a `not` never turns "could not be evaluated" into "true".
 *
 * `zone` absent means "any zone" here, because costs and targets pass candidates they already found (a discard cost filters cards in a hand). The search
 * functions (`findObjects`, `{ref:'each'}`) default to the battlefield, as the model says (design 3.2, CR 609.2).
 */
import type { AbilityDef, EffectStep, NumberCmp, ObjectFilter, PlayerPred, PlayerRef, Quantity, Ref, ZoneName } from '../types/ability';
import { colorSymbolCount, formatManaCost, manaValue } from '../types/mana';
import { manaValueParityMatches } from './base-chars';
import type { ObjectId, PlayerId } from '../types/ids';
import type { GameObject, GameState, LinkValue, ObjHandle } from '../types/state';
import { charsOfObject, hasKeyword, PERMANENT_TYPES as PERMANENT_CARD_TYPES, type Chars } from './characteristics';
import { attackerState, bandOf, isAttacking, isBlocked, isBlocking, isUnblocked } from './combat-state';
import { KEYWORD_ABILITY_KINDS } from './ability-kinds';
import { canTargetOnlyOk } from './can-target-only';
import { formerIds, diedAfterDamageBySourceThisTurn, dealtDamageBySourceEver, lastCastColors, blockedSinceLastUpkeep, spellNamedCastThisTurn, turnedFaceUpThisTurn, enteredSinceYourLastTurn, enteredUnderControlOfThisTurn, foughtThisTurn, dealtNoncombatDamageThisTurn, dealtExcessDamageThisTurn, dealtDamageToSourceThisTurn, attackedThisTurn, attackedLastTurn, attackedPlayerThisTurn, blockedThisTurn, wasBlockedThisTurn, blockedWithThisTurn, controllerDealtCombatDamageBySourceThisTurn, combatDamageSourcesToPlayerThisTurn, crewedBySourceThisTurn, enteredFromThisTurn, dealtDamageAsSourceThisTurn, dealtDamageToPlayerThisTurn, dealtDamageBySourceOfThisTurn, dealtDamageThisTurnByMatching, dealtDamageBySourceThisTurn, dealtDamageThisTurn, enteredThisTurn, countersPutThisTurn, HISTORY_FILTER_FIELDS, HISTORY_WRITTEN, putThereThisTurn, putThereThisCombat } from './history';
import { compareNumbers, playerPredMatches } from './predicates';
import { BASIC_LAND_TYPES, CREATURE_TYPES, hasEveryCreatureType, isLandType, isNonCreatureSubtype, subtypeClass } from '../statics/subtypes';
import { firstCastOfOk, isTransformedPermanent, manaSpentFromOk, otherSpellType } from '../statics/match';
import { holdStill } from '../statics/stable-scope';
import { hasSticker } from '../statics/stickers';
import { charsThroughLayer7b } from '../statics/layers';
import { isCopyPermanent, roomDefOf } from '../statics/copy';
import { isCommander } from '../statics/commander';
import { staticGoadersOf } from '../statics/rule-sources';
import { isPaired, partnerOf } from '../statics/pairing';
import { FILTER_PARTS, FILTER_STATUS_FIELDS } from './registries';
import { ringBearerPlayer } from '../core/ring-state';
import { hasOriginalName } from '../keywords/original-names';
import { unlockedHalves } from './base-parts/room';


/**
 * edh-b-34 INTERFACE CHANGE (additive), CR 106.7: reads the types of mana the mana abilities of one permanent could produce now (effects/handlers/cards-mana.ts#couldProduceTypes,
 * installed by effects/mana-ability.ts), for `ObjectFilter.couldProduceMana`: the types its readable mana abilities give (an unreadable ability adds none, so a type only it could
 * produce is not matched: fail closed). Not installed: nothing could.
 */
export type CouldProduceReader = (s: GameState, o: GameObject) => ReadonlySet<string> | undefined;
let couldProduceReader: CouldProduceReader | null = null;
export function installCouldProduceReader(f: CouldProduceReader | null): void {
  couldProduceReader = f;
}
/** The objects and players a reference stands for. */
export interface RefValue {
  objects: ObjHandle[];
  players: PlayerId[];
}

/**
 * How a filter resolves what it mentions besides the object: `is`, `sharesWith`, `targets`, `controller: {ref}`, `attacking: {defender}` and a comparison
 * whose value is a quantity. The interpreter builds one from its context (`effects/refs.ts#filterEnvOf`). Without it only `self`, `you` and `active` resolve.
 * `undefined` = cannot be determined: the filter does not match.
 */
export interface FilterEnv {
  refs: (ref: Ref) => RefValue | undefined;
  qty: (q: Quantity) => number | undefined;
}

export interface FilterContext {
  /** The player the words "you" / "opponent" are relative to (the controller of the spell or ability). */
  you: PlayerId;
  /** The source object, for "other"/"another", `self`, `attachedToSource` and `chosen`. */
  sourceId?: ObjectId;
  /**
   * REQUIRED (WP30 review): every reader of a filter says how its references and quantities resolve, so the forms of `NEEDS_ENV` work in every position and can
   * be advertised. The compiler is the check: a call site without an environment does not build. Engine code takes one from `effects/refs.ts#filterCtxOf`
   * (while resolving) or `rules/filter-env.ts#filterCtxOutside` (everywhere else); `NO_ENV` is for tests only (test/m5/eval/wp30-env-call-sites.test.ts).
   */
  env: FilterEnv;
  /** Use these characteristics for the object instead of computing them (last known information, CR 608.2h, 603.10). */
  chars?: Chars;
  /**
   * FAST3 T13 INTERFACE CHANGE (additive): the values chosen during the resolution that reads this filter (`ExecCtx.choices`), by link id; `chosen` reads them
   * before the source's own links (CR 608.2d, 607.2d).
   */
  choices?: ReadonlyMap<string, LinkValue>;
}

/** std-costs-2 (CR 702.185a): the `chosen` key of the warped designation, the turn number in which warp's delayed triggered ability exiled the card. */
export const WARPED_KEY = 'warped';

/** std-costs-2 (CR 702.185a, 400.7): is this a warped card (a card in exile that warp exiled, effects/handlers/levels.ts)? Pure. */
export function isWarped(o: GameObject): boolean {
  return o.zone === 'exile' && o.kind === 'card' && typeof o.chosen?.[WARPED_KEY] === 'number';
}

/** edh-j-318 (CR 702.143a, 400.7): is this a foretold card (a card in exile that the foretell special action exiled, core/special/foretell.ts#foretoldTurn)? Pure. */
export function isForetoldCard(o: GameObject): boolean {
  return o.zone === 'exile' && o.kind === 'card' && typeof o.chosen?.foretold === 'number';
}

/** Every field of `ObjectFilter`. Adding a field to the model without listing it here is a compile error, so no field can be forgotten. */
const FIELD_KEYS: Record<keyof ObjectFilter, true> = {
  anyOf: true, not: true, zone: true, controller: true, owner: true, types: true, allTypes: true, notTypes: true, subtypes: true, allSubtypes: true /* std-rx32 */, notSubtypes: true,
  supertypes: true, notSupertypes: true, colors: true, notColors: true, colorless: true, multicolored: true, monocolored: true, allColors: true /* edh-d-51 */, colorCount: true /* edh-f-20 */, colorCountCmp: true /* edh-j-354 */, minCardTypes: true /* edh-d-86 */, name: true, notName: true, nameless: true,
  manaValue: true, manaValueParity: true /* edh-cast-4 */, couldProduceMana: true /* edh-b-34 */, couldProduceTypeOf: true /* edh-b-54 */, manaValueVsGraveyard: true /* edh-cast-12 */, nameInGraveyard: true /* edh-next-32 */, nameOfSplicedOn: true /* edhn22 */, power: true, toughness: true, keyword: true, notKeyword: true, hasAbility: true, abilityTapCost: true /* edh-perms-8 */, abilityNotMana: true /* edh-c-44 */, otherActivatedAbility: true /* edh-j-442 */, abilityText: true /* edh-j-512 */, couldProduce: true /* edh-e-152 */, tapped: true, token: true, isCard: true, faceDown: true,
  transformed: true, emblem: true /* std-typechange-2 */, doubleFaced: true, isCopy: true, attacking: true, blocking: true, blocked: true, self: true, is: true, other: true, attached: true, attachedToSource: true,
  onlyColorChosenByController: true, // edh-players-17 (CR 105.2a, 608.2d)
  creatureTypeChosenByOwner: true, // edh-f-15 (CR 205.3m, 608.2d)
  counters: true, diedAfterDamageBySourceThisTurn: true /* edh-j-396 */, sharesColorWithLastCast: true /* edh-j-323 */, sharesColorWithActivationMana: true /* edhj388 */, costPayableByActivationMana: true /* edh-j-675 */, enteredThisTurn: true, attackedLastTurn: true /* edh-b-54 */, enteredSinceYourLastTurn: true /* edh-e-27 */, dealtDamageThisTurn: true, dealtDamageBySourceThisTurn: true, dealtDamageBySourceEver: true /* edh-j-395 */, dealtDamageByThisTurn: true /* edh-f-49 */, dealtDamageToSourceThisTurn: true /* edh-h-60 */, dealtDamageByAttachedThisTurn: true /* edh-c-113 */, controllerDealtCombatDamageBySourceThisTurn: true, attackedThisTurn: true, blockedThisTurn: true, wasBlockedThisTurn: true, blockedWithThisTurn: true /* edh-e-20 */, sharesWith: true, chosen: true,
  dealtDamageAsSourceThisTurn: true, // std-mkm (CR 120.1)
  dealtDamageToYouThisTurn: true, // edh-players-9 (CR 120.1, 510.2)
  attackedYouThisTurn: true, // edh-e-147 (CR 508.1, 506.2)
  dealtExcessDamageThisTurn: true, // edh-d-38 (CR 120.10)
  dealtNoncombatDamageThisTurn: true, // edh-e-50 (CR 120.1, 510.2)
  controlledSinceTurnStart: true, // edh-e-50 (CR 302.6, 400.7)
  activatedThisTurn: true, // edh-b-16 (CR 602.2, 606.1, 400.7)
  foughtThisTurn: true, // edh-next-139 (CR 701.14a)
  couldAttackThisTurn: true, // edhj120 (CR 508.1a-b)
  turnedFaceUpThisTurn: true, // edh-f-24 (CR 701.40a)
  blockedSinceLastUpkeep: true, // edh-h-55 (CR 509.1, 500.1)
  castThisTurnBy: true, // edh-h-35 (CR 601.2a, 400.7d)
  sameNameAsSpellCastThisTurn: true, // edh-j-176 (CR 601.2i, 201.2)
  startedTurnUntapped: true, // edh-j-176 (CR 500.1, 302.6)
  dealtDamageByYourSourceThisTurn: true, // edh-c-48 (CR 120.1, 400.7)
  putThereThisTurn: true, // r3-choose (CR 400.7)
  putThereThisCombat: true, // edh-next-116 (CR 400.7, 506.1)
  drawnThisTurn: true, // edh-players-7 (CR 121.1, 400.7)
  lastDrawnThisTurn: true, // edh-b-27 (CR 121.1, 400.7, 118.3)
  putThereFrom: true, // r5-fxz (CR 400.7)
  countersPutThisTurn: true, // std-rx12 (CR 122.6, 400.7)
  dealtDamageThisTurnBy: true, // edh-next-130 (CR 120.1, 400.7)
  stackKind: true, targets: true, castFrom: true, kicked: true /* edh-next-13 (CR 702.33d) */,
  abilitySource: true, // FAST5 T45 (CR 113.7a)
  loyaltyAbility: true, // edhd36 (CR 606.2)
  backupAbility: true, // edh-j-15 (CR 702.165a)
  canTargetOnly: true, // edh-j-177 (CR 115.1, 601.2c)
  targetsOnly: true, targetCount: true, // FAST5 T45 (CR 115.9a, 115.9c)
  targetsOnlyPlayer: true, // edh-next-74 (CR 115.9c): a player target also satisfies `targetsOnly`
  targetsOnlyOpponent: true, // edh-j-605 (CR 115.9c, 102.2): an opponent also satisfies `targetsOnly`
  targetedBy: true, // std-rx28 (CR 115.9b)
  notTargetedByAbilityOf: true, // edh-j-359 (CR 115.9, 113.7a)
  solved: true, prepared: true, prototyped: true, flipped: true, // M6-0 (m6 design 2.1)
  harnessed: true, // cloud r3-mech (CR 701.64)
  blockingObject: true, // FAST3 T18
  blockedByObject: true, blockingOrBlockedBy: true, // p2-combat-flow-1 (CR 509.1g-h)
  bandedWith: true, // edh-j-114 (CR 702.22)
  attachedToObject: true, // FAST4 T22
  couldEnchant: true, // edh-d-24 (CR 303.4a, 702.5a)
  auraMovesTo: true, // edh-e-53 (CR 701.3b, 303.4a)
  attachableFromAll: true, // edh-j-162 (CR 701.3b, 303.4a)
  enchantableBy: true, // edh-j-383 (CR 303.4a, 702.5a)
  auraMovesToSharing: true, // edhe145 (CR 701.3b, 109.4)
  attachedToPlayer: true, // p2-damage-2 (CR 303.4, 702.5d)
  commander: true, // M11-0 (m11 design 4.5): a status field, advertised once M11-1 lists it in rules/filter-parts/commander.ts
  equipped: true, modified: true, // FAST4 T33
  enchanted: true, // FAST5 T39 (CR 303.4b)
  enchantedBy: true, // FAST5 T68 (CR 303.4b, 109.4)
  adventure: true, // FAST5 T49 (CR 716.1)
  saddled: true, saddledThisTurn: true, // FAST5X E3 (CR 702.171b-c)
  foretold: true, // edh-j-167 (CR 702.143a)
  exiledByAbility: true, // edh-k-30 (CR 406.3, 400.7)
  crewedThisTurn: true, // r5-fxb (CR 702.122)
  wasAttachedTo: true, // r5-fxb (CR 603.10a, 301.5)
  suspected: true, // FAST5X E12 (CR 701.60a-b)
  nameOriginallyIn: true, // edh-j-114 (CR 206.3)
  nameNoted: true, draftColors: true, // edh-k-1008 (CR 113.6n)
  stickered: true, nameSticker: true, stickerKind: true, // edh-j-9 (CR 123.1, 123.6)
  warped: true, // std-costs-2 (CR 702.185a)
  monstrous: true, // std-rx34 (CR 701.37b)
  goaded: true, // M12-3 (CR 701.15b)
  renowned: true, // std-ry8 (CR 702.112b)
  paired: true, // edh-top-2 (CR 702.95b)
  pairedWith: true, // edh-h-1 (CR 702.95b)
  prepareSpell: true, // std-copy-2 (CR 723.3c-d)
  ringBearer: true, // MX3 (CR 701.54e)
  manaCostHasX: true, // FAST5X E23 (CR 107.3)
  manaCostHasPhyrexian: true, // edh-m-5 (CR 107.4, 202.1)
  manaSymbols: true, // Standard round 5, r5-trig (CR 107.4, 202.1)
  manaCostIs: true, // edh-zones-6 (CR 202.1)
  attackingAlone: true, // CLOUD std-msh (CR 506.5)
  inCombatAlone: true, // edh-f-8 (CR 506.5, 603.10a)
  attackingSameAs: true, // edh-e-127 (CR 506.3, 508.5)
  enchantsType: true, // edh-e-127 (CR 303.4a, 702.5a)
  hadToAttack: true, // edh-d-75 (CR 508.1d)
  toughnessGreaterThanPower: true, // Standard round 4, r4-trig (CR 208.1)
  powerNotEqualToughness: true, // edh-c-20 (CR 208.1)
  powerEqualsToughness: true, // edh-next-32 (CR 208.1)
  totalPowerToughness: true, // std-rx10 (CR 208.1)
  powerGreaterThanBase: true, // std-rx11 (CR 208.1, 613.4)
  powerDiffersFromBase: true, // edh-d-93 (CR 208.1, 613.4, 608.2h)
  basePowerOrToughness: true, // edh-perms-11 (CR 208.1, 613.4)
  basePower: true, // edh-next-23 (CR 208.1, 613.4)
  basePowerAndToughness: true, // edh-next-19 (CR 208.1, 613.4b)
  crewedBySourceThisTurn: true, // Standard round 5, r5-trig (CR 702.122c)
  tappedToPayForSource: true, // edh-h-75 (CR 602.2b, 118.3)
  castWithMana: true, enteredFrom: true, enteredUnderYourControl: true /* edh-next-109 */, // Standard round 5, r5-trig (CR 601.2h, 603.6a)
  lockedDoor: true, // r5-fxz (CR 709.5c)
  attachedWith: true, // trek-9 (CR 301.5, 303.4)
  attachedWithOther: true, // edh-perms-16 (CR 301.5, 303.4)
  attachedWithLegendary: true, // edh-next-23 (CR 301.5, 205.4a)
  attachedWithName: true, // edh-e-70 (CR 301.5, 201.2)
  firstCast: true, // pc-exile-play-2 (CR 601.2i)
  firstCastManaFrom: true, // edh-mana-keywords-12 (CR 601.2i, 106.3)
  manaSpentFrom: true, // edh-next-143 (CR 601.2h, 106.3)
  uncast: true, // edhd60 (CR 707.10, 707.12)
  castNthThisTurn: true, // edh-e-17 (CR 601.2i)
  firstCastOf: true, // edh-next-97 (CR 601.2i)
  controllerDealtCombatDamageBy: true, // edh-next-134 (CR 510.2, 120.1)
  controllerControls: true, // edhe33 (CR 109.4)
  controllerGraveyardAtLeast: true, // edh-g-5 (CR 109.4, 404.1)
  controllerControlsAtMost: true, // edh-h-36 (CR 109.4)
  sameCardAs: true, // edh-d-100 (CR 400.7, 603.7c)
  protector: true, // edhe113 (CR 310.9, 310.12): "if an opponent protects it"
  attackingBattle: true, // edh-f-13 (CR 506.3, 310.1)
  phasedOut: true, // edhj21 (CR 702.26b)
  ownerControlledBlockedBy: true, // edhn52 (CR 509.1h, 608.2h)
};

/** p2-combat-flow-1: the last known combat of an object that left the battlefield, under its old id or the new object it became (CR 400.7, `LastKnown.newId`). */
function lastCombat(s: GameState, id: ObjectId): NonNullable<GameState['lki'][string]>['combat'] {
  if (s.objects[id]?.zone === 'battlefield') return undefined;
  return (s.lki[id] ?? Object.values(s.lki).find((l) => l.newId === id))?.combat;
}

/**
 * FAST3 T18, p2-combat-flow-1 (CR 509.1g, 506.4, 603.10a): does `blocker` block `attacker`? Now, by the combat state; or, when one of them left the battlefield, by
 * its last known combat while the other is still in combat (CR 506.4: a blocking creature stays a blocking creature, a blocked creature stays blocked, after the
 * creature on the other side left); a blocker that left is judged as it last existed ("whenever a creature blocking ~ dies"). `blocker` is an object (possibly last
 * known information) or an id.
 */
function blocks(s: GameState, blocker: GameObject | ObjectId, attacker: ObjectId): boolean {
  const bid = typeof blocker === 'string' ? blocker : blocker.id;
  const b = s.combat?.blockers.find((x) => x.id === bid);
  if (b !== undefined && b.blocking.includes(attacker)) return true;
  if (b !== undefined && s.combat?.attackers.some((a) => a.id === attacker) !== true && (lastCombat(s, attacker)?.blockedBy ?? []).includes(bid)) return true;
  const gone = s.objects[bid] === undefined || s.objects[bid]!.zone !== 'battlefield';
  return gone && (lastCombat(s, bid)?.blockingIds ?? []).includes(attacker) && (s.combat?.attackers.some((a) => a.id === attacker) === true || (lastCombat(s, attacker)?.blockedBy ?? []).includes(bid));
}

/** r5-fxz (CR 709.5c): a Room permanent (a face-up card with a shared type line, core/rooms.ts#isRoomPermanent) with a half that is not unlocked. */
function hasLockedDoor(s: GameState, o: GameObject): boolean {
  const def = roomDefOf(s, o); // a copy of a Room is a Room (CR 709.5b)
  if (def === undefined) return false;
  return unlockedHalves(def, o).length < def.faces.length;
}

/** Value forms (model/forms.ts `filterForms`) this evaluator reads, in addition to the plain forms of the fields above. */
const FILTER_FORMS = ['controller.ref', 'owner.ref', 'keyword.list', 'notKeyword.list', 'attacking.defender', 'cmp.quantity', 'attacking.orPlaneswalker' /* std-combat-1 */];

/**
 * edh-j-402 (CR 400.7, 603.10a): what was attached to the permanent as it left the battlefield, whether `id` is the id it had there or the id it has right after (a handle made after
 * it moved). When it left more than once, the latest departure that led to `id` is the one read.
 */
function attachedAsItLeft(s: GameState, id: ObjectId): readonly ObjectId[] {
  return leftBattlefieldAs(s, id)?.attached?.ids ?? [];
}

/**
 * CR 400.7, 603.10a: the last known information of the permanent as it left the battlefield, whether `id` is the id it had there or the id of any object it became after (a
 * card that went to the graveyard and was exiled from there): the chain of departures is followed back (`LastKnown.newId`) to the one from the battlefield.
 */
function leftBattlefieldAs(s: GameState, id: ObjectId): GameState['lki'][string] | undefined {
  let cur: ObjectId | undefined = id;
  const seen = new Set<ObjectId>();
  while (cur !== undefined && !seen.has(cur)) {
    seen.add(cur);
    const own: GameState['lki'][string] | undefined = s.lki[cur];
    if (own?.leftZone === 'battlefield') return own;
    const at: ObjectId = cur;
    let prev: ObjectId | undefined;
    for (const [k, l] of Object.entries(s.lki)) if (l.newId === at) prev = k;
    cur = prev;
  }
  return undefined;
}

/**
 * Fields and forms that need a `FilterEnv` to be read (a reference to resolve, a quantity to evaluate). The interpreter passes one (`effects/refs.ts#filterCtxOf`);
 * until WP30 the other call sites passed none, so a target spec, cost, enchant restriction or trigger pattern that used one never matched and the forms were not
 * advertised. Since WP30 every position passes one (rules/filter-env.ts: targets and their CR 608.2b re-check, conditions read while announcing, cost parts, the
 * enchant restriction, mana spending restrictions, trigger patterns and conditions), and `FilterContext.env` is required, so a new call site without one does
 * not compile (`ENV_REQUIRED`). test/m5/eval/wp30-filter-env.test.ts covers the forms in the positions.
 */
export const NEEDS_ENV: ReadonlySet<string> = new Set(['controller.ref', 'owner.ref', 'attacking.defender', 'cmp.quantity', 'is', 'sharesWith', 'nameOfSplicedOn' /* edhn22 */, 'targets', 'blockingObject', 'attachedToObject', 'enchantableBy', 'couldEnchant' /* edh-d-24 */, 'couldProduceTypeOf' /* edh-b-54 */, 'auraMovesTo' /* edh-e-53 */, 'attachableFromAll' /* edh-j-162 */, 'saddledThisTurn', 'targetsOnly', 'targetedBy' /* std-rx28 */, 'crewedThisTurn' /* r5-fxb */, 'wasAttachedTo' /* r5-fxb */, 'attachedToPlayer' /* p2-damage-2 */, 'attacking.orPlaneswalker' /* std-combat-1 */, 'blockedByObject', 'blockingOrBlockedBy' /* p2-combat-flow-1 */, 'bandedWith' /* edh-j-114 */, 'blockedWithThisTurn' /* edh-e-20 */, 'sameCardAs' /* edh-d-100 */, 'dealtDamageByThisTurn' /* edh-f-49 */, 'sharesColorWithActivationMana' /* edhj388 */, 'ownerControlledBlockedBy' /* edhn52 */, 'costPayableByActivationMana' /* edh-j-675 */]);

/**
 * An environment that resolves nothing beyond `self`, `you` and `active` (a quantity can't be read): what a filter read with no context sees. For TESTS of the
 * evaluator only; engine code never uses it (test/m5/eval/wp30-env-call-sites.test.ts fails on any use under src/).
 */
export const NO_ENV: FilterEnv = { refs: () => undefined, qty: () => cannot('a quantity in a filter needs a filter environment') };

/**
 * Whether every reader of a filter must pass an environment, DERIVED from the type of `FilterContext.env` (WP30 review: never a hand-set flag): if `env`
 * became optional again, `undefined extends FilterContext['env']` would be true and this declaration would not compile. Together with the call-site test
 * (no `NO_ENV`, no hand-built environment in engine code) it is what makes the forms of `NEEDS_ENV` capabilities.
 */
type EnvRequired = undefined extends FilterContext['env'] ? false : true;
const ENV_REQUIRED: EnvRequired = true;

/**
 * The `ObjectFilter` fields and value forms this engine build can evaluate in EVERY position a filter can appear (capability names are `filter:<field>` and
 * `filter:<form>`, design 5.2): every field and form, the forms of `NEEDS_ENV` because every position passes an environment, and the four history fields
 * because something writes `GameState.history` (`HISTORY_WRITTEN`, rules/history.ts).
 */
export const SUPPORTED_FILTER_FIELDS: ReadonlySet<string> = new Set(
  [...Object.keys(FIELD_KEYS), ...FILTER_FORMS].filter((n) => (ENV_REQUIRED || !NEEDS_ENV.has(n)) && (HISTORY_WRITTEN || !HISTORY_FILTER_FIELDS.includes(n)) && statusAdvertised(n)),
);

/**
 * M6-0 (m6 design 2.6): the four status fields (`solved`, `prepared`, `prototyped`, `flipped`) are evaluated, but a field is advertised only once a package's
 * mechanism sets the status (rules/registries.ts#FILTER_PARTS): before that every object would answer "no", a silent wrong answer for "if it's solved".
 */
function statusAdvertised(n: string): boolean {
  return !(FILTER_STATUS_FIELDS as readonly string[]).includes(n) || FILTER_PARTS.some((p) => (p as readonly string[]).includes(n));
}

/** The permanents attached to a permanent, with their characteristics (CR 301.5, 303.4). Only a permanent has attachments. */
function attachmentsOf(s: GameState, o: GameObject): { object: GameObject; chars: Chars }[] {
  if (o.zone !== 'battlefield') return [];
  const out: { object: GameObject; chars: Chars }[] = [];
  for (const id of s.zones.battlefield) {
    const x = s.objects[id];
    if (x !== undefined && x.attachedTo === o.id && !x.phasedOut) out.push({ object: x, chars: charsOfObject(s, x) });
  }
  return out;
}

/**
 * r5-fxb (CR 603.10a, 608.2h): for the last known information of a permanent that left the battlefield (the object is no longer in the state), what was attached
 * to it as it left (`LastKnown.attached`); undefined for an object that is in the state.
 */
function leftAttached(s: GameState, o: GameObject): { equipped: boolean; modified: boolean; enchanted?: boolean } | undefined {
  if (s.objects[o.id] !== undefined || o.zone !== 'battlefield') return undefined;
  return s.lki[o.id]?.attached;
}

/** FAST4 T33, CR 301.5: an Equipment is attached to it. */
/**
 * std-copy-2 (CR 723.3c-d): a prepare spell: an object whose definition is the one core/prepare.ts#copyDef makes for the copy of a prepare spell in exile
 * (`prepare:<source definition>`, only the prepare spell's characteristics); that copy as it is cast, and every copy of it (rules/stack-objects.ts keeps the
 * definition), are prepare spells too (CR 723.3d). A preparation card itself never is (CR 723.4).
 */
export function isPrepareSpell(s: GameState, o: GameObject): boolean {
  return o.kind === 'spellCopy' && s.defs[o.defId]?.id.startsWith('prepare:') === true;
}

/** std-rx31 (CR 712.1, 712.4, 111.1): a double-faced CARD: a transforming or modal double-faced card, or a meld card (a token is never a card). */
export function isDoubleFacedCard(s: GameState, o: GameObject): boolean {
  const def = s.defs[o.defId];
  return o.kind === 'card' && def !== undefined && def.faces.length > 1 && ['transform', 'modal_dfc', 'meld'].includes(def.layout);
}

export function isEquipped(s: GameState, o: GameObject): boolean {
  const left = leftAttached(s, o);
  if (left !== undefined) return left.equipped; // r5-fxb (CR 603.10a): as it last existed on the battlefield
  return attachmentsOf(s, o).some((a) => a.chars.subtypes.includes('Equipment'));
}

/** FAST5 T39, CR 303.4b: an Aura (of any controller) is attached to it. */
export function isEnchanted(s: GameState, o: GameObject): boolean {
  const left = leftAttached(s, o);
  if (left?.enchanted !== undefined) return left.enchanted; // edh-d-5 (CR 603.10a): as it last existed on the battlefield
  return attachmentsOf(s, o).some((a) => a.chars.subtypes.includes('Aura'));
}

/** FAST4 T33, CR 700.9: a counter on it, equipped, or enchanted by an Aura controlled by its controller. */
export function isModified(s: GameState, o: GameObject): boolean {
  const left = leftAttached(s, o);
  if (left !== undefined) return left.modified; // r5-fxb (CR 603.10a): as it last existed on the battlefield
  if (o.zone !== 'battlefield') return false;
  if (Object.values(o.counters).some((n) => n > 0)) return true;
  const controller = charsOfObject(s, o).controller;
  return attachmentsOf(s, o).some((a) => a.chars.subtypes.includes('Equipment') || (a.chars.subtypes.includes('Aura') && a.chars.controller === controller));
}

/** Raised inside the evaluator when something cannot be determined; `matchesFilter` turns it into "no match" for the whole filter. */
class Unevaluable extends Error {}
/** The definition id of a blank card in a player's view (core/view.ts `HIDDEN_DEF`; not imported, so this module takes no import of the view's). */
const HIDDEN_DEF = '__hidden__';
const cannot = (why: string): never => {
  throw new Unevaluable(why);
};

// ---- subtype classes (CR 205.3g-m) -------------------------------------------------------------------------------------------------------------------

// The subtype classes come from the one list (statics/subtypes.ts, WP30). It replaced a copy here whose "Urza’s" had a curly apostrophe: the Oracle data
// writes "Urza's", so an Urza's land was not a land type and an animated one had "Urza's" as a creature type.

/**
 * Creature types of an object (CR 205.3m: only creatures and kindreds have them) and whether it has all of them (changeling, CR 702.73a). Its subtypes minus
 * those of the other classes (artifact, enchantment, land, spell, battle and dungeon types, CR 205.3g-i, 205.3k, 205.3p-q); a subtype in no list counts.
 */
export function creatureTypesOf(c: Chars): { all: boolean; set: Set<string> } {
  const creaturish = c.types.includes('Creature') || c.types.includes('Kindred');
  const set = new Set(creaturish ? c.subtypes.filter((t) => !isNonCreatureSubtype(t)) : []);
  // trek-10 (CR 702.73a, 205.3m): `all` is read from the subtypes the layers computed (statics/subtypes.ts#hasEveryCreatureType), not from the changeling keyword:
  // a changeling whose creature types a later layer 4 effect replaced or removed is only what that effect says (Maskwood Nexus ruling, 2021-02-05)
  return { all: set.size >= CREATURE_TYPES.length && hasEveryCreatureType([...set]), set };
}
/** Land types of an object (CR 205.3i). */
export const landTypesOf = (c: Chars): Set<string> => new Set(c.subtypes.filter(isLandType));
/**
 * r5-fxb (CR 205.3j): the planeswalker types of a planeswalker: its subtypes that are of no other class this build lists (statics/subtypes.ts has no list of
 * planeswalker types; a creature type of a creature planeswalker is not one). An object that is not a planeswalker has none (CR 205.3d).
 */
export const planeswalkerTypesOf = (c: Chars): Set<string> => new Set(c.types.includes('Planeswalker') ? c.subtypes.filter((t) => subtypeClass(t) === undefined) : []);

// ---- information about objects, current or last known ----------------------------------------------------------------------------------------------

export interface ObjInfo {
  object: GameObject;
  /** `null` for an ability on the stack: it has no card type, mana value or P/T (glossary "Card Type": "Except for abilities on the stack, each object has a card type"; CR 109.1, 113.1c). */
  chars: Chars | null;
}

/** An ability on the stack has no types, colors, mana value or P/T of its own; everything else (a future `Chars` field) is kept as computed. */
function blankedChars(c: Chars): Chars {
  const { power: _power, toughness: _toughness, loyalty: _loyalty, defense: _defense, ...rest } = c;
  return { ...rest, name: '', names: [], manaCost: null, manaValue: 0, colors: [], supertypes: [], types: [], subtypes: [], abilities: [], keywords: [] };
}

/** The characteristics of an object for filter purposes (an ability on the stack has none of its own). */
export function filterChars(s: GameState, o: GameObject): Chars {
  const c = charsOfObject(s, o);
  return o.kind === 'ability' ? blankedChars(c) : c;
}

/**
 * What is known about an object by handle: the current object if it is still in the expected zone, otherwise the last known information (CR 608.2h, 400.7),
 * otherwise nothing. Abilities carry no characteristics.
 */
export function infoFor(s: GameState, h: ObjHandle): ObjInfo | undefined {
  const cur = s.objects[h.id];
  if (cur && cur.zone === h.zone) return { object: cur, chars: cur.kind === 'ability' ? null : charsOfObject(s, cur) };
  const l = s.lki[h.id];
  if (!l) return undefined;
  return { object: l.object, chars: l.object.kind === 'ability' ? null : (l.chars ?? charsOfObject(s, l.object)) };
}

/** The object with this id as it is now, or as it last existed. */
const objectOrLki = (s: GameState, id: ObjectId): GameObject | undefined => s.objects[id] ?? s.lki[id]?.object;

// ---- references inside filters -------------------------------------------------------------------------------------------------------------------------

function refsOf(s: GameState, ctx: FilterContext, ref: Ref): RefValue {
  const fromEnv = ctx.env.refs(ref);
  if (fromEnv) return fromEnv;
  // The references that need no interpreter context.
  if (ref.ref === 'self' && ctx.sourceId) {
    const zone = s.objects[ctx.sourceId]?.zone ?? s.lki[ctx.sourceId]?.leftZone ?? 'battlefield';
    return { objects: [{ id: ctx.sourceId, zone }], players: [] };
  }
  if (ref.ref === 'you') return { objects: [], players: [ctx.you] };
  if (ref.ref === 'active') return { objects: [], players: [s.turn.activePlayer] };
  if (ref.ref === 'initiative') return { objects: [], players: s.designations.initiative !== undefined ? [s.designations.initiative] : [] }; // edh-next-82 (CR 727.1)
  if (ref.ref === 'monarch') return { objects: [], players: s.designations.monarch !== undefined ? [s.designations.monarch] : [] }; // edh-d-10 (CR 726.1)
  return cannot(`reference ${ref.ref} needs a filter environment`);
}

function playerOk(s: GameState, ctx: FilterContext, pred: PlayerPred | undefined, who: PlayerId): boolean {
  const resolve = (ref: PlayerRef): PlayerId[] => refsOf(s, ctx, ref).players;
  const r = playerPredMatches(pred, who, ctx.you, resolve);
  return r === undefined ? cannot('unresolved player predicate') : r;
}

function quantityOf(ctx: FilterContext, q: Quantity): number | undefined {
  if (typeof q === 'number') return q;
  return ctx.env.qty(q);
}

/** A comparison; "fails to determine" (no value, no power) is false (design 3.4). */
function cmp(ctx: FilterContext, c: NumberCmp, actual: number | null): boolean {
  const value = quantityOf(ctx, c.value);
  return actual === null || value === undefined ? false : compareNumbers(c.op, actual, value);
}

const INTEGER = /^-?\d+$/;
const num = (s: string | undefined): number | null => (s !== undefined && INTEGER.test(s) ? Number(s) : null);
const eqi = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
const COLOR_BY_NAME: Record<string, string> = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

/**
 * M12-3, CR 701.15b: is the permanent goaded, by any player? Cloud C3 (batch 3): goaded by the goad action (`GameObject.goaded`) or by a static goad that
 * applies now ("enchanted creature is goaded", CR 701.15a-c, 611.3a; statics/rule-sources.ts#staticGoadersOf); an object that is only last known information
 * as it was when it left the battlefield (`LastKnown.goadedBy`, CR 603.10a, 608.2h: "whenever a goaded creature dies").
 */
function isGoaded(s: GameState, o: GameObject): boolean {
  if (o.zone !== 'battlefield') return false;
  if ((o.goaded?.length ?? 0) > 0) return true;
  if (s.objects[o.id] === undefined) return (s.lki[o.id]?.goadedBy?.length ?? 0) > 0;
  return staticGoadersOf(s, o.id).length > 0;
}

/**
 * FAST4 T34 (CR 506.4, 608.2h): is the object attacking (blocking)? For an object that is only last known information (it left the battlefield, so it is no
 * longer in `GameState.objects`), whether it was as it left (`LastKnown.combat`, core/zones.ts#moveObject); otherwise the combat state now.
 */
function wasInCombat(s: GameState, o: GameObject, what: 'attacking' | 'blocking'): boolean {
  if (s.objects[o.id] === undefined && s.lki[o.id] !== undefined) return s.lki[o.id]!.combat?.[what] === true;
  return what === 'attacking' ? isAttacking(s, o.id) : isBlocking(s, o.id);
}

/** Does the zone satisfy the filter's zone (a name, a list of names, 'any' or absent)? */
function inZone(zone: ObjectFilter['zone'], actual: ZoneName): boolean {
  if (zone === undefined || zone === 'any') return true;
  return Array.isArray(zone) ? zone.includes(actual) : zone === actual;
}

function sharesQuality(q: NonNullable<ObjectFilter['sharesWith']>['quality'], a: Chars, b: Chars, among?: readonly string[]): boolean {
  switch (q) {
    case 'creatureType': {
      const x = creatureTypesOf(a);
      const y = creatureTypesOf(b);
      return (x.all && (y.all || y.set.size > 0)) || (y.all && x.set.size > 0) || [...x.set].some((t) => y.set.has(t)); // CR 702.73a: changeling
    }
    case 'color': return a.colors.some((k) => b.colors.includes(k));
    case 'cardType': return a.types.some((t) => b.types.includes(t) && (among === undefined || among.includes(t))); // edh-g-11 (CR 205.2a; Legerdemain): only the card types named count
    case 'name': return a.names.some((n) => b.names.includes(n));
    case 'landType': { const y = landTypesOf(b); return [...landTypesOf(a)].some((t) => y.has(t)); }
    case 'manaValue': return a.manaValue === b.manaValue; // edh-b-14 (CR 202.3): "with the same mana value as that permanent"
    case 'permanentType': return a.types.some((t) => PERMANENT_CARD_TYPES.includes(t) && b.types.includes(t)); // edh-zones-10 (CR 110.4): a type permanents have
    case 'otherSpellType': return otherSpellType(a.types, b.types); // edh-d-96 (CR 304.1, 307.1; Gale, Waterdeep Prodigy): "a card of the other type"
  }
}

/** Does the object have the quality a linked ability chose (CR 607.2d)? */
/** edh-k-7: the value of a card type choice that names the permanents that are enchantments but not Auras (a listed choice, `chooseValue.options`). */
const NON_AURA_ENCHANTMENT = 'Non-Aura Enchantment';

function hasChosenQuality(chosen: string, quality: NonNullable<ObjectFilter['chosen']>['quality'], c: Chars): boolean {
  switch (quality) {
    case 'color': { const letter = COLOR_BY_NAME[chosen.toLowerCase()] ?? chosen; return c.colors.some((k) => eqi(k, letter)); }
    case 'creatureType': { const t = creatureTypesOf(c); return t.all || [...t.set].some((x) => eqi(x, chosen)); }
    case 'cardType': return chosen === NON_AURA_ENCHANTMENT ? c.types.includes('Enchantment') && !c.subtypes.includes('Aura') : c.types.some((x) => eqi(x, chosen)); // edh-k-7 (CR 205.2a, 303.4): "non-Aura enchantment" is one of the kinds a listed choice offers (Teferi's Realm)
    case 'landType': return [...landTypesOf(c)].some((x) => eqi(x, chosen));
    case 'planeswalkerType': return c.types.includes('Planeswalker') && c.subtypes.some((x) => eqi(x, chosen)); // edh-d-94 (CR 205.3j): a planeswalker type is a planeswalker's subtype
    case 'cardName': return c.names.some((x) => eqi(x, chosen));
    case 'sector': return false; // edh-j-667: read from the object itself in `test` (statics/sectors.ts)
    // Cloud std-eoe (CR 202.3; "zero is even", as the cards remind): "each creature with mana value of the chosen quality": its mana value is odd or even as chosen
    // edh-k-1103 (CR 702.1, 613.1f; Phyrexian Splicer): "target creature with the chosen ability": the keyword ability chosen has it (a keyword the characteristics list)
    case 'keyword': return hasKeyword(c, chosen.toLowerCase());
    case 'oddEven': return eqi(c.manaValue % 2 === 0 ? 'even' : 'odd', chosen);
    // edh-d-95 (CR 208.1, 607.2d; Zimone's Hypothesis): "each creature with power of the chosen quality": its power is odd or even as chosen (zero is even); an object with no number for a power has neither
    case 'oddEvenPower': { const n = Number(c.power); return c.power !== undefined && c.power !== null && String(c.power).trim() !== '' && Number.isInteger(n) && eqi(Math.abs(n) % 2 === 0 ? 'even' : 'odd', chosen); }
    // edh-zones-16 (CR 205.2a; Abundance): "a card of the chosen kind": a land card if land was chosen, else a card that is not a land
    case 'landOrNonland': return eqi(c.types.includes('Land') ? 'land' : 'nonland', chosen);
  }
}


/**
 * Does the object have an ability of this kind? A definite answer, or the filter does not match at all: an ability that cannot be classified (a manual line of
 * unknown shape, a keyword with no tabulated kind, the abilities of a Class level) makes the answer "cannot be determined" (`cannot`) when no ability matched,
 * so `not: {hasAbility}` never turns it into "true" (design D2).
 */
/** edh-d-4 (CR 605.1b): a triggered ability with no target that triggers from the activation of a mana ability and could add mana ("Whenever a land you control is tapped for mana of the chosen color, add an additional one mana of that color"). */
function isTriggeredManaAbility(def: Extract<AbilityDef, { kind: 'triggered' }>): boolean {
  return (def.effect.targets ?? []).length === 0 && def.trigger.on.some((p) => p.ev === 'activate' && p.manaAbility === true) && JSON.stringify(def.effect.steps).includes('"op":"addMana"');
}

/** edh-j-512 (CR 113.1, 201.5): two texts of one ability are the same when they differ only in how the object names itself ("this creature" or "~", which the printed line and a quoted one write differently). */
function sameAbilityText(a: string, b: string): boolean {
  const norm = (t: string): string => t.replace(/\bthis (creature|land|artifact|enchantment|permanent|token|Aura|Equipment|Vehicle)\b/gi, '~').replace(/\s+/g, ' ').trim();
  return norm(a) === norm(b);
}

function hasAbilityOfKind(c: Chars, kind: NonNullable<ObjectFilter['hasAbility']>): boolean {
  // CR 305.6, 605.1a: a basic land type gives the intrinsic ability "{T}: Add {X}", a mana ability and so an activated ability.
  if ((kind === 'mana' || kind === 'activated') && c.types.includes('Land') && c.subtypes.some((t) => BASIC_LAND_TYPES.includes(t))) return true;
  let unknown = false;
  const matches = (def: AbilityDef): boolean => {
    switch (def.kind) {
      case 'activated': return kind === 'activated' || (kind === 'mana' && def.isMana === true); // a mana ability is an activated ability (CR 605.1a)
      // a chapter ability is a triggered ability (CR 715.2); edh-d-4 (CR 605.1b; Midnight Arsonist ruling of 2021-11-19): a triggered ability with no target that triggers from a mana ability and adds mana is a mana ability too
      case 'triggered': case 'chapter': return kind === 'triggered' || (kind === 'mana' && def.kind === 'triggered' && isTriggeredManaAbility(def));
      case 'static': return kind === 'static';
      case 'spell': return false; // a spell ability is none of these (CR 113.3a)
      case 'keyword': {
        const kinds = KEYWORD_ABILITY_KINDS[def.keyword];
        if (!kinds) { unknown = true; return false; }
        return kind !== 'mana' && kinds.includes(kind); // CR 702.x.a states the kind of each keyword ability
      }
      case 'manual':
        if (def.shape === 'unknown') { unknown = true; return false; }
        if (kind === 'mana' && def.shape === 'triggered' && /\badd\b/i.test(def.text)) { unknown = true; return false; } // edh-d-4 (CR 605.1b): a manual triggered ability that says "add" may be a triggered mana ability, which is not known (one that does not is none)
        return def.shape === kind || (kind === 'mana' && def.shape === 'activated' && def.mana === true);
      case 'stickerLine': unknown = true; return false; // edh-j-738 (CR 123.1): a sticker sheet's line is not an ability of the card
      case 'classLevel': case 'levelBracket': unknown = true; return def.abilities.some(matches); // CR 711, 717: which abilities apply depends on the level
      case 'case': unknown = true; return kind === 'triggered' || def.solved.some(matches); // M6-0, CR 720.3a: "to solve" is a triggered ability; the solved ones depend on the designation
    }
  };
  if (c.abilities.some(({ def }) => matches(def))) return true;
  return unknown ? cannot('an ability whose kind is not known') : false;
}

/**
 * edh-e-152 (CR 106.7, 605.1a, 305.6; Obsidian Charmaw): can a mana ability of the object produce {C}? A fixed unit of an `addMana` lists it, or the ability adds mana of the type
 * {C}; a basic land type's own ability makes a color, never {C}; costs are ignored (CR 106.7). An ability whose types are not read here (a type chosen elsewhere, another "could
 * produce", the commander's identity, a manual mana line) makes the answer "cannot be determined" when none matched, so `not` never turns it into "true" (design D2).
 */
function couldProduceColorless(c: Chars): boolean {
  let unknown = false;
  const scan = (def: AbilityDef): boolean => {
    switch (def.kind) {
      case 'activated': {
        if (def.isMana !== true) return false;
        // steps inside an `if` (Urza's Tower: "if you control Urza's Mine and Urza's Power Plant, add {C}{C}{C}; otherwise {C}") count as well; any other step that is not harmless is not read
        const scanSteps = (steps: readonly EffectStep[]): boolean => {
          for (const st of steps) {
            if (st.op === 'if') { if (scanSteps(st.then ?? []) || scanSteps(st.else ?? [])) return true; continue; }
            if (st.op !== 'addMana') { if (st.op !== 'damage' && st.op !== 'loseLife') unknown = true; continue; }
            if (st.units !== undefined) { if (st.units.some((u) => u.includes('C'))) return true; continue; }
            const dy = st.dynamic;
            if (dy === undefined) { unknown = true; continue; }
            if (dy.kind === 'ofType') { if (dy.type === 'C') return true; continue; }
            if (dy.kind === 'anyColor' || dy.kind === 'anyOneColor' || dy.kind === 'colorsOf' || dy.kind === 'eachColorAmong') continue; // colors only (CR 105.1), never {C}
            unknown = true;
          }
          return false;
        }
        if (scanSteps(def.effect.steps)) return true;
        return false;
      }
      case 'manual': if (def.mana === true) unknown = true; return false;
      case 'triggered': case 'chapter': case 'static': case 'spell': case 'keyword': return false;
      case 'stickerLine': unknown = true; return false; // edh-j-738 (CR 123.1): a sticker sheet's line is not an ability of the card
      case 'classLevel': case 'levelBracket': unknown = true; return def.abilities.some(scan);
      case 'case': unknown = true; return def.solved.some(scan);
    }
  };
  if (c.abilities.some(({ def }) => scan(def))) return true;
  return unknown ? cannot('a mana ability whose types are not read') : false;
}

/**
 * edh-perms-8 (CR 602.1, 107.5, 305.6; Magewright's Stone): an activated ability (a mana ability too) whose cost has {T}. A basic land type gives "{T}: Add {X}"; the keyword
 * outlast is the only keyword ability of the table with {T} in its cost; an ability whose cost is not known (a manual activated ability, a keyword that is not in the table, the
 * abilities of a Class level) makes the answer "cannot be determined" when no ability matched, so `not` never turns it into "true" (design D2).
 */
function hasTapCostAbility(c: Chars): boolean {
  if (c.types.includes('Land') && c.subtypes.some((t) => BASIC_LAND_TYPES.includes(t))) return true;
  let unknown = false;
  const matches = (def: AbilityDef): boolean => {
    switch (def.kind) {
      case 'activated': return def.cost.tap === true;
      case 'triggered': case 'chapter': case 'static': case 'spell': return false;
      case 'keyword': {
        const kinds = KEYWORD_ABILITY_KINDS[def.keyword];
        if (!kinds) { unknown = true; return false; }
        return def.keyword === 'outlast';
      }
      case 'manual':
        if (def.shape === 'activated' || def.shape === 'unknown') { unknown = true; return false; }
        return false;
      case 'stickerLine': unknown = true; return false; // edh-j-738 (CR 123.1): a sticker sheet's line is not an ability of the card
      case 'classLevel': case 'levelBracket': unknown = true; return def.abilities.some(matches);
      case 'case': unknown = true; return def.solved.some(matches);
    }
  };
  if (c.abilities.some(({ def }) => matches(def))) return true;
  return unknown ? cannot('an ability whose cost is not known') : false;
}

/**
 * edh-c-44 (CR 602.1, 605.1a, 305.6; Ravager Wurm): an activated ability that is not a mana ability. A basic land type's "{T}: Add {X}" is a mana ability; a keyword ability of the table
 * counts when it is an activated one (equip, cycling, ...); an ability whose kind is not known (a manual line of unknown or activated shape: its mana-ness is not recorded, a keyword that
 * is not in the table, the abilities of a Class level) makes the answer "cannot be determined" when none matched, so `not` never turns it into "true" (design D2).
 */
function hasTwoActivatedAbilities(c: Chars): boolean {
  let unknown = false;
  let n = c.types.includes('Land') ? c.subtypes.filter((t) => BASIC_LAND_TYPES.includes(t)).length : 0; // CR 305.6: each basic land type gives its own mana ability
  const count = (def: AbilityDef): number => {
    switch (def.kind) {
      case 'activated': return 1;
      case 'triggered': case 'chapter': case 'static': case 'spell': return 0;
      case 'keyword': {
        const kinds = KEYWORD_ABILITY_KINDS[def.keyword];
        if (!kinds) { unknown = true; return 0; }
        return kinds.includes('activated') ? 1 : 0;
      }
      case 'manual':
        if (def.shape === 'unknown') { unknown = true; return 0; }
        return def.shape === 'activated' ? 1 : 0;
      case 'stickerLine': unknown = true; return 0; // edh-j-738 (CR 123.1): a sticker sheet's line is not an ability of the card
      case 'classLevel': case 'levelBracket': case 'case': unknown = true; return 0;
    }
  };
  for (const { def } of c.abilities) n += count(def);
  if (n >= 2) return true;
  return unknown ? cannot('an ability whose kind is not known') : false;
}

function hasNonManaActivatedAbility(c: Chars): boolean {
  let unknown = false;
  const matches = (def: AbilityDef): boolean => {
    switch (def.kind) {
      case 'activated': return def.isMana !== true;
      case 'triggered': case 'chapter': case 'static': case 'spell': return false;
      case 'keyword': {
        const kinds = KEYWORD_ABILITY_KINDS[def.keyword];
        if (!kinds) { unknown = true; return false; }
        return kinds.includes('activated');
      }
      case 'manual':
        if (def.shape === 'unknown') { unknown = true; return false; }
        if (def.shape === 'activated') { if (def.mana === true) return false; unknown = true; return false; }
        return false;
      case 'stickerLine': unknown = true; return false; // edh-j-738 (CR 123.1): a sticker sheet's line is not an ability of the card
      case 'classLevel': case 'levelBracket': unknown = true; return def.abilities.some(matches);
      case 'case': unknown = true; return def.solved.some(matches);
    }
  };
  if (c.abilities.some(({ def }) => matches(def))) return true;
  return unknown ? cannot('an ability whose kind is not known') : false;
}

/**
 * p2-graveyard-2 (CR 702.29f, 702.33c): the keywords whose abilities ARE another keyword's abilities (keywords/data `family`): a typecycling ability is a cycling
 * ability, a multikicker cost is a kicker cost, commander ninjutsu is ninjutsu. "A card with cycling" (Sacred Excavation) includes a card with swampcycling, "a card with
 * a kicker ability" one with multikicker. A static table (rules/ may not import keywords/, design 5.4); a test pins it to the families of the keyword data.
 */
export const KEYWORD_FAMILY_MEMBERS: Readonly<Record<string, readonly string[]>> = { cycling: ['typecycling'], kicker: ['multikicker'], ninjutsu: ['commander ninjutsu'] };
const hasKeywordOrFamily = (c: Chars, k: string): boolean => hasKeyword(c, k) || (KEYWORD_FAMILY_MEMBERS[k] ?? []).some((m) => hasKeyword(c, m));

function stackKindMatches(o: GameObject, kind: NonNullable<ObjectFilter['stackKind']>): boolean {
  if (o.zone !== 'stack') return false;
  const isAbility = o.kind === 'ability';
  switch (kind) {
    case 'spell': return !isAbility;
    case 'activatedAbility': return isAbility && o.stack?.kind === 'activated';
    case 'triggeredAbility': return isAbility && o.stack?.kind === 'triggered';
    case 'ability': return isAbility;
    case 'copy': return o.kind === 'spellCopy' || o.stack?.isCopy === true;
    case 'finalChapterAbility': return isAbility && o.stack?.kind === 'triggered' && o.stack.finalChapter === true; // edhn78 (CR 715.2d)
  }
}

/** FAST5 T45: does the source of ability `o` (on the stack) satisfy `f`? Its last known information when it has left (CR 113.7a, 608.2h). */
function abilitySourceMatches(s: GameState, o: GameObject, f: ObjectFilter, ctx: FilterContext): boolean {
  const id = o.kind === 'ability' ? o.stack?.sourceId : undefined;
  if (id === undefined) return false;
  const live = s.objects[id];
  const lk = live === undefined ? s.lki[id] : undefined;
  const src = live ?? lk?.object;
  if (src === undefined) return false;
  const { chars: _outer, ...base } = ctx; // the characteristics given for the ability are not the source's
  return matchesFilter(s, src, f, { ...base, ...(lk?.chars ? { chars: lk.chars } : {}) });
}

// ---- the evaluator ---------------------------------------------------------------------------------------------------------------------------------------------

/**
 * CR 201.3, 201.2 (Diligent Farmhand: "If this card is in a graveyard, effects from spells named Muscle Burst count it as a card named Muscle Burst."):
 * a card in a graveyard whose printed text says so counts as a card with that name for a name filter read by a spell with that name. Pure.
 */
function countsAsNamed(s: GameState, o: GameObject, name: string, ctx: FilterContext): boolean {
  if (o.zone !== 'graveyard' || o.kind !== 'card' || ctx.sourceId === undefined) return false;
  const src = s.objects[ctx.sourceId];
  const srcDef = src === undefined ? undefined : s.defs[src.defId];
  if (src === undefined || (src.kind !== 'card' && src.kind !== 'spellCopy') || src.zone !== 'stack' || srcDef === undefined || !srcDef.faces.some((x) => x.name === name)) return false;
  const def = s.defs[o.defId];
  return def !== undefined && def.faces.some((x) => x.abilities.some((a) => a.kind === 'static' && a.effects.some((e) => e.s === 'rule' && e.rule === 'countsAsNamed' && e.asNamed === name)));
}

function test(s: GameState, o: GameObject, f: ObjectFilter, ctx: FilterContext, c: Chars): boolean {
  for (const [k, v] of Object.entries(f)) if (v !== undefined && !Object.hasOwn(FIELD_KEYS, k)) return cannot(`unknown filter field "${k}"`);

  if (f.anyOf !== undefined && !f.anyOf.some((sub) => test(s, o, sub, ctx, c))) return false;
  if (f.not !== undefined && test(s, o, f.not, ctx, c)) return false;
  if (!inZone(f.zone, o.zone)) return false;
  if (f.controller !== undefined && !playerOk(s, ctx, f.controller, o.controller)) return false;
  if (f.owner !== undefined && !playerOk(s, ctx, f.owner, o.owner)) return false;
  if (f.protector !== undefined && !(o.protector !== undefined && playerOk(s, ctx, f.protector, o.protector))) return false; // edhe113 (CR 310.9, 310.12)

  // status
  if (f.tapped !== undefined && o.tapped !== f.tapped) return false;
  if (f.token !== undefined && (o.kind === 'token') !== f.token) return false; // CR 111.1
  if (f.isCard !== undefined && (o.kind === 'card') !== f.isCard) return false; // tokens and copies of spells are not cards (CR 111.1, 707.10)
  if (f.emblem !== undefined && (o.kind === 'emblem') !== f.emblem) return false; // std-typechange-2 (CR 114.1)
  if (f.faceDown !== undefined && o.faceDown !== f.faceDown) return false;
  if (f.transformed !== undefined && isTransformedPermanent(s, o) !== f.transformed) return false; // CR 701.27g: a double-faced permanent, back face up
  if (f.doubleFaced !== undefined && isDoubleFacedCard(s, o) !== f.doubleFaced) return false; // std-rx31: CR 712.1, 712.4
  // CR 707.10 spell copies; M6-0: a permanent is a copy when a 1a copy effect applies to it (statics/copy.ts#isCopyPermanent, M6-2; none before)
  if (f.isCopy !== undefined && (o.kind === 'spellCopy' || o.stack?.isCopy === true || (o.zone === 'battlefield' && isCopyPermanent(s, o))) !== f.isCopy) return false;
  // M6-0: designations and statuses (CR 720.3b solved, 723.3a prepared, 719.3b-d prototyped, 710 flipped)
  if (f.solved !== undefined && (o.solved === true) !== f.solved) return false;
  if (f.harnessed !== undefined && (o.harnessed === true) !== f.harnessed) return false; // cloud r3-mech (CR 701.64)
  if (f.prepared !== undefined && (o.prepared === true) !== f.prepared) return false;
  if (f.prototyped !== undefined && (o.prototyped === true) !== f.prototyped) return false;
  if (f.flipped !== undefined && o.flipped !== f.flipped) return false;
  if (f.commander !== undefined && isCommander(s, o) !== f.commander) return false; // M11-0: CR 903.3, 903.3b-d (the card's designation)
  // FAST5X E3, CR 702.171b: the saddled designation (only a permanent has it)
  if (f.saddled !== undefined && (o.zone === 'battlefield' && o.saddled === true) !== f.saddled) return false;
  // edh-j-167, CR 702.143a: a foretold card is a card in exile that was foretold (core/special/foretell.ts#foretoldTurn)
  if (f.foretold !== undefined && (o.zone === 'exile' && o.kind === 'card' && typeof o.chosen?.['foretold'] === 'number') !== f.foretold) return false;
  // edh-k-30, CR 406.3, 400.7: a card in exile that an ability controlled by a player the predicate names put there (`chosen.exiledByAbility`, effects/handlers/zones-move.ts)
  if (f.exiledByAbility !== undefined) {
    const by = o.zone === 'exile' && o.kind === 'card' ? o.chosen?.['exiledByAbility'] : undefined;
    if (typeof by !== 'string' || !playerOk(s, ctx, f.exiledByAbility, by as PlayerId)) return false;
  }
  // FAST5X E12, CR 701.60b: the suspected designation (only a permanent has it)
  if (f.suspected !== undefined && (o.zone === 'battlefield' && o.suspected !== undefined) !== f.suspected) return false;
  // edh-j-9, CR 123.1: a stickered object has a sticker on it (edh-j-302: of any kind, GameObject.nameStickers and kindStickers)
  if (f.nameSticker !== undefined && hasSticker(o, 'name') !== f.nameSticker) return false;
  if (f.stickered !== undefined && hasSticker(o) !== f.stickered) return false; // edh-j-302 (CR 123.4, 123.5): a sticker of any kind, on a card in a public zone too
  if (f.stickerKind !== undefined && !hasSticker(o, f.stickerKind === 'any' ? undefined : f.stickerKind)) return false; // edh-j-302 (CR 123.1): "with an ability sticker on it"
  // std-costs-2, CR 702.185a, 400.7: a warped card, a card in exile that warp's delayed triggered ability exiled (WARPED_KEY; a new object once it leaves exile)
  if (f.warped !== undefined && isWarped(o) !== f.warped) return false;
  // std-rx34, CR 701.37b: the monstrous designation (only a permanent has it; it ends as the permanent leaves the battlefield, CR 400.7)
  if (f.monstrous !== undefined && (o.zone === 'battlefield' && o.monstrous === true) !== f.monstrous) return false;
  // M12-3, CR 701.15b: the goaded designation (only a permanent has it; by any player). Cloud C3: by a static goad too (`isGoaded`)
  if (f.goaded !== undefined && isGoaded(s, o) !== f.goaded) return false;
  // std-ry8, CR 702.112b: the renowned designation (only a permanent has it; it ends as the permanent leaves the battlefield, CR 400.7)
  if (f.renowned !== undefined && (o.zone === 'battlefield' && o.renowned === true) !== f.renowned) return false;
  // edh-top-2, CR 702.95b: a paired creature (it and its partner name each other, both on the battlefield; statics/pairing.ts)
  if (f.paired !== undefined && isPaired(s, o) !== f.paired) return false;
  // edh-h-1, CR 702.95b (Flowering Lumberknot): paired with a creature that matches, as that creature is now (never the tested object's given characteristics)
  if (f.pairedWith !== undefined) {
    const mate = partnerOf(s, o);
    const { chars: _own, ...base } = ctx;
    if (mate === undefined || !matchesFilter(s, mate, f.pairedWith, base)) return false;
  }
  // std-copy-2, CR 723.3c-d: a prepare spell (the copy core/prepare.ts makes, or a copy of that copy); never a card (CR 723.4)
  if (f.prepareSpell !== undefined && isPrepareSpell(s, o) !== f.prepareSpell) return false;
  // CLOUD std-msh (CR 506.5): attacking alone, "it's attacking but no other creatures are" (as it last existed for an object that left: it was attacking then and
  // no other creature is attacking now)
  // edh-f-8 (CR 506.5, 603.10a; Thijarian Witness): attacking alone or blocking alone; for an object that left, as its last known information recorded it (core/zones.ts#moveObject)
  if (f.inCombatAlone === true) {
    const gone = s.objects[o.id] === undefined && s.lki[o.id] !== undefined;
    const alone = gone ? s.lki[o.id]!.combat?.alone === true
      : (isAttacking(s, o.id) && (s.combat?.attackers.length ?? 0) === 1) || (isBlocking(s, o.id) && (s.combat?.blockers.length ?? 0) === 1);
    if (!alone) return false;
  }
  if (f.attackingAlone === true && (!wasInCombat(s, o, 'attacking') || (s.combat?.attackers ?? []).some((a) => a.id !== o.id))) return false;
  // edh-e-127 (CR 303.4a, 702.5a; Tallowisp): "an Aura card with enchant creature": an enchant ability whose restriction is exactly one card type (no player, no other quality)
  if (f.enchantsType !== undefined) {
    const kw = c.keywords.find((k) => k.keyword === 'enchant');
    const only = kw?.filter;
    if (kw === undefined || kw.player !== undefined || only === undefined || Object.keys(only).filter((k) => (only as Record<string, unknown>)[k] !== undefined && k !== 'zone').join() !== 'types' || only.types?.length !== 1 || only.types[0] !== f.enchantsType) return false;
  }
  // edh-e-127 (CR 506.3, 508.5; Kitesail Skirmisher): attacking the same player or planeswalker (battle) as the source: both are attackers, and what each attacks is one object
  if (f.attackingSameAs === true) {
    // the source that left the battlefield is judged by its last known information (CR 608.2h, 113.7a): what it was attacking then
    const gone = ctx.sourceId !== undefined && s.objects[ctx.sourceId] === undefined ? s.lki[ctx.sourceId]?.combat : undefined;
    const mine = ctx.sourceId === undefined ? undefined : gone !== undefined ? (gone.attacking === true && gone.defender !== undefined ? { defender: gone.defender } : undefined) : attackerState(s, ctx.sourceId);
    const theirs = attackerState(s, o.id);
    // a null defender (the attacked planeswalker or battle left combat, CR 506.4c) is attacking nothing, not "the same"
    if (mine === undefined || theirs === undefined || mine.defender == null || mine.defender !== theirs.defender) return false;
  }
  // edh-d-75 (CR 508.1d, 506.4, 603.4; Firkraag): the creature had to attack this combat: an attack requirement applied to it as it was declared (`CombatState.forced`)
  if (f.hadToAttack === true && !(s.combat?.forced ?? []).includes(o.id)) return false;
  // r5-fxz (CR 709.5c, 709.5f): a Room permanent with a locked door
  if (f.lockedDoor === true && !hasLockedDoor(s, o)) return false;
  // edh-f-13 (CR 506.3, 310.1; Rampaging Geoderm): attacking a battle: the thing it attacks is a battle on the battlefield now
  if (f.phasedOut === true && !(o.zone === 'battlefield' && o.phasedOut === true)) return false; // edhj21 (CR 702.26b)
  if (f.attackingBattle === true) {
    // (review, CR 608.2h: an object that left the battlefield is judged by what it was attacking as it last existed, as the fields below)
    const left = s.objects[o.id] === undefined ? s.lki[o.id]?.combat : undefined;
    const d = left !== undefined ? (left.attacking === true ? left.defender : undefined) : attackerState(s, o.id)?.defender;
    if (typeof d !== 'string' || s.objects[d]?.zone !== 'battlefield' || !charsOfObject(s, s.objects[d]!).types.includes('Battle')) return false;
  }
  if (f.attacking !== undefined) {
    if (typeof f.attacking === 'boolean') {
      if (wasInCombat(s, o, 'attacking') !== f.attacking) return false; // CR 506.4, 508.1k; FAST4 T34: as it last existed (CR 608.2h)
    } else {
      // CR 506.3: what is attacked is a player, a planeswalker or a battle; "attacking you" is the player. (The defending player of CR 508.5 is also the controller
      // of an attacked planeswalker: that is the `{ref:'defending'}` reference, not this test.) A null defender (CR 506.4c) is nothing.
      // edh-d-89 (CR 608.2h, 506.4; Scriv, the Obligator's Contract review): an object that left the battlefield is judged as it last existed, what it was attacking then (as the
      // boolean form above, FAST4 T34; core/zones.ts records the defender in its last known information)
      const gone = s.objects[o.id] === undefined ? s.lki[o.id]?.combat : undefined;
      const a = gone !== undefined ? (gone.attacking === true && gone.defender !== undefined && gone.defendingPlayer !== undefined ? { defender: gone.defender, defendingPlayer: gone.defendingPlayer } : undefined) : attackerState(s, o.id);
      const d = a?.defender;
      // std-combat-1 (CR 506.3, 508.5): `orPlaneswalker`, or a planeswalker that player controls (its controller is the defending player of the attack on it)
      const walker = f.attacking.orPlaneswalker === true && typeof d === 'string' && s.objects[d]?.zone === 'battlefield' && charsOfObject(s, s.objects[d]!).types.includes('Planeswalker');
      if (walker) { if (!playerOk(s, ctx, f.attacking.defender, a!.defendingPlayer)) return false; }
      else if (typeof d !== 'string' || !s.players.some((p) => p.id === d) || !playerOk(s, ctx, f.attacking.defender, d)) return false;
    }
  }
  if (f.blocking !== undefined && wasInCombat(s, o, 'blocking') !== f.blocking) return false; // CR 509.1g; FAST4 T34: as it last existed (CR 608.2h)
  // CR 509.1h: a blocked creature is an attacking creature a blocker was declared for, an unblocked one an attacking creature none was (std-rx23: a creature
  // that is not attacking is neither, so "unblocked creatures" never matches a blocker or a creature out of combat)
  // edh-c-60 (CR 509.1h, 506.4; Forcefield ruling 2004-10-04): an attacking creature is unblocked only once the blockers have been declared; in the declare attackers step it is neither blocked nor unblocked
  if (f.blocked !== undefined && (f.blocked ? !isBlocked(s, o.id) : !isUnblocked(s, o.id) || !(s.turn.step === 'declareBlockers' || s.turn.step === 'combatDamage' || s.turn.step === 'endCombat'))) return false;
  // FAST3 T18: a blocker of one of these objects (CR 509.1g); a creature removed from combat is no longer a blocker (CR 506.4)
  // p2-combat-flow-1 (CR 509.1g-h, 506.4, 603.10a): an attacker one of these objects blocks ("blocked by ~"), or either relation; each read with the last known
  // combat of a side that left the battlefield (rules/filter.ts#blocks)
  if (f.blockingObject !== undefined && !refsOf(s, ctx, f.blockingObject).objects.some((h) => blocks(s, o, h.id))) return false;
  if (f.blockedByObject !== undefined && !refsOf(s, ctx, f.blockedByObject).objects.some((h) => blocks(s, h.id, o.id))) return false;
  if (f.blockingOrBlockedBy !== undefined && !refsOf(s, ctx, f.blockingOrBlockedBy).objects.some((h) => blocks(s, o, h.id) || blocks(s, h.id, o.id))) return false;
  // edh-j-114 (CR 702.22c, 702.22f): another attacking creature in the band of one of these objects
  if (f.bandedWith !== undefined && !refsOf(s, ctx, f.bandedWith).objects.some((h) => h.id !== o.id && bandOf(s, h.id).some((m) => m.id === o.id))) return false;
  if (f.self !== undefined && (ctx.sourceId === o.id) !== f.self) return false;
  if (f.other && ctx.sourceId === o.id) return false;
  // FAST5 T42 (CR 400.7, 603.10a): "another" excludes the object the ability is on even after it has moved: in "When this creature dies, return another target creature card
  // from your graveyard" the dead creature's card (the new object it became, `LastKnown.newId`) is the creature itself, not another one
  if (f.other && ctx.sourceId !== undefined) {
    const moved = s.lki[ctx.sourceId];
    if (moved !== undefined && (moved.newId === o.id || (moved.alsoBecame ?? []).includes(o.id))) return false;
  }
  // edh-next-86 (CR 400.7, 603.10a; Colfenor, the Last Yew, ruling 2020-11-10): with a filter on a statistic of the trigger's event subject ("with lesser toughness"), "other" also leaves out the
  // card the subject became (the creature whose death caused the trigger can't be returned by it)
  if (f.other && f.toughness !== undefined && typeof f.toughness.value === 'object' && f.toughness.value.q === 'stat' && f.toughness.value.of.ref === 'event') {
    for (const h of refsOf(s, ctx, { ref: 'event', role: 'subject' }).objects) {
      const moved = s.lki[h.id];
      if (h.id === o.id || (moved !== undefined && (moved.newId === o.id || (moved.alsoBecame ?? []).includes(o.id)))) return false;
    }
  }
  // FAST5 MX6: a FIXED reference names the object as it was when the effect was created (CR 603.7c, 400.7); judged against that object itself (`o` as it is,
  // or the look-back snapshot of a leaves-the-battlefield event, CR 603.10a), not only while it is still there: "when that land dies or is put into exile"
  // (earthbend, CR 701.66a) must see the land that left
  const isRefs = f.is === undefined ? [] : f.is.ref === 'fixed' ? f.is.objects : refsOf(s, ctx, f.is).objects;
  if (f.is !== undefined && !isRefs.some((h) => h.id === o.id && h.zone === o.zone)) return false;
  // edh-d-100 (CR 400.7, 400.7h, 603.7c; Havengul Lich): "When you cast it this turn": the spell one of these became by ONE move, the cast that put it on the stack (its last-known `newId`);
  // a card that moved again before (returned to a hand, then cast from there) is a new object the trigger does not follow (review finding)
  if (f.sameCardAs !== undefined) {
    const was = f.sameCardAs.ref === 'fixed' ? f.sameCardAs.objects : refsOf(s, ctx, f.sameCardAs).objects;
    // edh-k-32 (CR 400.7, 305.1; Apple of Eden: "whenever you play a land ... this way"): or the land one of these became by ONE move, the play that put it onto the battlefield
    if ((o.zone !== 'stack' && o.zone !== 'battlefield') || !was.some((h) => s.lki[h.id]?.newId === o.id)) return false;
  }
  if (f.attached !== undefined) {
    // CR 301.5, 303.4: attached to something, or something is attached to it.
    const attached = o.attachedTo !== undefined || s.zones.battlefield.some((id) => s.objects[id]?.attachedTo === o.id);
    if (attached !== f.attached) return false;
  }
  if (f.attachedToSource !== undefined) {
    const host = ctx.sourceId ? objectOrLki(s, ctx.sourceId)?.attachedTo : undefined; // "enchanted / equipped by the source" (CR 303.4, 301.5)
    if ((host === o.id) !== f.attachedToSource) return false;
  }
  if (f.attachedToObject !== undefined) {
    // FAST4 T22: attached to one of these objects (CR 301.5, 303.4); only a permanent is attached to anything
    const hostRefs = refsOf(s, ctx, f.attachedToObject).objects;
    const hosts = hostRefs.map((h) => h.id);
    // edh-g-9 (CR 603.10a, 608.2h, 301.5; Rhuk, Hexgold Nabber: "Whenever an equipped creature you control ... dies, ... attach all Equipment attached to that creature"): a host that has left the battlefield
    // has the permanents attached to it as it left (LastKnown.attached.ids); they are unattached by then (CR 704.5n) but are what "attached to that creature" names. A host still there is read as it is.
    const wasAttached = o.zone === 'battlefield' && hostRefs.some((h) => {
      if (s.objects[h.id]?.zone === 'battlefield') return false;
      const lk = s.lki[h.id] ?? Object.values(s.lki).find((l) => l.newId === h.id);
      return lk?.attached?.ids?.includes(o.id) === true;
    });
    if (!wasAttached && (o.zone !== 'battlefield' || o.attachedTo === undefined || !hosts.includes(o.attachedTo))) return false;
  }
  // edh-d-24 (CR 303.4a, 702.5a, 303.4g): an Aura whose enchant restriction accepts the one permanent the reference names (an Aura that enchants players, or whose restriction is not understood, never does)
  if (f.couldEnchant !== undefined) {
    // edh-f-27 (CR 608.2h, 603.10a; Auratouched Mage: "Otherwise, reveal the Aura card and put it into your hand"): a permanent that has left the battlefield is judged as it last existed there
    const hosts = refsOf(s, ctx, f.couldEnchant).objects.map((h) => objectOrLki(s, h.id));
    const host = hosts.length === 1 ? hosts[0] : undefined;
    if (host === undefined || couldEnchantCheck === undefined || !couldEnchantCheck(s, o, c, host)) return false; // (unset: rules/attachment.ts not loaded, fail closed)
  }
  // edh-e-53 (CR 701.3a-b, 303.4a, 303.4d): a permanent the one Aura the reference names could be attached to, other than the one it is attached to now (the Aura on the battlefield; an Aura that enchants
  // players, or whose restriction is not understood, matches nothing)
  if (f.auraMovesTo !== undefined) {
    const auras = refsOf(s, ctx, f.auraMovesTo).objects.map((h) => s.objects[h.id]);
    const aura = auras.length === 1 ? auras[0] : undefined;
    if (aura === undefined || aura.zone !== 'battlefield' || o.zone !== 'battlefield' || aura.attachedTo === o.id || couldEnchantCheck === undefined || !couldEnchantCheck(s, aura, charsOfObject(s, aura), o)) return false;
    // edhe145 (CR 701.3a-b, 109.4, 205.2; Simic Guildmage, Enchantment Alteration): and shares the controller / a card type with the permanent the Aura is attached to now (a player host shares nothing)
    if (f.auraMovesToSharing !== undefined) {
      const hostId = aura.attachedTo;
      const host = hostId === undefined ? undefined : s.objects[hostId];
      if (host === undefined || host.zone !== 'battlefield') return false;
      const hc = charsOfObject(s, host);
      const oc = charsOfObject(s, o);
      if (f.auraMovesToSharing.controller === true && hc.controller !== oc.controller) return false;
      const ts = f.auraMovesToSharing.cardTypes;
      if (ts !== undefined && !ts.some((t) => hc.types.includes(t) && oc.types.includes(t))) return false;
    }
  }
  // edh-j-383 (CR 303.4a, 303.4f, 702.5a; Infectious Rage): a battlefield permanent the one Aura the reference names could enchant, wherever that Aura is (a card in a graveyard is judged by its enchant restriction)
  if (f.enchantableBy !== undefined) {
    const auras = refsOf(s, ctx, f.enchantableBy).objects.map((h) => s.objects[h.id]);
    const aura = auras.length === 1 ? auras[0] : undefined;
    if (aura === undefined || o.zone !== 'battlefield' || aura.id === o.id || couldEnchantCheck === undefined || !couldEnchantCheck(s, aura, charsOfObject(s, aura), o)) return false;
  }
  // edh-j-162 (CR 701.3a-b, 303.4a, 608.2d; Fumble): a permanent every one of these objects could be attached to, none of them attached to it now
  if (f.attachableFromAll !== undefined) {
    const things = refsOf(s, ctx, f.attachableFromAll).objects.map((h) => s.objects[h.id]);
    if (things.length === 0 || o.zone !== 'battlefield' || canAttachCheck === undefined) return false;
    for (const t of things) if (t === undefined || t.zone !== 'battlefield' || t.attachedTo === o.id || !canAttachCheck(s, t, o)) return false;
  }
  // p2-damage-2 (CR 303.4, 702.5d): attached to a player the predicate names (an Aura with enchant player); an object attached to an object is not
  if (f.attachedToPlayer !== undefined) {
    const host = o.zone === 'battlefield' ? o.attachedTo : undefined;
    if (host === undefined || !s.players.some((p) => p.id === host) || !playerOk(s, ctx, f.attachedToPlayer, host as PlayerId)) return false;
  }
  if (f.saddledThisTurn !== undefined) {
    // FAST5X E3, CR 702.171c: a creature that saddled one of these permanents this turn (GameObject.saddledBy; a mount that left is read as it last existed)
    const mounts = refsOf(s, ctx, f.saddledThisTurn).objects.map((h) => objectOrLki(s, h.id));
    if (!mounts.some((m) => m?.saddledBy?.includes(o.id) === true)) return false;
  }
  if (f.crewedThisTurn !== undefined) {
    // r5-fxb (CR 702.122): a creature that crewed one of these Vehicles this turn (GameObject.crewedBy; a Vehicle that left is read as it last existed)
    const vehicles = refsOf(s, ctx, f.crewedThisTurn).objects.map((h) => objectOrLki(s, h.id));
    if (!vehicles.some((v) => v?.crewedBy?.includes(o.id) === true)) return false;
  }
  if (f.wasAttachedTo !== undefined) {
    // r5-fxb (CR 603.10a, 301.5): attached to one of these objects as it left the battlefield (LastKnown.attached.ids); only a permanent still on the battlefield
    // edh-j-402 (CR 400.7, 603.10a; Cass, Hand of Vengeance): an Aura that went to the graveyard with the host is a new object there; it is the one the old id's last known information
    // names (`LastKnown.newId`: the object it became on leaving, not one it became after later moves, CR 400.7), so a card of another zone is matched by the id it had on the battlefield
    const hosts = refsOf(s, ctx, f.wasAttachedTo).objects.map((h) => attachedAsItLeft(s, h.id));
    if (o.zone === 'battlefield' ? !hosts.some((ids) => ids.includes(o.id)) : !hosts.some((ids) => ids.some((old) => s.lki[old]?.newId === o.id))) return false;
  }
  // FAST4 T33: equipped (CR 301.5) and modified (CR 700.9), as statics/match.ts reads them
  if (f.equipped !== undefined && isEquipped(s, o) !== f.equipped) return false;
  // trek-9 (CR 301.5, 303.4): a permanent with this subtype is attached to it, as statics/match.ts reads it
  if (f.attachedWith !== undefined && !attachmentsOf(s, o).some((a) => a.chars.subtypes.includes(f.attachedWith!) && (f.attachedWithLegendary !== true || a.chars.supertypes.includes('Legendary')) && (f.attachedWithName === undefined || a.chars.names.includes(f.attachedWithName) /* edh-e-70 */) && !(f.attachedWithOther === true && a.object.id === ctx.sourceId)) /* edh-perms-16: "another" */) return false;
  if (f.modified !== undefined && isModified(s, o) !== f.modified) return false;
  // MX3, CR 701.54e: the Ring-bearer of a player the predicate names (only its controller can have it as Ring-bearer: core/ring-state.ts)
  if (f.ringBearer !== undefined) {
    const p = ringBearerPlayer(s, o, c.controller);
    if (p === undefined || !playerOk(s, ctx, f.ringBearer, p)) return false;
  }
  if (f.enchanted !== undefined && isEnchanted(s, o) !== f.enchanted) return false; // FAST5 T39, CR 303.4b
  // FAST5 T68, CR 303.4b: an Aura that the described player controls is attached to it
  if (f.enchantedBy !== undefined && !attachmentsOf(s, o).some((a) => a.chars.subtypes.includes('Aura') && playerOk(s, ctx, f.enchantedBy, a.chars.controller))) return false;
  // FAST5 T49, CR 716.1: an adventurer card has an Adventure, in any zone (a face of its definition with the Adventure subtype)
  // edh-c-104 (CR 708.2; Memory Theft, ruling 2019-10-04): a face-down object has no characteristics but the face-down ones, so it has no Adventure (and shows none to a chooser)
  if (f.adventure !== undefined && (o.faceDown !== true && s.defs[o.defId]?.faces.some((face) => face.subtypes.includes('Adventure')) === true) !== f.adventure) return false;
  if (f.counters !== undefined) {
    // FAST4 T27: kind 'any' is "a counter" of any kind ("a creature with a counter on it", CR 122.1): every counter on it counts
    const n = f.counters.kind === 'any' ? Object.values(o.counters).reduce((a, b) => a + b, 0) : Object.hasOwn(o.counters, f.counters.kind) ? o.counters[f.counters.kind]! : 0; // counter names are data
    if (f.counters.cmp ? !cmp(ctx, f.counters.cmp, n) : n < 1) return false;
  }

  // history (CR 603.4 style "this turn" facts)
  if (f.enteredThisTurn !== undefined && enteredThisTurn(s, o.id) !== f.enteredThisTurn) return false;
  if (f.enteredSinceYourLastTurn !== undefined && !enteredSinceYourLastTurn(s, o.id, ctx.you)) return false; // edh-e-27 (CR 400.7, 500.1)
  if (f.dealtDamageThisTurn !== undefined && dealtDamageThisTurn(s, o.id) !== f.dealtDamageThisTurn) return false;
  if (f.dealtExcessDamageThisTurn !== undefined && !dealtExcessDamageThisTurn(s, o.id)) return false; // edh-d-38 (CR 120.10)
  if (f.dealtNoncombatDamageThisTurn !== undefined && !dealtNoncombatDamageThisTurn(s, o.id)) return false; // edh-e-50 (CR 120.1, 510.2)
  // edh-e-50 (CR 302.6, 400.7): its controller has controlled it since before this turn began (`controlledSinceTurn` is the number of the turn its current control began in)
  if (f.controlledSinceTurnStart !== undefined && !(o.zone === 'battlefield' && o.controlledSinceTurn < s.turn.number)) return false;
  if (f.activatedThisTurn !== undefined && !(o.zone === 'battlefield' && (s.turnActivations[`activated:${o.id}`] ?? 0) > 0)) return false; // edh-b-16 (CR 602.2, 400.7; Cut Short)
  if (f.dealtDamageAsSourceThisTurn !== undefined && dealtDamageAsSourceThisTurn(s, o.id) !== f.dealtDamageAsSourceThisTurn) return false; // std-mkm (CR 120.1)
  if (f.dealtDamageToYouThisTurn !== undefined && !dealtDamageToPlayerThisTurn(s, o.id, ctx.you, f.dealtDamageToYouThisTurn === 'combat')) return false; // edh-players-9 (CR 120.1, 510.2)
  // edh-players-7 (CR 121.1, 400.7): a card in its owner's hand that the owner drew this turn (PlayerState.turnStats.drawn)
  // edh-b-27 (CR 121.1, 400.7; Jandor's Ring): the last card its owner drew this turn, while it is still that object in the hand
  if (f.lastDrawnThisTurn !== undefined) {
    const drawn = s.players.find((p) => p.id === o.owner)?.turnStats.drawn ?? [];
    if ((o.zone === 'hand' && drawn.length > 0 && drawn[drawn.length - 1] === o.id) !== f.lastDrawnThisTurn) return false;
  }
  if (f.drawnThisTurn !== undefined && (o.zone === 'hand' && s.players.find((p) => p.id === o.owner)?.turnStats.drawn?.includes(o.id) === true) !== f.drawnThisTurn) return false;
  if (f.putThereThisTurn !== undefined && putThereThisTurn(s, o, f.putThereFrom) !== f.putThereThisTurn) return false; // r3-choose (CR 400.7); r5-fxz: `putThereFrom`
  if (f.putThereThisCombat !== undefined && putThereThisCombat(s, o) !== f.putThereThisCombat) return false; // edh-next-116 (CR 400.7, 506.1)
  if (f.putThereFrom !== undefined && f.putThereThisTurn === undefined) return cannot('putThereFrom without putThereThisTurn');
  // std-rx12 (CR 122.6, 400.7): counters of that kind put on it this turn by "you"
  if (f.countersPutThisTurn !== undefined && !countersPutThisTurn(s, o.id, f.countersPutThisTurn.kind, ctx.you)) return false;
  if (f.dealtDamageByYourSourceThisTurn !== undefined && !dealtDamageBySourceOfThisTurn(s, o.id, ctx.you)) return false; // edh-c-48 (CR 120.1, 400.7)
  if (f.dealtDamageThisTurnBy !== undefined && !dealtDamageThisTurnByMatching(s, o.id, f.dealtDamageThisTurnBy, ctx.you)) return false; // edh-next-130 (CR 120.1, 400.7)
  // FAST3 T14: "dealt damage by ~ this turn": with no source there is no such damage (a filter read with no source never matches the true form)
  if (f.dealtDamageBySourceThisTurn !== undefined && (ctx.sourceId !== undefined && dealtDamageBySourceThisTurn(s, o.id, ctx.sourceId)) !== f.dealtDamageBySourceThisTurn) return false;
  // edh-j-396 (CR 120.1, 400.7, 700.4; Krovikan Vampire): "that died after being dealt damage by ~ this turn": a card in a graveyard whose permanent died this turn after damage from the source (with no source: never)
  if (f.diedAfterDamageBySourceThisTurn !== undefined && (ctx.sourceId !== undefined && diedAfterDamageBySourceThisTurn(s, o, [ctx.sourceId])) !== f.diedAfterDamageBySourceThisTurn) return false;
  // edh-j-395 (CR 120.1, 400.7; The Fallen): "dealt damage by ~ this game": with no source there is no such damage
  if (f.dealtDamageBySourceEver === true && !(ctx.sourceId !== undefined && dealtDamageBySourceEver(s, o.id, ctx.sourceId))) return false;
  // edh-h-60 (CR 120.1, 400.7; Brine Hag): "that dealt damage to it this turn": with no source there is no such damage
  if (f.dealtDamageToSourceThisTurn === true && !(ctx.sourceId !== undefined && dealtDamageToSourceThisTurn(s, o.id, ctx.sourceId))) return false;
  // edh-c-113 (CR 120.1, 301.5, 400.7; Unscythe, Killer of Kings): "dealt damage by equipped creature this turn": by the permanent the source is attached to (none: no such damage)
  if (f.dealtDamageByThisTurn !== undefined) { // edh-f-49 (CR 120.1, 400.7; Touch of Moonglove): by one of the objects the reference names, each as the object it is (CR 608.2h: also after it moved)
    const w = f.dealtDamageByThisTurn;
    const ids = w.ref === 'fixed' ? w.objects.map((h) => h.id) : w.ref === 'self' && ctx.sourceId !== undefined ? [ctx.sourceId] : refsOf(s, ctx, w).objects.map((h) => h.id);
    if (!ids.some((id) => dealtDamageBySourceThisTurn(s, o.id, id))) return false;
  }
  if (f.dealtDamageByAttachedThisTurn !== undefined) {
    const host = ctx.sourceId !== undefined ? objectOrLki(s, ctx.sourceId)?.attachedTo : undefined; // last known information when the Equipment left too (CR 603.10a)
    if (typeof host !== 'number' && typeof host !== 'string') return false;
    if (!dealtDamageBySourceThisTurn(s, o.id, host as ObjectId)) return false;
  }
  // Standard round 5, r5-trig (CR 702.122c): "a Vehicle crewed by ~ this turn": with no source nothing crewed it (as dealtDamageBySourceThisTurn)
  if (f.tappedToPayForSource === true && !(ctx.sourceId !== undefined && s.turnActivations[`costTapped:${ctx.sourceId}|${o.id}`] !== undefined)) return false; // edh-h-75 (CR 602.2b, 118.3; Vodalian War Machine)
  if (f.crewedBySourceThisTurn !== undefined && (ctx.sourceId !== undefined && crewedBySourceThisTurn(s, o.id, ctx.sourceId)) !== f.crewedBySourceThisTurn) return false;
  // Standard round 5, r5-trig (CR 601.2h, 400.7d): a permanent cast with mana spent on it (the cast record it kept from its spell; none: it was not cast)
  if (f.castWithMana !== undefined && (((o.zone === 'stack' && o.stack && o.kind !== 'ability' ? o.stack.costsPaid : o.cast?.costsPaid)?.manaSpent?.length ?? 0) > 0) !== f.castWithMana) return false;
  // Standard round 5, r5-trig (CR 603.6a, 400.7): entered the battlefield this turn from that zone, as this object (the history)
  if (f.enteredFrom !== undefined && !enteredFromThisTurn(s, o.id, f.enteredFrom)) return false;
  // edh-next-109 (CR 110.2, 400.7): entered the battlefield this turn under the control of the one who asks (the history's `enteredController`)
  if (f.enteredUnderYourControl !== undefined && enteredUnderControlOfThisTurn(s, o.id, ctx.you) !== f.enteredUnderYourControl) return false;
  // FAST5 T66: "whose controller was dealt combat damage by ~ this turn": with no source there is no such damage (as dealtDamageBySourceThisTurn)
  if (f.controllerDealtCombatDamageBySourceThisTurn !== undefined && (ctx.sourceId !== undefined && controllerDealtCombatDamageBySourceThisTurn(s, c.controller, ctx.sourceId)) !== f.controllerDealtCombatDamageBySourceThisTurn) return false;
  // edh-next-134 (CR 510.2, 120.1; Admiral Beckett Brass): its controller was dealt combat damage this turn by N or more different sources of a kind (as each dealt it)
  if (f.controllerDealtCombatDamageBy !== undefined && combatDamageSourcesToPlayerThisTurn(s, c.controller, f.controllerDealtCombatDamageBy.by, { you: ctx.you, ...(ctx.sourceId !== undefined ? { sourceId: ctx.sourceId } : {}) }) < f.controllerDealtCombatDamageBy.atLeast) return false;
  // edhe33 (CR 109.4; Seasinger): its controller (as it is now) controls a permanent of that description
  if (f.controllerControls !== undefined) {
    const who = c.controller;
    if (!findObjects(s, { ...f.controllerControls, zone: 'battlefield' }, { ...ctx, you: who }).some((x) => charsOfObject(s, x).controller === who)) return false;
  }
  // edh-g-5 (CR 109.4, 404.1; Lullmage's Domination): its controller (as it is now) has at least that many cards in their graveyard
  if (f.controllerGraveyardAtLeast !== undefined && (s.zones.graveyard[c.controller]?.length ?? 0) < f.controllerGraveyardAtLeast) return false;
  // edh-h-36 (CR 109.4; Sheltering Prayers): its controller (as it is now) controls at most N permanents of that description
  if (f.controllerControlsAtMost !== undefined) {
    const who = c.controller;
    if (findObjects(s, { ...f.controllerControlsAtMost.filter, zone: 'battlefield' }, { ...ctx, you: who }).filter((x) => charsOfObject(s, x).controller === who).length > f.controllerControlsAtMost.max) return false;
  }
  if (f.attackedThisTurn !== undefined && attackedThisTurn(s, o.id) !== f.attackedThisTurn) return false;
  if (f.attackedLastTurn === true && !attackedLastTurn(s, o.id)) return false; // edh-b-54 (CR 508.1, 500.1; Halls of Mist)
  if (f.attackedYouThisTurn !== undefined && !attackedPlayerThisTurn(s, o.id, ctx.you)) return false; // edh-e-147 (CR 508.1, 506.2)
  if (f.foughtThisTurn === true && !foughtThisTurn(s, o.id)) return false; // edh-next-139 (CR 701.14a)
  if (f.couldAttackThisTurn === true && !(s.turn.couldAttack ?? []).includes(o.id)) return false; // edhj120 (CR 508.1a-b)
  if (f.turnedFaceUpThisTurn === true && !turnedFaceUpThisTurn(s, o.id)) return false; // edh-f-24 (CR 701.40a, 708.8)
  if (f.blockedSinceLastUpkeep === true && !blockedSinceLastUpkeep(s, o.id, ctx.you)) return false; // edh-h-55 (CR 509.1, 500.1; Wiitigo)
  // edh-h-35 (CR 601.2a, 400.7d; Cycle of Life): "a creature you cast this turn": the spell this permanent was was cast this turn by `you` (the record kept from the spell)
  if (f.castThisTurnBy !== undefined && !(o.zone === 'battlefield' && o.cast !== undefined && o.cast.by === ctx.you && o.cast.turn === s.turn.number)) return false;
  if (f.startedTurnUntapped === true && !s.players.some((p) => p.turnStats.untappedAtTurnStart?.includes(o.id) === true)) return false; // edh-j-176 (CR 500.1, 302.6; Rasputin Dreamweaver)
  if (f.sameNameAsSpellCastThisTurn === true && (c.names.length !== 1 || !spellNamedCastThisTurn(s, c.names))) return false; // (a card with two names, a split or modal double-faced card, is judged by the half cast: not read, fail closed) // edh-j-176 (CR 601.2i, 201.2; Twinning Glass)
  if (f.blockedThisTurn !== undefined && blockedThisTurn(s, o.id) !== f.blockedThisTurn) return false;
  if (f.wasBlockedThisTurn !== undefined && wasBlockedThisTurn(s, o.id) !== f.wasBlockedThisTurn) return false; // edh-c-18
  if (f.blockedWithThisTurn !== undefined) { // edh-e-20 (CR 509.1g-h): a described creature is judged as it was when the pair formed (ruling 2023-06-16), anything else by the objects it names
    const bw = f.blockedWithThisTurn, w = bw.with;
    const other = w.ref === 'each' && 'filter' in w ? { filter: w.filter } : { ids: w.ref === 'fixed' ? w.objects.map((h) => h.id) /* CR 608.2h: the object as it last existed, even after it moved */ : w.ref === 'self' && ctx.sourceId !== undefined ? [ctx.sourceId] : refsOf(s, ctx, w).objects.map((h) => h.id) };
    if (!blockedWithThisTurn(s, o.id, bw.role, other, bw.combat === true, { you: ctx.you, ...(ctx.sourceId !== undefined ? { sourceId: ctx.sourceId } : {}) })) return false;
  }

  // stack objects
  if (f.stackKind !== undefined && !stackKindMatches(o, f.stackKind)) return false;
  if (f.canTargetOnly !== undefined && !canTargetOnlyOk(s, o, f.canTargetOnly)) return false; // edh-j-177 (CR 115.1, 601.2c)
  if (f.backupAbility === true && !(o.kind === 'ability' && o.zone === 'stack' && o.stack?.backup === true)) return false; // edh-j-15 (CR 702.165a)
  if (f.loyaltyAbility !== undefined && !(o.kind === 'ability' && o.zone === 'stack' && o.stack?.loyalty === true)) return false; // edhd36 (CR 606.2)
  // FAST5 T45, CR 113.7a, 608.2h: the source of the ability on the stack as it last existed ("from an artifact source")
  if (f.abilitySource !== undefined && !abilitySourceMatches(s, o, f.abilitySource, ctx)) return false;
  if (f.castFrom !== undefined && (o.stack?.castFrom ?? o.cast?.from) !== f.castFrom) return false;
  if (f.kicked !== undefined && (o.zone !== 'stack' || (o.stack?.costsPaid.kicked ?? 0) <= 0)) return false; // edh-next-13 (CR 702.33d): a kicked spell
  if (f.firstCast !== undefined && !firstCastOk(o, f.firstCast)) return false; // pc-exile-play-2 (CR 601.2i)
  if (f.castNthThisTurn !== undefined && !(o.zone === 'stack' && o.kind !== 'ability' && o.stack?.castOrdinal?.all === f.castNthThisTurn)) return false; // edh-e-17 (CR 601.2i): the Nth spell cast this turn by any player
  if (f.uncast === true && !(o.zone === 'stack' && o.kind !== 'ability' && o.stack?.castOrdinal === undefined)) return false; // edhd60 (CR 707.10, 707.12): put on the stack, never cast
  if (f.firstCastManaFrom !== undefined && !(o.zone === 'stack' && o.stack?.castOrdinal?.manaFrom?.[f.firstCastManaFrom] === 1)) return false; // edh-mana-keywords-12 (CR 601.2i, 106.3)
  if (f.manaSpentFrom !== undefined && !manaSpentFromOk(o, f.manaSpentFrom)) return false; // edh-next-143 (CR 601.2h, 106.3)
  if (f.firstCastOf !== undefined && !firstCastOfOk(s, o, f.firstCastOf)) return false; // edh-next-97 (CR 601.2i)
  if (f.targets !== undefined) {
    if (o.zone !== 'stack' || !o.stack) return false;
    const want = refsOf(s, ctx, f.targets); // CR 115.9b: a spell or ability "targets" what it has as a target
    if (!o.stack.targets.flat().some((t) => (t.kind === 'object' ? want.objects.some((h) => h.id === t.id) : want.players.includes(t.id)))) return false;
  }

  // FAST5 T45, CR 115.9c: "targets only X": the number of DIFFERENT objects and players chosen is one, and it is X (its current state, 115.9b)
  if (f.targetsOnly !== undefined) {
    if (o.zone !== 'stack' || !o.stack) return false;
    const chosen = o.stack.targets.flat();
    if (new Set(chosen.map((t) => `${t.kind}:${t.id}`)).size !== 1) return false;
    const want = refsOf(s, ctx, f.targetsOnly);
    const t = chosen[0]!;
    // edh-next-74 (CR 115.9c; Radiate): "a single permanent or player": the one target may be any player too
    // edh-j-605 (CR 115.9c, 102.2; Zevlor, Elturel Exile): "a single opponent or a single permanent an opponent controls": the one target may also be an opponent of the player asking
    if (!(t.kind === 'object' ? want.objects.some((h) => h.id === t.id) : (f.targetsOnlyPlayer === true || want.players.includes(t.id) || (f.targetsOnlyOpponent === true && t.id !== ctx.you && s.players.some((pl) => pl.id === t.id))))) return false;
  }
  // std-rx28, CR 115.9b, 608.2c: "those creatures" of "a spell that targets one or more creatures": an object one of whose targets this object is (the spell on the
  // stack, or as it last existed there once it has left: a countered or resolved spell still names what it targeted)
  if (f.targetedBy !== undefined) {
    const by = refsOf(s, ctx, f.targetedBy).objects.map((h) => objectOrLki(s, h.id));
    if (!by.some((x) => x?.stack !== undefined && x.stack.targets.flat().some((t) => t.kind === 'object' && t.id === o.id))) return false;
  }
  // edh-j-359, CR 115.9, 113.7a: "isn't the target of an ability from another creature named ~": no ability on the stack with such a source has this object among its targets
  if (f.notTargetedByAbilityOf !== undefined) {
    const sub = f.notTargetedByAbilityOf;
    const targeted = s.zones.stack.some((sid) => {
      const x = s.objects[sid];
      if (x?.kind !== 'ability' || x.stack?.sourceId === undefined || !x.stack.targets.flat().some((t) => t.kind === 'object' && t.id === o.id)) return false;
      const src = objectOrLki(s, x.stack.sourceId);
      return src !== undefined && test(s, src, sub, ctx, filterChars(s, src));
    });
    if (targeted) return false;
  }
  // FAST5 T45, CR 115.9a: "with a single target": the number of times anything was chosen when it was put on the stack
  if (f.targetCount !== undefined) {
    if (o.zone !== 'stack' || !o.stack) return false;
    if (!cmp(ctx, f.targetCount, o.stack.targets.flat().length)) return false;
  }

  // characteristics (always through the characteristics function, CR 109.3)
  if (f.name !== undefined && !c.names.includes(f.name) && !countsAsNamed(s, o, f.name, ctx)) return false;
  if (f.draftColors !== undefined) return false; // edh-k-1008 (CR 113.6n, 905.1): no color was chosen as a card was drafted
  if (f.nameNoted !== undefined) return false; // edh-k-1008 (CR 113.6n, 905.1): no game is a draft, so no name was noted
  if (f.nameOriginallyIn !== undefined && !hasOriginalName(c.names, f.nameOriginallyIn)) return false; // edh-j-114 (CR 206.3)
  if (f.notName !== undefined && c.names.includes(f.notName)) return false;
  if (f.nameless !== undefined && !c.names.some((n) => n !== '') !== f.nameless) return false; // r5-static: CR 201.2a, 708.2a
  if (f.types && !f.types.some((t) => (c.types as string[]).includes(t))) return false;
  if (f.allTypes && !f.allTypes.every((t) => (c.types as string[]).includes(t))) return false;
  if (f.notTypes && f.notTypes.some((t) => (c.types as string[]).includes(t))) return false;
  if (f.subtypes && !f.subtypes.some((t) => c.subtypes.includes(t))) return false;
  if (f.allSubtypes && !f.allSubtypes.every((t) => c.subtypes.includes(t))) return false; // std-rx32 (CR 205.3m)
  if (f.notSubtypes && f.notSubtypes.some((t) => c.subtypes.includes(t))) return false;
  if (f.supertypes && !f.supertypes.some((t) => (c.supertypes as string[]).includes(t))) return false;
  if (f.notSupertypes && f.notSupertypes.some((t) => (c.supertypes as string[]).includes(t))) return false;
  if (f.colors && !f.colors.some((x) => c.colors.includes(x))) return false;
  if (f.sharesColorWithLastCast === true && !lastCastColors(s).some((x) => c.colors.includes(x as never))) return false; // edh-j-323 (CR 105.4, 601.2i; Mana Maze)
  if (f.sharesColorWithActivationMana === true && !c.colors.some((x) => (ctx.env.qty({ q: 'colorsSpent', activation: true, among: [x] }) ?? 0) >= 1)) return false; // edhj388 (CR 105.4, 602.2b; Protective Sphere)
  if (f.costPayableByActivationMana === true && (c.manaCost === null || ctx.env.qty({ q: 'activationManaPays', cost: c.manaCost }) !== 1)) return false; // edh-j-675 (CR 202.1, 107.4, 602.2b; Illusionary Mask)
  if (f.notColors && f.notColors.some((x) => c.colors.includes(x))) return false;
  if (f.colorless !== undefined && (c.colors.length === 0) !== f.colorless) return false; // CR 105.2c
  if (f.multicolored !== undefined && (c.colors.length >= 2) !== f.multicolored) return false; // CR 105.2b
  if (f.monocolored !== undefined && (c.colors.length === 1) !== f.monocolored) return false; // CR 105.2a
  if (f.allColors !== undefined && (new Set(c.colors).size === 5) !== f.allColors) return false; // edh-d-51 (CR 105.1, 105.2): all five colors
  if (f.colorCount !== undefined && new Set(c.colors).size !== f.colorCount) return false; // edh-f-20 (CR 105.1, 105.2): exactly that many colors
  if (f.colorCountCmp !== undefined && !cmp(ctx, f.colorCountCmp, new Set(c.colors).size)) return false; // edh-j-354 (CR 105.1, 105.2; Evolving Door): a computed number of colors
  if (f.minCardTypes !== undefined && new Set(c.types).size < f.minCardTypes) return false; // edh-d-86 (CR 205.2a): at least that many card types
  if (f.keyword !== undefined && !([] as string[]).concat(f.keyword).some((k) => hasKeywordOrFamily(c, k) || hasKeywordOrFamily(c, k.toLowerCase()))) return false;
  if (f.notKeyword !== undefined && ([] as string[]).concat(f.notKeyword).some((k) => hasKeyword(c, k) || hasKeyword(c, k.toLowerCase()))) return false;
  if (f.hasAbility !== undefined && !hasAbilityOfKind(c, f.hasAbility)) return false;
  if (f.abilityTapCost === true && !hasTapCostAbility(c)) return false; // edh-perms-8: CR 602.1, 107.5
  if (f.abilityNotMana === true && !hasNonManaActivatedAbility(c)) return false; // edh-c-44: CR 602.1, 605.1a
  if (f.otherActivatedAbility === true && !hasTwoActivatedAbilities(c)) return false; // edh-j-442: CR 602.1, 605.1a
  if (f.abilityText !== undefined && !c.abilities.some(({ def }) => 'text' in def && sameAbilityText(def.text, f.abilityText!))) return false; // edh-j-512: CR 113.1, 113.3
  if (f.couldProduce !== undefined && !couldProduceColorless(c)) return false; // edh-e-152: CR 106.7, 605.1a
  if (f.power && !cmp(ctx, f.power, num(c.power))) return false;
  if (f.toughness && !cmp(ctx, f.toughness, num(c.toughness))) return false;
  // Standard round 4, r4-trig (CR 208.1): "with toughness greater than its power", the object's own two values (a noncreature with neither has neither)
  if (f.powerEqualsToughness === true) { const tp = num(c.toughness); const pp = num(c.power); if (tp === null || pp === null || tp !== pp) return false; } // edh-next-32 (CR 208.1)
  if (f.powerNotEqualToughness === true) { const tp = num(c.toughness); const pp = num(c.power); if (tp === null || pp === null || tp === pp) return false; } // edh-c-20 (CR 208.1)
  if (f.toughnessGreaterThanPower === true) { const tp = num(c.toughness); const pp = num(c.power); if (tp === null || pp === null || tp <= pp) return false; }
  // std-rx10 (CR 208.1): "with total power and toughness 5 or less", the sum of the object's own two values (an object without both has no total)
  if (f.totalPowerToughness !== undefined) { const tp = num(c.toughness); const pp = num(c.power); if (tp === null || pp === null || !cmp(ctx, f.totalPowerToughness, pp + tp)) return false; }
  // std-rx11 (CR 208.1, 613.4): "with power greater than its base power": its power now against its power after layer 7b (before 7c modifications and counters).
  // Only a permanent that is still on the battlefield: the base of an object that left is not recorded (last known information keeps the final values only).
  if (f.powerGreaterThanBase === true) {
    if (o.zone !== 'battlefield' || s.objects[o.id] !== o || ctx.chars !== undefined) cannot('the base power of an object that is not on the battlefield');
    const pp = num(c.power);
    const bp = num(charsThroughLayer7b(s).get(o.id)?.power);
    if (pp === null || bp === null || pp <= bp) return false;
  }
  // edh-d-93 (CR 208.1, 613.4, 603.10a, 608.2h; Jason Bright, Glowing Prophet): "its power was different from its base power": a permanent on the battlefield against its power after layer 7b now;
  // one that left the battlefield against the base power its last known information recorded (core/zones.ts); anything else can't be judged
  if (f.powerDiffersFromBase === true) {
    const pp = num(c.power);
    const bp: number | null = o.zone === 'battlefield' && s.objects[o.id] === o && ctx.chars === undefined ? num(charsThroughLayer7b(s).get(o.id)?.power)
      : s.objects[o.id] === undefined && s.lki[o.id]?.basePower !== undefined ? s.lki[o.id]!.basePower!
      : cannot('the base power of an object that is not on the battlefield');
    if (pp === null || bp === null || pp === bp) return false;
  }
  // edh-perms-11 (CR 208.1, 613.4a-b): "with base power or toughness 1": either base value (after layer 7b) meets the comparison; only a permanent still on the battlefield
  if (f.basePowerOrToughness !== undefined) {
    if (o.zone !== 'battlefield' || s.objects[o.id] !== o || ctx.chars !== undefined) cannot('the base power or toughness of an object that is not on the battlefield');
    const base = charsThroughLayer7b(s).get(o.id);
    if (!cmp(ctx, f.basePowerOrToughness, num(base?.power)) && !cmp(ctx, f.basePowerOrToughness, num(base?.toughness))) return false;
  }
  // edh-next-23 (CR 208.1, 613.4a-b): "with base power 1": the base power (after layer 7b) meets the comparison; only a permanent still on the battlefield
  if (f.basePower !== undefined) {
    if (o.zone !== 'battlefield' || s.objects[o.id] !== o || ctx.chars !== undefined) cannot('the base power of an object that is not on the battlefield');
    if (!cmp(ctx, f.basePower, num(charsThroughLayer7b(s).get(o.id)?.power))) return false;
  }
  // edh-next-19 (CR 208.1, 613.4b): "with base power and toughness 2/2": both base values (after layer 7b) equal the numbers; only a permanent still on the battlefield
  if (f.basePowerAndToughness !== undefined) {
    if (o.zone !== 'battlefield' || s.objects[o.id] !== o || ctx.chars !== undefined) cannot('the base power and toughness of an object that is not on the battlefield');
    const base = charsThroughLayer7b(s).get(o.id);
    if (num(base?.power) !== f.basePowerAndToughness.power || num(base?.toughness) !== f.basePowerAndToughness.toughness) return false;
  }
  // FAST5X E23 (CR 107.3, 202.1): "with {X} in its mana cost": the characteristics' mana cost (the face cast, for a spell) has a variable symbol X
  // Standard round 5, r5-trig (CR 107.4, 202.1): the mana symbols of a color in its mana cost (a hybrid symbol of that color counts, as devotion counts it)
  if (f.manaSymbols !== undefined && !cmp(ctx, f.manaSymbols.cmp, colorSymbolCount(c.manaCost, f.manaSymbols.color))) return false;
  if (f.manaCostHasPhyrexian !== undefined && (c.manaCost ?? []).some((m) => m.kind === 'phyrexian' || m.kind === 'hybridPhyrexian') !== f.manaCostHasPhyrexian) return false; // edh-m-5 (CR 107.4f, 202.1): a Phyrexian symbol in the printed cost ({H})
  if (f.manaCostHasX !== undefined && (c.manaCost ?? []).some((m) => m.kind === 'variable' && m.name === 'X') !== f.manaCostHasX) return false;
  // edh-zones-6 (CR 202.1, 202.1b): the printed mana cost is exactly one of the listed ones; no mana cost (a land) is none of them
  if (f.manaCostIs !== undefined && (c.manaCost === null || c.manaCost === undefined || !f.manaCostIs.includes(formatManaCost(c.manaCost)))) return false;
  if (f.manaValue) {
    const mv = o.zone === 'stack' && o.stack?.x !== undefined ? manaValue(c.manaCost, o.stack.x) : c.manaValue; // CR 202.3e: X is the announced value on the stack
    if (!cmp(ctx, f.manaValue, mv)) return false;
  }
  // edh-cast-12 (CR 202.3, 202.3e, 404.1): the object's mana value against the number of cards in its controller's (owner's) graveyard
  if (f.manaValueVsGraveyard !== undefined) {
    const mv = o.zone === 'stack' && o.stack?.x !== undefined ? manaValue(c.manaCost, o.stack.x) : c.manaValue;
    const gy = s.zones.graveyard[f.manaValueVsGraveyard.of === 'controller' ? o.controller : o.owner];
    if (gy === undefined || !compareNumbers(f.manaValueVsGraveyard.op, mv, gy.length)) return false;
  }
  // edh-next-32 (CR 201.2, 404.1; Dragonlord Kolaghan): the object's name is the name of a card in its controller's (owner's) graveyard
  if (f.nameInGraveyard !== undefined) {
    const gy = s.zones.graveyard[f.nameInGraveyard.of === 'controller' ? o.controller : o.owner];
    const names = c.names.filter((n) => n !== '');
    if (gy === undefined || names.length === 0 || !gy.some((id) => id !== o.id && s.objects[id] !== undefined && charsOfObject(s, s.objects[id]!).names.some((n) => names.includes(n)))) return false;
  }
  // edhn22 (CR 201.2, 702.47b, 608.2h; Minamo's Meddling): the name of a card spliced onto the named spell, the spell as it last was once it has left the stack
  if (f.nameOfSplicedOn !== undefined) {
    const spliced = refsOf(s, ctx, f.nameOfSplicedOn).objects.flatMap((h) => { const x = objectOrLki(s, h.id); return x?.kind === 'spellCopy' ? [] : (x?.stack?.splice ?? []).map((y) => y.name); }); // (a copy was not cast: no card was spliced onto it, CR 707.10)
    if (spliced.length === 0 || !c.names.some((n) => n !== '' && spliced.includes(n))) return false;
  }
  // edhn52 (CR 509.1h, 608.2h; Glyph of Reincarnation): the owner is who controlled the creature the last time it became blocked by the other this turn
  if (f.ownerControlledBlockedBy !== undefined) {
    const withFormer = (ids: readonly ObjectId[]): ObjectId[] => ids.flatMap((x) => [x, ...formerIds(s, x)]);
    const cs = withFormer(refsOf(s, ctx, f.ownerControlledBlockedBy.creature).objects.map((h) => h.id));
    const bys = withFormer(refsOf(s, ctx, f.ownerControlledBlockedBy.by).objects.map((h) => h.id));
    const last = [...s.history].reverse().find((e) => e.turn === s.turn.number && e.ev === 'blocks' && e.subject !== undefined && bys.includes(e.subject) && cs.includes(String(e.facts['attacker.id'])));
    if (last === undefined || last.facts['attacker.controller'] !== o.owner) return false;
  }
  if (f.couldProduceTypeOf !== undefined) { // edh-b-54 (CR 106.7; Mana Web ruling 2008-04-01): a type in common with what any mana ability of the named object could produce
    const mine = o.zone === 'battlefield' ? couldProduceReader?.(s, o) : undefined;
    if (mine === undefined || mine.size === 0) return false;
    // (review) CR 608.2h: a named land that has left the battlefield (sacrificed for the mana, bounced in response) is read as it last existed there
    const theirs = refsOf(s, ctx, f.couldProduceTypeOf).objects.flatMap((h) => {
      const now = s.objects[h.id];
      const last = s.lki[h.id]?.leftZone === 'battlefield' ? s.lki[h.id] : Object.values(s.lki).find((k) => k.newId === h.id && k.leftZone === 'battlefield'); // (the reference may name the card it became, CR 400.7)
      const x = now !== undefined && now.zone === 'battlefield' ? now : last?.object;
      return x !== undefined ? [...(couldProduceReader?.(s, x) ?? [])] : [];
    });
    if (!theirs.some((t) => mine.has(t))) return false;
  }
  if (f.couldProduceMana !== undefined && !(o.zone === 'battlefield' && couldProduceReader?.(s, o)?.has(f.couldProduceMana) === true)) return false; // edh-b-34 (CR 106.7)
  if (f.manaValueParity !== undefined && !manaValueParityMatches(o, { manaCost: c.manaCost, manaValue: o.zone === 'stack' && o.stack?.x !== undefined ? manaValue(c.manaCost, o.stack.x) : c.manaValue }, f.manaValueParity)) return false; // CR 202.3e
  if (f.sharesWith !== undefined) {
    const all0 = refsOf(s, ctx, f.sharesWith.with).objects;
    // edh-e-23 (CR 608.2h, 303.4; Crown of Fury): "the enchanted creature" that has left the battlefield since the ability was put on the stack (the Aura gone with it or sacrificed as a cost) is read as it last existed
    const lostHost = all0.length === 0 && f.sharesWith.with.ref === 'attachedTo' && ctx.sourceId !== undefined ? objectOrLki(s, ctx.sourceId)?.attachedTo : undefined;
    const all: ObjHandle[] = lostHost !== undefined && s.objects[lostHost]?.zone !== 'battlefield' && s.lki[lostHost]?.leftZone === 'battlefield' ? [{ id: lostHost, zone: s.objects[lostHost]?.zone ?? 'graveyard' }] : all0;
    const others = f.sharesWith.other === true ? all.filter((h) => h.id !== o.id) : all; // std-rx32: "another <set>" (CR 201.2)
    const q = f.sharesWith.quality;
    const among: unknown = f.sharesWith.among; // edh-g-11 (CR 205.2a): a list of card types, or a marker the parser failed to resolve (shares nothing)
    // edh-b-14 (CR 202.3e): a spell on the stack counts its X, on both sides of "the same mana value"
    const mvOn = (x: GameObject, ch: Chars): number => (x.zone === 'stack' && x.stack?.x !== undefined ? manaValue(ch.manaCost, x.stack.x) : ch.manaValue);
    // edh-next-72 (CR 608.2h, 603.10a, 111.7; Martyr's Bond ruling 2011-09-22): "it" is a permanent that left the battlefield as it last existed there (a token that ceased to exist, an animated artifact
    // that was a creature), not the card in the graveyard
    const shareInfo = (h: ObjHandle): ObjInfo | undefined => { if (f.sharesWith!.asNow === true) return infoFor(s, h); /* edh-h-8 (CR 400.7; Deicide): the object as it is now */ const l = s.lki[h.id] ?? Object.values(s.lki).find((x) => x.newId === h.id); return l !== undefined && l.leftZone === 'battlefield' && h.zone !== 'battlefield' ? { object: l.object, chars: l.object.kind === 'ability' ? null : (l.chars ?? charsOfObject(s, l.object)) } : infoFor(s, h); };
    const shares1 = (h: ObjHandle): boolean => { const i = shareInfo(h); return i?.chars ? (q === 'manaValue' ? mvOn(o, c) === mvOn(s.objects[h.id] ?? o, i.chars) : sharesQuality(q, c, i.chars, Array.isArray(among) ? among : among === undefined ? undefined : [])) : false; };
    // edh-next-145 (CR 205.3m, 608.2c; Cryptic Gateway): `each`, with every object of the set (none: no match)
    if (f.sharesWith.each === true ? others.length === 0 || !others.every(shares1) : !others.some(shares1)) return false;
  }
  if (f.creatureTypeChosenByOwner !== undefined) { // edh-f-15: the creature type this object's owner chose (CR 205.3m, 608.2d; Grave Sifter)
    const mine = ctx.choices?.get(f.creatureTypeChosenByOwner)?.byPlayer?.[o.owner];
    if (mine === undefined || !hasChosenQuality(mine, 'creatureType', c)) return false;
  }
  if (f.onlyColorChosenByController !== undefined) { // edh-players-17: exactly one color, the one this object's controller chose (CR 105.2a, 608.2d)
    const mine = ctx.choices?.get(f.onlyColorChosenByController)?.byPlayer?.[c.controller];
    if (mine === undefined || c.colors.length !== 1 || !hasChosenQuality(mine, 'color', c)) return false;
  }
  if (f.chosen !== undefined) {
    const src = ctx.sourceId ? objectOrLki(s, ctx.sourceId) : undefined;
    // std-costs-2 (CR 601.2b, 707.10): a creature type chosen for an additional cost, kept with the costs paid (a copy of the spell has it too)
    const paidType = src?.zone === 'stack' ? src.stack?.costsPaid.chosenTypes?.[f.chosen.link] : undefined;
    // CR 607.1: only the linked ability of the same object instance sees the choice; undefined matches nothing (CR 607.5a). edh-players-13 (CR 608.2d): when several
    // players chose for the link ("Each player chooses a creature type."), "a type chosen this way" is any of the values chosen
    const values = (ctx.choices?.get(f.chosen.link) ?? src?.links?.[f.chosen.link])?.values ?? (paidType === undefined ? [] : [paidType]);
    // edh-j-667 (CR 702.158, 607.2d; Space Beleren): "in the sector of your choice": the sector is kept on the object, not in its characteristics
    if (f.chosen.quality === 'sector') { if (!values.some((value) => o.chosen?.['sector'] === value)) return false; } else if (!(f.chosen.last === true ? values.slice(-1) : values).some((value) => hasChosenQuality(value, f.chosen!.quality, c))) return false; // edh-k-24: `last`, the latest value of a link that keeps earlier ones
  }
  return true;
}

/** Does `o` satisfy the filter? See the file comment for what "cannot be evaluated" means. */
/** edh-d-24: set by rules/attachment.ts (which imports this module, so this one can't import it): can the Aura `o` (characteristics `c`) enchant the permanent `host`? */
let couldEnchantCheck: ((s: GameState, o: GameObject, c: Chars, host: GameObject) => boolean) | undefined;
export function setCouldEnchantCheck(f: typeof couldEnchantCheck): void { couldEnchantCheck = f; }
let canAttachCheck: ((s: GameState, a: GameObject, host: GameObject) => boolean) | undefined;
export function setCanAttachCheck(f: typeof canAttachCheck): void { canAttachCheck = f; }

/**
 * edh-j-103 (CR 406.3, 406.3a, 607.2a; Scarlet Witch, Chaotic Avenger: "exile them face down. Then you may cast a Hero or noncreature spell from among cards exiled with Scarlet Witch"):
 * a card exiled face down has no characteristics for the other players, but the player whose ability exiled it (who looked at it, or may look at it) judges the cards "exiled
 * with" the object by what each card really is. A filter whose `is` names that link (`{ref:'linked'}`) reads such a card by its own characteristics.
 */
function linkedFaceDownExile(o: GameObject, f: ObjectFilter): boolean {
  const is = f.is as { ref?: string } | undefined;
  if (o.faceDown !== true || o.zone !== 'exile') return false;
  if (is?.ref === 'linked') return true;
  // edh-j-615 (CR 406.3, 122.1; The Dragon-Kami Reborn): the owner judges the cards they own in exile that have a counter of a kind (the counter is the link) by what each card really is
  return f.owner === 'you' && f.counters !== undefined;
}

export function matchesFilter(s: GameState, o: GameObject, f: ObjectFilter, ctx: FilterContext): boolean {
  if (ctx.chars === undefined && o.defId === HIDDEN_DEF && s.defs[o.defId] === undefined) return matchesBlank(s, o, f, ctx);
  try {
    if (ctx.chars === undefined && linkedFaceDownExile(o, f)) return test(s, o, f, ctx, charsOfObject(s, { ...o, faceDown: false }));
    return test(s, o, f, ctx, ctx.chars ?? filterChars(s, o));
  } catch (e) {
    if (e instanceof Unevaluable) return false;
    throw e;
  }
}

/**
 * A blank card of a player's view (CR 400.2: a hidden card the viewer may not see, `HIDDEN_DEF`, which has no definition): it matches a filter only on what
 * the viewer knows of it (its zone, owner, controller, status), and a filter that asks for any characteristic is not met, because none can be known.
 */
const UNKNOWN_CHARS = new Proxy({} as Chars, { get: () => { throw new Unevaluable('a hidden card has no known characteristics'); } });
function matchesBlank(s: GameState, o: GameObject, f: ObjectFilter, ctx: FilterContext): boolean {
  // each description of a set is judged alone, so one that cannot be judged does not hide another that is met, whatever their order
  if (f.anyOf !== undefined) {
    const { anyOf, ...rest } = f;
    return matchesBlank(s, o, rest, ctx) && anyOf.some((sub) => matchesBlank(s, o, sub, ctx));
  }
  try {
    return test(s, o, f, ctx, UNKNOWN_CHARS);
  } catch (e) {
    if (e instanceof Unevaluable) return false;
    if (e instanceof Error && e.message.includes(`"${HIDDEN_DEF}"`)) return false; // a part of the filter that reads the missing definition itself
    throw e;
  }
}

/**
 * Objects of the filter's zone (default: the battlefield) that match, in zone order. A phased-out permanent is treated as though it doesn't exist (CR 702.26b:
 * "draw a card for each creature you control" doesn't count it; WP14 INTERFACE CHANGE, review of WP14); no filter field mentions phasing.
 */
export function findObjects(s: GameState, f: ObjectFilter, ctx: FilterContext): GameObject[] {
  return holdStill(s, () => findIn(s, f, ctx)); // P1: a read of every object of a state it does not change, so the characteristics cache is checked once
}

/**
 * edh-perms-20 (CR 603.10a, 608.2h, 400.7; Hateful Eidolon, Scryfall ruling 2020-01-24): "an Aura you controlled that was attached to it" with every zone named is the permanents that
 * were attached to the host as it left the battlefield (`LastKnown.attached.ids`), each judged as it last existed there (its types, its controller then), whatever became of it since
 * (a graveyard, a hand, exile, a token that ceased to exist). One still on the battlefield is judged as it is.
 */
function wasAttachedLast(s: GameState, f: ObjectFilter, ctx: FilterContext): GameObject[] {
  const { wasAttachedTo, zone: _zone, ...rest } = f;
  const out: GameObject[] = [];
  const seen = new Set<ObjectId>();
  for (const h of refsOf(s, ctx, wasAttachedTo!).objects) {
    const live0 = s.objects[h.id];
    // edhe33 (Murderous Spoils, indestructible host): a host still on the battlefield has its permanents attached right now
    const nowAttached = live0 !== undefined && live0.zone === 'battlefield' ? s.zones.battlefield.filter((x) => s.objects[x]?.attachedTo === h.id) : [];
    const host = leftBattlefieldAs(s, h.id); // (a host that has left is named by any object it became)
    for (const id of [...nowAttached, ...(host?.attached?.ids ?? [])]) {
      if (seen.has(id)) continue;
      seen.add(id);
      const live = s.objects[id];
      const lk = s.lki[id];
      if (live !== undefined && live.zone === 'battlefield') { if (matchesFilter(s, live, { ...rest, zone: 'battlefield' }, ctx)) out.push(live); continue; }
      if (lk?.object === undefined || lk.leftZone !== 'battlefield') continue;
      if (matchesFilter(s, lk.object, { ...rest, zone: 'any' }, { ...ctx, ...(lk.chars ? { chars: lk.chars } : {}) })) out.push(lk.object);
    }
  }
  return out;
}

function findIn(s: GameState, f0: ObjectFilter, ctx: FilterContext): GameObject[] {
  // edh-next-130 (CR 400.1, 205.3m; Volo, Guide to Monsters: "a creature you control or a creature card in your graveyard"): a set of several descriptions (`anyOf`, no zone of its own) one
  // of which names another zone is looked for in each description's own zone (a description that names none is of the battlefield, as a whole filter with no zone is)
  const spread = f0.zone === undefined && f0.anyOf !== undefined && f0.anyOf.some((m) => m.zone !== undefined && m.zone !== 'battlefield');
  const f: ObjectFilter = spread ? { ...f0, anyOf: f0.anyOf!.map((m) => (m.zone === undefined ? { ...m, zone: 'battlefield' as const } : m)), zone: [...new Set(f0.anyOf!.flatMap((m) => ([] as (ZoneName | 'any')[]).concat(m.zone ?? 'battlefield')))] as ObjectFilter['zone'] } : f0;
  if (f.wasAttachedTo !== undefined && f.zone === 'any') return wasAttachedLast(s, f, ctx);
  const zones: (ZoneName | 'any')[] = f.zone === undefined ? ['battlefield'] : Array.isArray(f.zone) ? f.zone : [f.zone];
  const z = s.zones;
  const ids: ObjectId[] = [];
  const seen = new Set<ObjectId>();
  const add = (list: readonly ObjectId[]): void => {
    for (const id of list) if (!seen.has(id)) { seen.add(id); ids.push(id); }
  };
  for (const zone of zones) {
    if (zone === 'any') {
      add(z.battlefield);
      add(z.stack);
      add(z.exile);
      add(z.command); // CR 903.3, 408.1: a commander in the command zone is among "your commanders"
      for (const p of s.players) { add(z.hand[p.id] ?? []); add(z.graveyard[p.id] ?? []); }
    } else if (zone === 'battlefield' || zone === 'stack' || zone === 'exile' || zone === 'command') {
      add(z[zone]);
    } else {
      for (const p of s.players) add(z[zone][p.id] ?? []);
    }
  }
  const out: GameObject[] = [];
  for (const id of ids) {
    const o = s.objects[id];
    if (o === undefined) continue;
    const hidden = o.zone === 'battlefield' && o.phasedOut === true;
    if (f.phasedOut === true ? !hidden : hidden) continue; // edhj21 (CR 702.26b): only a filter that asks for phased-out permanents names them
    if (matchesFilter(s, o, { ...f, zone: 'any' }, ctx)) out.push(o);
  }
  return out;
}

/** pc-exile-play-2 (CR 601.2i, 707.10): the first spell its controller cast this turn, or from the zone it was cast from; a copy, an ability or a spell no longer on the stack never was. */
export function firstCastOk(o: { zone: string; stack?: { castOrdinal?: { turn: number; fromZone: number; notHand?: number } } | undefined }, which: 'turn' | 'turnFromZone' | 'turnNotHand'): boolean {
  const n = o.zone === 'stack' ? o.stack?.castOrdinal : undefined;
  return n !== undefined && (which === 'turn' ? n.turn : which === 'turnNotHand' ? n.notHand : n.fromZone) === 1;
}

