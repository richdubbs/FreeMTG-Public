/** @openmtg/engine public API. */
export * from './types/ids';
export * from './types/mana';
export * from './types/card';
export * from './types/ability';
export * from './types/automation';
export * from './types/state';
export * from './types/decisions';
export * from './types/actions';
export * from './types/events';
export * from './rng';
export { applyAction, replayedEvents, type ApplyResult, type ActionError } from './core/apply';
export { createGame, initialState, DEFAULT_STOPS, ConfigError, type GameConfig, type PlayerConfig } from './core/create';
export { stickerSheetOf, type StickerSheetConfig } from './cards/sticker-sheet'; // edh-j-738
// M11-0 (m11 design 4): the Commander variants and the pure readers of the Commander state
export { COMMANDER_VARIANTS, commanderOptions } from './core/commander';
export { commanderCastsOf, commanderDamageTo, commanderIdentity, commanderOfCard, commandersOf, commanderTax, isCommander, isCommanderGame } from './statics/commander';
// edh-e-85 (CR 704.5a, 104.3b): the smoke run's state check (cards/src/smoke/run.ts) asks whether a player at 0 life loses (Lich: "You don't lose the game for having 0 or less life")
export { losesForZeroLife } from './statics/hooks';
export { cantActAlone } from './statics/hooks';
// the computer: a creature that assigns combat damage equal to its toughness rather than its power (CR 510.1a; Felothar the Steadfast, Doran)
export { assignsCombatDamageAsToughness } from './statics/hooks';
export { attackTaxes, type CombatTax } from './statics/combat-tax';
// M12-1 (m12 design 4.2): the pure readers of a multiplayer game
export { isMultiplayer, placements, playersInGame, seatNeighbor, type Placement } from './core/multiplayer';
export { viewFor, canSee, lkiVisible, unaliasAction, HIDDEN_DEF, type GameView } from './core/view';
export { controllerOfPlayer, decidingPlayer, mayActAs, playersControlledBy, withDecider } from './core/player-control'; // std-control-3: controlling another player (CR 724)
export { exiledPermittedFor, exiledPermitTerms, type ExiledPermitTerms } from './statics/play-permits'; // the board's notice of the exiled cards a player may play (an impulse draw, CR 611.2c)
export { exiledPermitsFor, type ExiledPermit, type ExiledPermitUntil } from './statics/play-permits'; // the notice's wording: how long, and whether a land may be played
export { handRevealed, topCardRevealed } from './statics/play-permits'; // the board's words for a hand or a top card played revealed to every player (CR 402.3, 401.2)
export { graveyardWaits } from './core/graveyard-waits'; // the board's graveyard viewer: why a card with a way to be cast or used from there waits (CR 601.3, 602.5d)
export { exileWaits } from './core/graveyard-waits'; // the board's exile viewer: why a foretold, plotted, adventure or permitted card waits (CR 702.143a, 702.170d, 716.3d)
export { landsAllowed } from './actions/land'; // CR 305.2: how many lands a player may play this turn (the prompt counts the land plays left)
export { replay, GameSession, type ReplayResult } from './core/replay';
// Shortcuts INTERFACE CHANGE (additive; docs/design/shortcuts.md; CR 733): the bounds of a proposal and of the recorded actions of a turn, and the pure readers
// a client or a bot may use (the steps in words, what a view shows).
export { SHORTCUT_MAX_STEPS, SHORTCUT_MAX_TIMES, TURN_ACTIONS_KEPT, shortcutStepLabel, shortcutViewOf, type RecordedAction } from './core/shortcut';
// RPL-0 INTERFACE CHANGE (additive; replays design 13): the replay contracts. The open view and the view schema (core/view.ts), the event redaction shared
// by packages/net and the client (core/view-events.ts, moved from net game/redact.ts), checkpoint digests (core/digest.ts), view patches (core/view-patch.ts,
// moved from the parked milestone 13 branch) and the replay and bug report files (replay/*). All browser-safe.
export { openView, ENGINE_VIEW_SCHEMA, OLDEST_READ_VIEW_SCHEMA, readsViewSchema, adaptRecordedView } from './core/view';
export { waitingActivity } from './core/view';
export { viewCharsOf, withViewSummary, type ViewChars, type ViewCharsAbility } from './core/view-chars';
export { eventsFor, replayedEventsFor, hiddenActionInProgress, UNSEEN_ID, type EventsForOptions } from './core/view-events';
export { gameDigest, digestSummary, checkpointDue, CHECKPOINT_EVERY, DIGEST_VERSION } from './core/digest';
export { repeatSummary } from './core/digest';
export { diffViews, applyViewPatch, nextView, diffJson, applyPatch, jsonEqual, PatchError, PATCH_MAX_WORK, type PatchOp, type JsonPath, type ApplyPatchOptions } from './core/view-patch';
export * from './replay/index';
// RPL-0 (review): the shape check of an action from outside (packages/net's guest actions and a replay's log), moved from packages/net.
export { actionShapeProblem, unknownActionField, ACTION_BOUNDS, type ActionShapeOptions, type PlayerAction } from './core/action-shape';
// RPL-0 (review): the control-character rule of shown text (player names, titles), moved from packages/net, for the browser's game setup too.
export { cleanText, hasControl, CONTROL_CLASS } from './util/shown-text';
export { withOwnNameQuoted } from './util/own-name'; // a "~" inside a quoted ability read with the card's Oracle words (CR 201.5)
export { IllegalAction, IllegalAnswer, EngineBug } from './core/game';
export { manualSacrificeDenial } from './core/manual-sacrifice'; // the `sacrifice` adjustment of a by-hand step (CR 701.21a, 101.2)
export { chooseObjectsLimitHolds } from './core/validate'; // FAST5 T66: a bot's or a UI's choice keeps the total a chooseObjects decision limits
export { chooseObjectsTypesHold } from './core/validate'; // edh-d-85: ... and the card types a chooseObjects decision asks for among a nonempty set
export { groupTargetsHold, targetOptions } from './rules/targets'; // CR 115.1, 601.2c: a bot's or a UI's choice of targets keeps the rules on the whole set
export { compileCard, parseTypeLine, noAbilityCompiler, pipelineCompiler, defaultCompileSources, COMPILER_VERSION, type AbilityCompiler, type ParsedTypeLine } from './cards/compile';
export { legalActions, listLegalActions, isByHandKind, type LegalAction } from './core/legal';
export { castCostChange } from './actions/cast'; // the generic mana the cost changes in play add to a spell now (CR 601.2f), for a bot's plan
export { castCostSources } from './actions/cast'; // the permanents whose cost changes apply to a card in hand now (CR 601.2f), named on the card
export { castDenial } from './actions/cast'; // why a card in the hand can't be cast now (CR 601.3, 117.1a, 601.2h), for an app's explanation of a click
export { wayDenials, type WayDenial } from './core/legal'; // CR 118.9: the alternative ways to cast a card in the hand that can't be used now, with the reason
export { activationDenials, type AbilityDenial } from './actions/activate'; // why each activated ability of a permanent can't be activated now (CR 602.2, 602.5, 302.6), for an app's explanation of a click
export { handActivationDenials } from './actions/activate'; // why each ability of a card in the hand (cycling, channel, ninjutsu) can't be activated now (CR 602.5, 113.6)
export { turnFaceUpDenials, type TurnFaceUpDenial } from './core/special/turn-face-up'; // why a face-down permanent can't be turned face up now (CR 116.2b, 118.3, 708.7), for an app's explanation of a click
export { activationDenial } from './actions/activate'; // why an activated ability is not offered now (CR 602.5, 606.3, 606.4), for an app's explanation of a greyed ability
export { loyaltyCostNow } from './actions/activate'; // the loyalty a loyalty ability's cost puts on or removes now (CR 606.4, 601.2f), for an app's menu
export { abilityLabel } from './rules/ability-label'; // the words of an ability in a menu label
export { byHandAbilities, byHandUser, type ByHandKind, type ByHandInfo } from './rules/by-hand';
export { getChars, charsOfObject, faceChars, hasKeyword, hasType, isPermanentCard, type Chars, type PrintedAbility } from './rules/characteristics';
export { enumerateAbilities, activatedAbilities, findAbility, type AbilityInfo, type ActivatedInfo } from './rules/abilities';
export { manaSources, type ManaSource } from './rules/sources';
export { poolTypes, manaText } from './rules/mana';
export { parseManaAbilityLine, type AddManaStep } from './rules/mana-text';
export { isSummoningSick, summoningSickWhenWords } from './rules/timing';
export { splitSecondDenial } from './rules/timing';
export { ptNumbers } from './rules/characteristics';
// Review 2026-10-26, Finding 19: the client checks a view's characteristics cache once per view instead of once per card (packages/client board/model.ts).
export { readingStable } from './rules/characteristics';
export { baseChars } from './rules/base-chars';
export { parseKeywordLine, parseEnchant, parseLandwalk, AUTOMATED_KEYWORDS, SUBTYPE_QUALITY_WORDS, type KeywordLine } from './cards/keywords';
export { KEYWORD_RULES } from './cards/keyword-list';
export { parseQuality, hasQuality, qualityText } from './rules/quality';
export { dealDamage, settleLifelink, type DamageOptions, type LifelinkLedger } from './rules/damage';
export { destroy, addRegenerationShield, regenerationAvailable, regenerationShieldIndexes, type DestroyResult, type DestroyOptions } from './rules/destroy';
export { gainLife, loseLife, payLife, canPayLife, givePoison, changeLife } from './rules/life';
export { addPlayerRestriction, playerRestricted, type PlayerRestriction } from './rules/restrictions';
export { attackCandidates, blockCandidates, blocksDenial, attackDenial, blockDenial, attackableBy } from './rules/combat-rules';
// R1 (M6-7a) INTERFACE CHANGE: attack and block requirements (CR 508.1d, 509.1c): `requirementsFor` (design m6 3.9), the pure check `requirementsDenial` on a
// plan, and `obeyRequirements` for a client or bot (the search itself stays internal).
export { attackPlan, blockPlan, obeyRequirements, requirementsDenial, requirementsFor, type DeclarationPlan } from './rules/requirements';
export { landwalkApplies } from './keywords/hooks'; // the landwalk test is a keyword rule (CR 702.14c); the keyword provider owns it
export { attackerState, isAttacking, isBlocking, isBlocked, isUnblocked, removeFromCombat } from './rules/combat-state';
export { loseGame, winGame, drawGame, concedeGame, checkGameOver } from './core/sba';
export { createToken } from './core/zones';
// MX4 INTERFACE CHANGE (additive): the dungeon cards (CR 309) and the read-only questions about them, for views and tools
export { DUNGEONS, dungeonByName, dungeonOfObject, type Dungeon, type DungeonRoom } from './core/dungeon-data';
export { dungeonDef } from './core/dungeons';
export { cloneState, deepFreeze } from './util/clone';
export { hasProtectionFrom, canBeTargeted } from './rules/protection';

// ---- Milestone 5: the ability model, keyword library, parser, interpreter and rule hooks (design 5.3). The skeleton (WP0) exports every contract; the
// ---- work packages named in each file fill in the bodies without renaming anything here.
export type * from './model/api';
export {
  validateAbility, validateCardAbilities, lintAbility, capabilitiesOf, missingCapabilities, buildEngineCapabilities, ENGINE_CAPABILITIES,
  degradeAbility, degradeAbilities, classifyAbility, classifyCard, manualNodes, stripAbility, hydrateAbility, textHash, canonicalize,
} from './model';
export type * from './render/api';
export { renderAbility } from './render/render';
import { renderAbility as renderAbilityForViews } from './render/render';
import { setAbilityRenderer } from './core/view-chars';
setAbilityRenderer(renderAbilityForViews); // core/view-chars reads abilities through the renderer without importing render/ (design 5.4)
export { renderGate } from './render/gate';
export { normalizeForGate } from './render/equivalence';
export type * from './keywords/types';
export { keywordRegistry } from './keywords/registry';
export type * from './parser/types';
export { parseCard } from './parser/parse';
export { grammarVariants, releaseGrammarVariants } from './parser/chart';
export type * from './cards/pipeline';
export { compileCardV2, compileCardDetailed, overlayFace, LAYOUT_CAPS } from './cards/pipeline';
export { spansOf } from './cards/spans';
export { namedCardRefs } from './cards/named-refs'; // edh-k-38 (Garth One-Eye)
export { loadEntries, readCompiledEntry, unusableReason, hydrateEntryFace, type EntryProblem, type Unusable } from './cards/pack';
export { stubCardDef, imageSlots, tokenDefFor, markUnsanctioned, tokenVariantKey, oracleTokenVariantKeys, tokenBaseName, artSeriesNames, STUB_ID_PREFIX, UNSANCTIONED_REASON } from './cards/pool';
export { hookpoints, gameOf, type GameLike, type RuleHookProvider, type Hookpoints } from './rules/hookpoints';
export { evalCount } from './effects/eval';
export * from './tooling'; // WP25 INTERFACE CHANGE: the tooling surface for packages/cards (coverage, snapshots, mutation, smoke)
export type * from './effects/api';
export { OP_HANDLERS } from './effects/handlers';
export { OVERLOAD, overloadProgram } from './effects/overload';
export { castOptionsOf } from './actions/cast-options';
export type * from './triggers/api';
export type * from './statics/api';
export { LAYERS } from './statics/api';

// The default compiler (cards/compile.ts) classifies against the running engine's capability set; it is installed here, at the package entry point,
// because cards/compile.ts cannot import model/capabilities.ts without an import cycle (core/manual.ts compiles tokens through compileCard).
import { installEngineCapabilities as installCaps } from './cards/compile';
import { ENGINE_CAPABILITIES as ENGINE_CAPS } from './model';
installCaps(ENGINE_CAPS);
export { CREATURE_TYPES, hasEveryCreatureType } from './statics/subtypes'; // the client's type line of a permanent with every creature type (CR 702.73a, 205.3m)
export { manaRestrictionWords, poolAtStepEnd, type PoolAtStepEnd } from './statics/mana-pool'; // the board's mana pool: what empties as the step ends, and the words of a restriction (CR 106.4, 106.6)
export { staticGoadersOf } from './statics/rule-sources'; // the board's goaded marker: the players a static goad names ("equipped creature is goaded", CR 701.15a)
export { creatureSourcesOf, ptSourcesOf, type CreatureSource, type PtSource } from './rules/pt-sources'; // the board's card zoom: which permanents' static abilities raise a creature's power and toughness (CR 613.4c)
export { partyCreatureOf, partySize } from './statics/party';
export { untapPrevented } from './statics/hooks'; // the computer: whether its own untap step will untap a permanent (CR 502.3)
export { cantSearchLibraries } from './rules/cant'; // the computer: whether a "can't search libraries" effect stops it now (Leonin Arbiter, CR 701.23a)
