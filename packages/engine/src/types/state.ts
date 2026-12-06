/**
 * The complete game state. Plain JSON-serializable data: no classes, no functions,
 * no Maps. The engine never mutates a state it was given; it clones and returns a new one.
 */
import type { RngState } from '../rng';
import type { CardDef } from './card';
import type { Decision, DecisionAnswer } from './decisions';
import type { Action } from './actions';
import type { CardId, DefId, ObjectId, PlayerId } from './ids';
import type { Color, ManaCost, ManaType } from './mana';
import type { AbilityDef, AltCostDelay, CostDef, CounterSpec, Destination, Duration, EffectProgram, EffectStep, EventPattern, EventRole, FaceDownProfile, KeywordAbilityDef, LinkId, ManaRestriction, ManaSpentRider, ManaSpentTrigger, Modification, Name, ObjectFilter, StaticEffect, TargetSpec } from './ability';
import type { Chars } from '../rules/characteristics';

/** Zones (CR 400.1). Library, hand and graveyard are always the owner's (CR 400.3). */
export type ZoneKind = 'library' | 'hand' | 'battlefield' | 'graveyard' | 'stack' | 'exile' | 'command';
export const HIDDEN_ZONES: readonly ZoneKind[] = ['library', 'hand']; // CR 400.2

/**
 * trek-11 INTERFACE CHANGE (additive), CR 400.11, 601.2a: where a spell was cast from. A zone, or `'outside'`: the card came from outside the game (The Holodeck:
 * "play a permanent card you own from outside the game", `GameState.outside`), which is no zone (CR 400.11). A filter or event that names a zone ("cast from your hand",
 * "from exile") never matches it, while "from anywhere other than your hand" (`not` of a zone, `notFrom`) does: the spell was plainly not cast from the hand.
 * (A judgement the owner may revisit: Star Trek's rules text is not out yet.)
 */
/** And (edh-next-143 INTERFACE CHANGE, additive; CR 601.2a, Sen Triplets ruling 2020-08-07) `'otherHand'`, a spell cast from the hand of a player other than its caster: never "your hand" ("if you cast it from your hand" is false, "from anywhere other than your hand" is true). */
export type CastOrigin = ZoneKind | 'outside' | 'otherHand';

/**
 * trek-11 (CR 400.11, 601.2a): the origin of a spell cast from `o`: `'outside'` for the staging object of a card played from outside the game, else its zone.
 * edh-next-143 (CR 601.2a; Sen Triplets): with the player `by` who casts or plays it, a card in another player's hand is `'otherHand'` (never "your hand").
 */
export const castOriginOf = (o: { zone: ZoneKind; owner?: PlayerId; fromOutside?: true }, by?: PlayerId): CastOrigin => (o.fromOutside === true ? 'outside' : by !== undefined && o.zone === 'hand' && o.owner !== undefined && o.owner !== by ? 'otherHand' : o.zone);

/** Steps of a turn (CR 500.1). Main phases have no steps; we model them as steps for simplicity. */
export type Step =
  | 'untap' | 'upkeep' | 'draw' // beginning phase (CR 501)
  | 'main1' // precombat main phase (CR 505)
  | 'beginCombat' | 'declareAttackers' | 'declareBlockers' | 'combatDamage' | 'endCombat' // combat (CR 506)
  | 'main2' // postcombat main phase
  | 'end' | 'cleanup'; // ending phase (CR 512)

/** The steps of a turn before its end step in which a player gets priority (CR 117.3a, 502.4, 514.3a). */
export const BEFORE_END_STEPS: readonly Step[] = ['upkeep', 'draw', 'main1', 'beginCombat', 'declareAttackers', 'declareBlockers', 'combatDamage', 'endCombat', 'main2'];

export const STEP_ORDER: readonly Step[] = [
  'untap', 'upkeep', 'draw', 'main1', 'beginCombat', 'declareAttackers', 'declareBlockers',
  'combatDamage', 'endCombat', 'main2', 'end', 'cleanup',
];

export type Phase = 'beginning' | 'precombatMain' | 'combat' | 'postcombatMain' | 'ending';

/** WP15 ADDITION: a kind of phase, as effects that add phases name it ("after this main phase", CR 500.8; every main phase is a main phase, CR 505.1). */
export type PhaseKind = 'beginning' | 'main' | 'combat' | 'ending';

export function phaseOf(step: Step): Phase {
  switch (step) {
    case 'untap': case 'upkeep': case 'draw': return 'beginning';
    case 'main1': return 'precombatMain';
    case 'main2': return 'postcombatMain';
    case 'end': case 'cleanup': return 'ending';
    default: return 'combat';
  }
}

/** One unit of mana in a pool (CR 106.4), with what produced it. */
export interface ManaUnit {
  type: ManaType;
  /** Object that produced it (for snow, restrictions, "mana spent" tracking). */
  sourceId?: ObjectId;
  snow?: boolean;
  /** edh-j-351 INTERFACE CHANGE (additive), CR 107.3a, 601.2h (Soul Burn: "the amount of {B} spent on X"): set on a unit of `CostsPaid.manaSpent` that paid the X of a cost restricted by "Spend only ... mana on X" (rules/pay.ts#payMana). */
  forX?: true;
  /** Structured spending restriction, e.g. "Spend this mana only to cast creature spells." (design D8; enforced by payment, WP7). */
  restriction?: ManaRestriction;
  /** FAST5 MX6 (additive): firebending's mana (CR 702.189a): not lost as steps and phases end until the end of combat (core/steps.ts#endOfStepCleanup). */
  keep?: 'endOfCombat' | 'endOfTurn'; // std-mkm: 'endOfTurn', "until end of turn, you don't lose this mana" (kept until the cleanup step ends, CR 514.2, 500.5)
  /**
   * FAST5X E19 INTERFACE CHANGE (additive), CR 106.3: the subtypes its source had as it produced this mana (last known information: a Treasure sacrificed for
   * it is gone by the time the mana is spent), for "if mana from a Treasure was spent to cast it", "for each mana from a Cave spent to cast it". Absent when
   * the source had no subtypes (rules/mana.ts#addMana).
   */
  sourceSubtypes?: string[];
  /**
   * edh-cast-8 INTERFACE CHANGE (additive), CR 106.3, 205.2a, 601.2h: the card types its source had as this mana was spent to cast a spell (last known information when the
   * source left the battlefield to pay, none for a source that was not on the battlefield: actions/cast.ts stamps it on the units of `CostsPaid.manaSpent`, never on the units of a mana pool), for "if three or more mana from
   * creatures was spent to cast it" (Inga and Esika). Absent when the source had no card type (a mana unit with no source).
   */
  sourceTypes?: string[];
  /** std-mana-1 INTERFACE CHANGE (additive), CR 106.6: a rider on the spell this mana is spent on (`ManaSpentRider`; actions/cast.ts#applySpentRiders). */
  rider?: ManaSpentRider;
  /**
   * std-copy-3 INTERFACE CHANGE (additive), CR 106.6, 603.2: "When that mana is spent to cast <spells>, <do>" (`addMana.whenSpent`): the triggered ability this unit
   * carries, with the controller and the source of the ability that added it (actions/cast.ts#manaSpentTriggers puts it on the stack).
   */
  whenSpent?: ManaSpentTrigger & { controller: PlayerId; sourceId: ObjectId };
}

/** edh-j-302 (CR 123.1): the four kinds of sticker. */
export type StickerKind = 'name' | 'art' | 'ability' | 'powerToughness';

/**
 * edh-j-302 INTERFACE CHANGE (additive), CR 123.2c, 123.3a, 123.3c: one sticker a player has access to. `id` makes it distinct from every other (CR 123.3a); `kind` defaults to
 * a name sticker (edh-next-147); `text` is its words (a name sticker), the words that describe it (an art or ability sticker) or "P/T" (a power and toughness sticker);
 * `cost` is its ticket cost (CR 123.3c, absent: none); `power` and `toughness` are the printed values of a power and toughness sticker (CR 123.8); `abilities` are the
 * abilities an ability sticker gives (CR 123.7).
 */
export interface PlayerSticker {
  id: string;
  text: string;
  kind?: StickerKind;
  cost?: number;
  power?: number;
  toughness?: number;
  abilities?: AbilityDef[];
}

/** edh-j-302 (CR 123.7-123.9): an art, ability or power and toughness sticker on an object; `stamp` is the timestamp it was put on with (CR 613.7). */
export interface PlacedSticker {
  id: string;
  kind: Exclude<StickerKind, 'name'>;
  stamp: number;
  power?: number;
  toughness?: number;
  abilities?: AbilityDef[];
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  life: number; // CR 119
  poison: number; // CR 122.1f
  manaPool: ManaUnit[];
  landsPlayedThisTurn: number; // CR 305.2
  /** Number of the most recent turn of this player that has begun (CR 302.6 summoning sickness, CR 602.5a). */
  lastTurnStarted: number;
  /**
   * edh-next-135 INTERFACE CHANGE (additive), CR 500.1: the number of this player's turn before the one `lastTurnStarted` holds (core/turn.ts#beginNextTurn); read by the history scope
   * `sinceYourLastTurn` ("since your last turn" during your own turn). Absent before the player's second turn, so every earlier state and action log is unchanged.
   */
  previousTurnStarted?: number;
  /**
   * std-r9 INTERFACE CHANGE (additive): how many turns of this player have begun this game, extra turns included (CR 500.7) and skipped turns not (CR 500.11:
   * a skipped turn does not happen); counted as each turn begins (core/turn.ts#beginTurn). Read by the quantity `turnsBegun` ("You can't cast ~ during your
   * first, second, or third turns of the game"). Absent = 0, so every earlier state and action log is unchanged.
   */
  turnsBegun?: number;
  /**
   * trek-18 INTERFACE CHANGE (additive), CR 500.7: how many extra turns of this player have begun this game (counted as each extra turn begins, core/turn.ts#beginNextTurn); read by
   * the quantity `extraTurnsBegun` ("if you haven't begun an extra turn this game", H.M.S. Bounty). Absent = 0, so every earlier state and action log is unchanged.
   */
  extraTurnsBegun?: number;
  /**
   * CMD3 INTERFACE CHANGE (additive): the numbers of the turns of this player's last two upkeep steps that began, the latest last (core/turn.ts#beginStep);
   * read by the condition `controlledSinceUpkeep` (echo, CR 702.30a: "if this permanent came under your control since the beginning of your last upkeep").
   * Absent before the player's first upkeep.
   */
  upkeepTurns?: number[];
  /**
   * edh-h-55 INTERFACE CHANGE (additive), CR 500.1, 501.1 (Wiitigo): the lengths of `GameState.history` when this player's last two upkeep steps began, the latest last (core/turn.ts#beginStep, next
   * to `upkeepTurns`): the window of "since your last upkeep" is the history from that position on, so a second upkeep in the same turn (an additional beginning phase) starts a new window.
   */
  upkeepMarks?: number[];
  /** CR 704.5b: attempted to draw from an empty library since the last SBA check. */
  drewFromEmptyLibrary: boolean;
  hasLost: boolean;
  lostReason?: string;
  conceded: boolean;
  mulligans: number;
  keptHand: boolean;
  /** Per-player auto-pass / stop settings (Arena-style). */
  stops: StopSettings;
  /** Counters on players (energy, experience, ...). CR 122.1. */
  counters: Record<string, number>;
  /**
   * edh-next-147 INTERFACE CHANGE (additive, optional): the name stickers this player has access to (CR 123.2c: the stickers of the sticker sheets chosen as the game
   * began, core/create.ts from `PlayerConfig.stickerSheets`), each one distinct (CR 123.3a: `id`), its words `text`. Absent: the player plays without stickers.
   */
  stickers?: PlayerSticker[];
  /**
   * Life gained / lost this turn, spells cast this turn, etc. for conditions. FAST5X E20 INTERFACE CHANGE (additive): `manaSpentOnSpells`, the mana this player
   * spent this turn to cast spells (CR 700.14, expend; absent = 0; rules/crime.ts).
   * FAST5X E22 INTERFACE CHANGE (additive): `descended`, the permanent cards put into this player's graveyard from anywhere this turn (CR 700.11: "the number of
   * times you descended this turn"; core/zones.ts#moveObject counts them as they arrive, judged as cards in the graveyard, CR 110.4a). Absent = 0.
   * r4-mech INTERFACE CHANGE (additive): `coinFlips`, the instructions by which this player flipped one or more coins this turn (CR 705.1; "the first time you flip one
   * or more coins each turn", effects/handlers/game.ts#flipCoin). Absent = 0.
   */
  turnStats: {
    /** INTERFACE CHANGE (additive), CR 733.4: this player proposed a draw by loop this turn (core/draw-offer.ts; once a turn). Absent: not yet. */
    drawOffered?: boolean;
    /** edh-d-98 INTERFACE CHANGE (additive), CR 121.2, 614.1a: the draws proposed for this player this turn, replaced or not (effects/propose.ts#runPipeline): "the first time you would draw a card each turn". Absent: none. */
    drawsProposed?: number;
    /** edh-e-48 INTERFACE CHANGE (additive), CR 121.2, 504.1, 614.1a (Reed Richards, Smartest Man): the draws proposed this turn other than the draw step's first card (`drawsExceptDrawStep`), and whether that card was proposed (`drawStepProposed`). Absent: none. */
    drawsExceptDrawStep?: number; drawStepProposed?: boolean;
    /** edh-f-3 INTERFACE CHANGE (additive), CR 701.49: how many times this player ventured into the dungeon this turn (core/dungeons.ts#ventureIntoDungeon; "venture into Undercity" counts, CR 701.49d). Read by a `venture` limit (statics/hooks.ts#countFor). Absent = 0. */
    ventures?: number;
    lifeGained: number; lifeLost: number; spellsCast: number; cardsDrawn: number; damageDealtToOpponents?: number; descended?: number; manaSpentOnSpells?: number; coinFlips?: number;
    /** edhe34 INTERFACE CHANGE (additive), CR 706.2, 706.6: the dice this player rolled this turn (only kept rolls count: an ignored or rerolled-away die was never rolled; core/dice.ts#rollDice). Read by the dieRoll event's `nth` (triggers/normalize.ts): "whenever you roll your third die each turn". Absent = 0. */
    diceRolled?: number;
    /** r5-repl INTERFACE CHANGE (additive): `cardsDrawn` as this player's draw step began this turn (core/steps.ts); absent before it (CR 504.1). */
    drawStepFrom?: number;
    /** edh-d-49 INTERFACE CHANGE (additive), CR 706.2: the ids of the objects whose once-each-turn die-roll option (`rollAdjust`, `rollReroll` with `oncePerTurn`) this player used this turn (effects/roll-options.ts). */
    rollOptionsUsed?: ObjectId[];
    /** edh-j-377 INTERFACE CHANGE (additive), CR 706.2, 614.1a, 616.1 (Bamboozling Beeble: "The next time target player would roll one or more dice this turn, instead they roll that many dice plus one and you choose one of those rolls to ignore"): one entry for each armed use, in order, the player who chooses the roll to ignore; the next roll instruction of this player uses up the first (core/dice.ts#rollDice). Absent: none. */
    rollPlusOne?: PlayerId[];
    /** edh-next-19 INTERFACE CHANGE (additive), CR 119.1, 500.1: this player's life total as the turn began (core/turn.ts); read by the quantity `life` with `atTurnStart`. */
    lifeAtTurnStart?: number;
    /** edh-b-16 INTERFACE CHANGE (additive), CR 402.1, 500.1: the number of cards in this player's hand as the turn began (core/turn.ts); read by the quantity `zoneSize` with `atTurnStart`. */
    handAtTurnStart?: number;
    /** edh-b-29 INTERFACE CHANGE (additive), CR 500.1, 110.5: the number of untapped lands this player controlled as the turn began, before its untap step (core/turn.ts); read by the quantity `untappedLandsAtTurnStart`. */
    untappedLandsAtTurnStart?: number;
    /** edh-j-176 INTERFACE CHANGE (additive), CR 500.1, 302.6 (Rasputin Dreamweaver: "if Rasputin started the turn untapped"): the ids of the untapped permanents this player controlled as the turn began, before its untap step (core/turn.ts); read by the filter field `startedTurnUntapped`. */
    untappedAtTurnStart?: ObjectId[];
    /** pc-exile-play-2 INTERFACE CHANGE (additive), CR 601.2i: the spells this player cast this turn, by the zone each was cast from ("the first spell you cast from exile each turn"). */
    castFromCount?: Record<string, number>;
    /** edh-mana-keywords-12 INTERFACE CHANGE (additive), CR 601.2i, 106.3: the spells this player cast this turn that had mana spent from a source of each subtype ("the first spell you cast each turn that mana from a Treasure was spent to cast"). */
    castManaFromCount?: Record<string, number>;
    /** edh-players-7 INTERFACE CHANGE (additive), CR 121.1, 400.7: the cards this player drew this turn, by the id each has in the hand (core/zones.ts#drawCard); a card that left the hand is a new object and has another id. Read by the filter field `drawnThisTurn` (rules/filter.ts). */
    drawn?: ObjectId[];
    /** edh-d-3 INTERFACE CHANGE (additive), CR 702.69a, 700.4: the permanents (tokens too) put into a graveyard from the battlefield this turn, counted for the player who owns the graveyard (core/zones.ts#moveObject); gravestorm adds up every player's (`{q:'permanentsToGraveyardThisTurn'}`). Absent = 0. */
    permanentsToGraveyard?: number;
    /** edh-d-108 INTERFACE CHANGE (additive), CR 602.2, 113.6, 404.1 (Laboratory Drudge): the abilities this player activated this turn whose source was a card in a graveyard as it was
     * activated (actions/activate.ts); read with `castFromCount.graveyard` by the quantity `graveyardUsesThisTurn`. Absent: none. Mana abilities (activated without the stack) are not counted. */
    activatedFromGraveyard?: number;
    /** edh-j-404 INTERFACE CHANGE (additive), CR 106.12, 605.1a (Desolation: "each player who tapped a land for mana this turn"): set when a land's mana ability with {T} in its cost, activated by this player, added mana this turn (rules/mana.ts#addMana). Mana abilities are not kept in the history, so the fact is kept here. Absent: no. */
    tappedLandForMana?: true;
    /** edh-j-674 INTERFACE CHANGE (additive), CR 608.2d, 700.3 (The Celestial Toymaker): the ids of the spells and abilities controlled by this player that made a player guess or separate cards or permanents into piles this turn (effects/handlers/cards-reveal.ts#noteGroupedOrGuessed); read by the quantity `groupedOrGuessedThisTurn`. Absent: none. */
    groupedBy?: ObjectId[];
  };

  // ---- M11-0 ADDITIONS (m11 design 4.2; all optional and absent outside a Commander game, so every earlier state and action log is unchanged) ----
  /**
   * CR 903.3, 702.124b: the cards designated as this player's commander (one, or two with a partner ability), in the order the deck lists them. Present
   * only in a Commander game (`GameOptions.commander`). Public information: each starts face up in the command zone (CR 903.6, 103.2c).
   */
  commanders?: CommanderRec[];
  /**
   * CR 903.10a, 704.6c, 702.124d: the combat damage dealt to THIS player by each commander over the whole game, keyed by the commander's CardId (the
   * designation belongs to the card and survives zone changes, CR 903.3; an object id does not, CR 400.7). Absent until a commander deals combat damage
   * to this player; written from M11-1.
   */
  commanderDamage?: Record<CardId, number>;

  // ---- M12-1 ADDITION (m12 design 4.2; absent in every state of a two-player game, so every earlier state and action log is unchanged) ----
  /**
   * CR 104.5, 800.4a: set when the player left a multiplayer game that went on (written only by the leave procedure, M12-2; never in a two-player game, which
   * is over when a player loses, CR 104.2a). `hasLost` stays the flag every reader uses for "not in the game"; this records the leaving for the end screen
   * and the rules that need its order (CR 800.4i: information about the player is kept). `turn`: the turn number when they left. `order`: the number of the
   * elimination they left in, NOT a per-player counter: 1 for the first set of players to leave, 2 for the next set. Players who lose at the same time
   * (one state-based action check, one effect, one concession, the opponents of a player who wins with "wins the game", CR 104.2b, 104.4a; the leave
   * procedure runs once per such set, m12 design D8) share one `order`, so they share their finishing place (`placements`; milestone 13's results ledger
   * reads the same value). `reason`: how they lost (the `lostReason` text, or the concession, CR 104.3a); `rules`: the CR citations of that loss (the
   * rules the `playerLost` log line cites, e.g. CR 704.5a, 104.3a), for a loss code.
   */
  left?: { turn: number; order: number; reason: string; rules?: string[] };
  /**
   * CMP1 INTERFACE CHANGE (additive, optional; absent for a player without a companion, so every earlier state and action log is unchanged): the companion
   * this player revealed before the game began (CR 702.139a), a card they own outside the game (`GameState.outside`, CR 400.11). Public information: it is
   * revealed, so every view shows it and its definition (core/view.ts). `inHand`: the turn number in which the player took the companion special action and
   * put it into their hand (CR 116.2g: once per game; CR 702.139c: it stays in the game until the game ends); absent while it is still outside the game.
   */
  companion?: CompanionRec;
}

/** CMP1 (CR 702.139a, 116.2g): a player's revealed companion. */
export interface CompanionRec {
  defId: DefId;
  /** The turn in which the special action put it into its owner's hand (CR 116.2g: only once per game); absent until then. */
  inHand?: number;
}

/**
 * M12-1 (m12 design D1, D4, 4.1): the multiplayer options of a game that begins with more than two players (CR 800.1). Milestone 12 plays one variant:
 * Free-for-All (CR 806) with the attack multiple players option (CR 802; CR 806.2b requires exactly one attack option) and without the limited range of
 * influence option (CR 801 is not used: CR 806.2a, 903.2). core/create.ts#initialState refuses any other value.
 */
export interface MultiplayerOptions {
  /** CR 806: Free-for-All (the only multiplayer variant of milestone 12; Two-Headed Giant, CR 810, and the others are later milestones). */
  variant: 'freeForAll';
  /** CR 802, 806.2b, 903.2: attack multiple players (attack left / attack right, CR 803, are not offered). */
  attack: 'multiple';
}

/** M12-1 (m12 design 4.1): the most players a game can begin with (Free-for-All with 3 or 4 players; two-player games as before). */
export const MAX_PLAYERS = 4;

/** M11-0 (m11 design 4.2): the Commander variants a game can be (the format ids of packages/cards/src/formats/formats.ts that have commanders). */
export type CommanderVariant = 'commander' | 'duel' | 'brawl' | 'standardbrawl';

/**
 * M11-0 (m11 design 4.1): the rules of a Commander game that differ between the variants. `core/commander.ts#commanderOptions` gives each variant's
 * defaults. A game is a Commander game exactly when `GameOptions.commander` is present.
 */
export interface CommanderOptions {
  variant: CommanderVariant;
  /** CR 903.10a, 704.6c: a player dealt this much combat damage by the same commander loses; null: the rule is not used (Brawl, CR 903.12h). */
  damageLimit: number | null;
  /** CR 903.8: the additional generic mana per previous cast from the command zone ("commander tax"). */
  tax: number;
  /** CR 903.12g, 103.5c: the first mulligan a player takes is free (Brawl; a multiplayer game). */
  freeMulligan: boolean;
}

/** M11-0 (m11 design 4.2): one commander of a player (CR 903.3). */
export interface CommanderRec {
  /** The physical card (CR 903.3: the designation is an attribute of the card; a copy of it, a token or a spell copy is not a commander). */
  card: CardId;
  /** Its definition (the client's command zone panel and commander damage need it while the card is in a hidden zone; core/view-parts/commander.ts). */
  defId: DefId;
  /**
   * CR 903.8, 702.124d: how many times its owner has cast it from the command zone this game; the commander tax is `CommanderOptions.tax` times this
   * (core/commander.ts#commanderTax). Counted when the spell is cast (CR 601.2i), whatever happens to it afterwards. Written from M11-1.
   */
  casts: number;
  /**
   * CR 903.4, 903.4a: its color identity, established before the game began (from `CardDef.colorIdentity`, which the compiler copies from Scryfall's
   * `color_identity`, M11-4). null when the definition has none: a "commander's color identity" ability then resolves by hand (never a guess).
   */
  identity: Color[] | null;
  /**
   * edhj1 (CR 903.3, 113.6; Clara Oswald, Faceless One, The Prismatic Piper: "If ~ is your commander, choose a color before the game begins"): the color its owner chose before the game
   * began. The choice belongs to the card, not to one object of it (it survives zone changes, like the designation). Read by statics/mods.ts#chosenValues for the link "color".
   */
  colorChoice?: Color;
}

export interface StopSettings {
  /** Steps of this player's own turn where they want to receive priority even with nothing obvious to do. */
  ownTurn: Step[];
  /** Steps of the opponent's turn where they want to stop. */
  opponentTurn: Step[];
  /** If true, never auto-pass (CR-faithful "full control"). */
  fullControl: boolean;
  /**
   * AP1: the temporary "hold priority" toggle. While true the player gets every priority, also right after their own spell or
   * ability (CR 117.3c), like full control; the engine clears it when the turn ends (the next turn begins with it absent). Absent = off.
   */
  holdPriority?: boolean;
  /**
   * A mana ability whose cost sacrifices a permanent other than only its own source (Ashnod's Altar, Phyrexian Altar, Krark-Clan Ironworks) counts as
   * something to do for auto-pass (`core/legal.ts#hasPriorityActions`), although mana abilities otherwise never do (CR 605.3a). The computer's stops set it,
   * so it is asked when such a sacrifice could matter (in response to removal, a borrowed creature before it goes back). Absent = off.
   */
  manaOutlets?: boolean;
}

/** Information about a spell or ability on the stack (CR 405, 601, 602, 603). */
export interface StackInfo {
  kind: 'spell' | 'activated' | 'triggered';
  /** edh-k-42 INTERFACE CHANGE (additive), CR 724.1, 608.2 (Word of Command: "If the chosen card is cast as a spell, you control the player while that spell is resolving."): the player who controls this spell's controller while it resolves (core/resolve.ts#resolveTopOfStack). */
  controlCaster?: PlayerId;
  /** edh-k-42: the player who cast it and is the one controlled while it resolves (not whoever controls the spell by then). */
  controlOf?: PlayerId;
  /** edhd36 (CR 606.2): the activated ability is a loyalty ability (set as it is put on the stack, actions/activate.ts). */
  loyalty?: true;
  /** edh-j-15 (CR 702.165a): the triggered ability is the one a backup keyword made (set as it is put on the stack, triggers/stack.ts); read by the `backupAbility` filter field. */
  backup?: true;
  /** edh-j-35 (CR 702.43): the keyword that made a triggered ability on the stack (its definition's provenance, triggers/stack.ts); read as a counters proposal's `via` (effects/handlers/counters.ts) by `byKeywordAbility` replacements. */
  keywordId?: string;
  /** For abilities: the source object (CR 113.7) and its last known information. */
  sourceId?: ObjectId;
  sourceName?: string;
  /** Which ability of the source: face index + ability index in FaceDef.abilities, or a keyword/rule ability id. */
  abilityRef?: AbilityRef;
  /** For spells: which face was cast (split halves, adventures, MDFC back faces). */
  face?: number;
  /** Chosen modes (indices into ModeSpec.options), CR 700.2. */
  modes?: number[];
  /**
   * edh-h-20 INTERFACE CHANGE (additive), CR 700.2e, 601.7a, 608.2c (Misfortune: "An opponent chooses one --", "... each creature that player controls"): the opponent who chose the
   * modes of this spell or ability (`ModeSpec.chooser`), written by actions/announce.ts#chooseModes. While the object resolves, PlayerRef `anOpponent` is that player
   * (effects/refs.ts), so "that player" of a mode is the opponent who chose it; a copy keeps it with the modes (CR 707.10).
   */
  modeChooser?: PlayerId;
  /**
   * edh-next-69 INTERFACE CHANGE (additive), CR 702.47a-b, 707.10: the text of the cards spliced onto this spell as it was cast ("Splice onto Arcane {1}{R}"), in the order
   * chosen: a copy of their spell abilities, announced after the spell's own targets and played after the spell's own steps (effects/run.ts#spellPlan). A copy of the spell
   * has it too. Capability `feature:splice`.
   */
  splice?: { name: string; text: string; programs: EffectProgram[] }[];
  /** Chosen targets per TargetSpec (per chosen mode when modal), CR 601.2c. edh-d-83: with `for` on a per-player target (StackTargetChoice). */
  targets: StackTargetChoice[][];
  /** Value of X (CR 107.3). */
  x?: number;
  /** Optional/additional/alternative costs paid (kicker count, flashback, ...). */
  costsPaid: CostsPaid;
  /** For triggered abilities: the event that triggered it, with last known information of its participants (CR 603.2, 603.10). Replaces the old TriggerContext. */
  event?: EventContext;
  /** Announced division per target spec id (CR 601.2d), parallel to the chosen targets. */
  division?: Record<string, number[]>;
  /**
   * The ability itself, for abilities that do not come from the printed text of a living object: delayed and reflexive triggers, emblem and
   * granted abilities. It exists independently of its source (CR 113.7a).
   */
  inline?: AbilityDef;
  /** Copy of a spell (CR 707.10) — ceases to exist if it leaves the stack. */
  isCopy?: boolean;
  /** A card put onto the stack as a copy of a spell, not cast (CR 707.10; Ertai's Meddling): no cast record, no rider of a cast, but it is the card (not `isCopy`). */
  notCast?: true;
  /**
   * std-copy-6 INTERFACE CHANGE (additive), CR 603.3: of a triggered ability, the id of the pending trigger it was (PendingTrigger.id), so an ability that triggered
   * on its triggering ("copy that ability", the `abilityTriggered` event) finds it on the stack (effects/refs.ts).
   */
  pendingId?: string;
  /** edh-j-443 INTERFACE CHANGE (additive), CR 702.29a, 614.1a (Unpredictable Cyclone): of a cycling ability, the card that was cycled (as it is in the graveyard); the draw it causes names it (`Proposed` draw `cycled`). */
  cycled?: ObjectId;
  /** edhn78 INTERFACE CHANGE (additive), CR 715.2, 715.2d: a Saga's final chapter ability (PendingTrigger.finalChapter); read by the `finalChapterAbility` stack kind of an object filter. */
  finalChapter?: true;
  /** CR 715.2c: of a Saga's chapter ability, the chapter number this trigger is for (PendingTrigger.chapter): "I, II --" triggers once for each. */
  chapter?: number;
  /** CR 603.2d: of a triggered ability that triggered an additional time, the name of the permanent whose effect made it trigger again ("Panharmonicon"); copied from PendingTrigger.extraBy. */
  extraBy?: string;
  /** "Split second" and similar flags read from the spell when cast. */
  flags?: string[];
  /** Zone the card was cast from (aftermath: exile instead of leaving the stack, CR 702.127a); trek-11: or `'outside'`, from outside the game (CR 400.11). */
  castFrom?: CastOrigin;
  /** CR 601.2b, 601.2f: set only while the X to offer is worked out, before the targets are chosen: the number of targets a cost modifier counts (statics/costmods.ts). */
  plannedTargetCount?: number;
  /** pc-exile-play-2 INTERFACE CHANGE (additive), CR 601.2i: which spell this was among those its caster cast this turn (`turn`), and among those cast from the same zone (`fromZone`); 1 is the first. */
  castOrdinal?: { turn: number; /** edh-e-17: which spell this was among ALL spells cast this turn by every player (1 is the first) */ all?: number; fromZone: number; /** edh-next-114: which spell this was among those its caster cast this turn from a zone other than their hand (1 is the first; 0 for a spell cast from the hand itself) */ notHand?: number; /** edh-mana-keywords-12: for each subtype of a source of the mana spent on it, which spell this was among those with mana from such a source (1 is the first) */ manaFrom?: Record<string, number> };
  /** FAST4 T27 INTERFACE CHANGE (additive): the player who cast the spell (CR 601.2a), kept in the permanent's cast record (`GameObject.cast.by`). */
  caster?: PlayerId;
  /** std-rx22 INTERFACE CHANGE (additive): the spell's controller changed while it was on the stack (core/control.ts); copied to `GameObject.cast.controlLost`. */
  controlLost?: true;
  /**
   * FAST5X E17 INTERFACE CHANGE (additive): the "as you cast this spell" conditions of the spell, decided when it became cast (CR 601.2i), keyed by the JSON of
   * the condition (rules/resolutions.ts#castCheckKey). Read by `{cond:'asCast'}`.
   */
  castChecks?: Record<string, boolean>;
  /** edh-next-126 INTERFACE CHANGE (additive): the "as you cast this spell" numbers of the spell (`{q:'asCast'}`), decided when it became cast (CR 601.2i), keyed by the JSON of the value. */
  castValues?: Record<string, number>;
  /** A fused split spell: both halves were cast together (CR 702.102). */
  fused?: boolean;
  /**
   * FAST5X E6 INTERFACE CHANGE (additive): the alternative cost paid for this spell says "exile this card instead of putting it anywhere else any time it
   * would leave the stack" (harmonize, CR 702.180a; `AlternativeCostDef.exileOnLeave`). Recorded at the announcement (a granted harmonize keeps applying on
   * the stack, CR 400.7g).
   */
  exileOnLeave?: true;
  /**
   * FAST5X E2 INTERFACE CHANGE (additive): the delayed part of the alternative cost paid for this spell (warp, CR 702.185a; `AlternativeCostDef.delay`),
   * recorded at the announcement and copied with the spell (CR 707.10); core/resolve.ts creates the delayed triggered ability as the permanent enters.
   */
  altDelay?: AltCostDelay;
  /**
   * FAST5X E7 INTERFACE CHANGE (additive), CR 702.190b: the permanent this spell becomes enters tapped and attacking what the creature returned to pay its
   * sneak cost was attacking (`AlternativeCostDef.entersAttacking`), as that creature last existed on the battlefield (CR 608.2h): `defender` null when it
   * was attacking nothing (CR 506.4c) or no attacking creature was returned; then the permanent enters tapped but is never attacking (CR 508.4a). Recorded
   * after the payment (CR 601.2h) and copied with the spell (CR 707.10); core/resolve.ts applies it.
   */
  entersAttacking?: { defender: PlayerId | ObjectId | null; defendingPlayer: PlayerId | null };
  /**
   * C10 INTERFACE CHANGE (additive), CR 614.1c: the spell was cast with a permission that says "If you cast a spell this way, that artifact enters with a
   * finality counter on it" (`PermissionDef.entersWith`): the counters the permanent it becomes enters with, and the name of the permission's source for
   * the log. Recorded as the spell is cast (actions/cast.ts), applied by effects/rule-replacements/permit-enters.ts; a copy (CR 707.10) is not cast, so
   * it is ignored there.
   */
  permitEnters?: { counters: CounterSpec[]; source: string; /** std-freecast-2 (CR 614.1c, 205.1b): and the subtypes it has in addition to its other types (PermissionDef.entersSubtypes). */ subtypes?: string[]; /** edh-zones-22 (CR 614.1c): and the abilities it has (PermissionDef.entersAbilities). */ abilities?: AbilityDef[]; /** edh-next-68 (CR 614.1c): and it enters tapped (PermissionDef.entersTapped). */ tapped?: true };
  /**
   * r5-repl INTERFACE CHANGE (additive), CR 614.1a, 400.7: the spell was cast with a permission that says "If that spell would be put into a graveyard, exile
   * it instead" (`PermissionDef.graveyardInstead`): where it goes instead of a graveyard, and the name of the permission's source for the log. Recorded as
   * the spell is cast (actions/cast.ts; a "your graveyard" permission only when the caster owns it), applied by effects/rule-replacements/permit-graveyard.ts;
   * a copy (CR 707.10) is not cast, so it is ignored there.
   */
  permitGraveyardInstead?: { to: Destination; source: string; /** edh-j-102 (CR 608.2n; Soulfire Grand Master): the replacement applies only as the spell resolves, never when it is countered or fizzles. */ resolveOnly?: true };
  /**
   * edh-perms-4 INTERFACE CHANGE (additive), CR 601.3b, 603.7: the spell was cast at a time a sorcery could not have been cast, and only the flash permission of its own static ability
   * let it be (`PermissionDef.offTimingSacrifice`, Necromancy): as it resolves, the controller of the permanent it becomes sacrifices it at the beginning of the next cleanup step
   * (core/resolve.ts#offTimingSacrifice). Recorded as the spell is cast (actions/cast.ts); a copy of the spell was not cast (CR 707.10), so it never has it.
   */
  offTimingSacrifice?: true;
}

/** Where an ability on the stack or in a key comes from. `keyword` = generated by the keyword library, key `k:<face>:<index>:<n>`. */
export type AbilitySource = 'printed' | 'rule' | 'keyword' | 'granted' | 'delayed' | 'reflexive' | 'emblem'
  /** M6-0 (m6 design E5): keys `c:<effectId>:<face>:<index>` and `c:<effectId>:<face>:<index>:<n>`; carried inline on the stack (CR 113.7a). Used from M6-2. */
  | 'copied';

export interface AbilityRef {
  /** 'printed' = FaceDef.abilities[index]; 'rule' = a rule-generated ability (e.g. basic land mana). */
  source: AbilitySource;
  face: number;
  index: number;
  /** For rule/granted abilities: an identifier like "basicLand:G" or "equip". */
  key?: string;
}

export type TargetChoice = { kind: 'object'; id: ObjectId } | { kind: 'player'; id: PlayerId };
/**
 * edh-d-83 INTERFACE CHANGE (additive), CR 115.1, 601.2c, 608.2b (Guff Rewrites History; Blatant Thievery ruling 2004-10-04): a target as the stack stores it. `for`, on an object chosen
 * for a `perPlayer` / `perOpponent` spec ("for each player, choose target ... that player controls"), the player it was chosen for (its controller then; its owner for a card in a
 * graveyard), written by the announcement (actions/announce-targets.ts), never by an answer (a player answers with `TargetChoice`). As the spell resolves the object is an illegal
 * target once that player no longer controls (owns) it (effects/ctx.ts#checkAll). Absent everywhere else.
 */
export type StackTargetChoice = TargetChoice | { kind: 'object'; id: ObjectId; for: PlayerId };

export interface CostsPaid {
  kicked?: number;
  /** std-costs-1 (CR 601.2b): the number announced for each optional additional cost with `announceCount`, by its name (Quantity `costCount`). */
  counts?: Record<string, number>;
  alternative?: string; // "flashback", "evoke", "overload", ...
  additional?: string[];
  manaSpent?: ManaUnit[];
  /** edh-k-1013 INTERFACE CHANGE (additive), CR 702.132a, 601.2h (Yume, Chronicler of Valor): the other players who paid some of the generic mana of this spell with assist, in the order they helped. Read by `wasCast.assisted` and the player reference `assistant`. */
  assisted?: PlayerId[];
  /** Objects sacrificed/exiled/discarded as part of the cost (CR 400.7j: effects can find them). */
  costObjects?: ObjectId[];
  /**
   * FAST3 T18 ADDITION: the permanents sacrificed to pay the cost, by the ids they had ON THE BATTLEFIELD (keys of `GameState.lki`): "the sacrificed
   * creature's power" reads them as they last existed there (CR 608.2h, 701.21a; ObjRef `costSacrificed`).
   */
  sacrificed?: ObjectId[];
  /** T35 ADDITION: the permanents tapped to pay a `tapUntapped` cost (ObjRef `costTapped`, station CR 702.184a); they stay on the battlefield. */
  tapped?: ObjectId[];
  /** edh-j-415 ADDITION: the permanents untapped to pay an `untapTapped` cost (ObjRef `costUntapped`, CR 701.26b, 118.3); they stay on the battlefield. */
  untapped?: ObjectId[];
  /** edh-next-141 ADDITION: the permanents unattached to pay an `unattach` cost of another object than the source (ObjRef `costUnattached`, CR 701.3d, 118.3); they stay on the battlefield. */
  unattached?: ObjectId[];
  /** edh-j-513 ADDITION: the permanents the `unattach` cost parts let go of were attached to these (the host of each unattached permanent, CR 701.3d, 608.2h; ObjRef `costUnattachedFrom`). */
  unattachedFrom?: ObjectId[];
  /**
   * edh-d-89 ADDITION (optional, absent = none), CR 702.122b-c, 702.122e: the creatures tapped to pay the cost of THIS crew ability (the creatures it was "crewed by"); the ability's
   * `becomes crewed` event carries how many (`EventContext.crewers`, Mighty Servant of Leuk-o).
   */
  crewers?: ObjectId[];
  /**
   * edh-mana-keywords-8 INTERFACE CHANGE (additive), CR 702.51a, 702.51c: the creatures tapped to convoke this spell as it was cast ("each creature that convoked this spell",
   * ObjectFilter `convokedSpell`). Only the spell that was cast has them: a copy of it was not cast, so no creature convoked it (CR 707.10, 702.51c).
   */
  convoked?: ObjectId[];
  /**
   * FAST5X E7 ADDITION (additive): the permanents returned to their owner's hand to pay the cost, by the ids they had ON THE BATTLEFIELD (keys of
   * `GameState.lki`, CR 608.2h): sneak's "the creature that was returned" (CR 702.190b), web-slinging's "the returned creature" (CR 702.188a).
   */
  returned?: ObjectId[];
  /**
   * FAST5X E13 ADDITION (additive): the cards exiled to pay the cost, by the ids they have IN EXILE (CR 400.7j): `self`, the card the source became ("Exile
   * this permanent"; craft returns it transformed, CR 702.167a), and `others` (craft's materials: "the exiled cards used to craft it", CR 702.167c). Read by
   * ObjRef `costExiled`.
   */
  exiled?: { self?: ObjectId; others: ObjectId[] };
  /**
   * CLOUD C8 ADDITION (additive): the cards discarded to pay the cost, as handles of the cards the discard made of them (CR 400.7j: the effects of the spell or
   * ability the cost was paid for can find a card a cost moved to a public zone; normally the graveyard, exile when a replacement sent it there). A card a
   * replacement put into a hidden zone is the handle it had in the hand, which nothing can act on and which reads its last known information (CR 400.7,
   * 608.2h). Read by ObjRef `costDiscarded` ("the discarded card"). A copy keeps it (CR 707.10: its effects use the objects paid for the original).
   */
  discarded?: ObjHandle[];
  /** edh-j-328 (CR 701.17a, 400.7j): the cards milled for a `mill` part of the cost, as handles of the cards in the graveyard (ObjRef `costMilled`). */
  milled?: ObjHandle[];
  /** edh-j-409 (CR 118.3, 400.7j): the card a `moveCards` part of the cost put into its owner's graveyard, as a handle of the card in the graveyard (ObjRef `costMoved`). */
  moved?: ObjHandle[];
  lifePaid?: number;
  /** edh-d-49 INTERFACE CHANGE (additive), CR 706.2, 602.2b: the result of the die a `rollDie` cost part rolled (after modifiers); read by `{q:'dieResult'}` of the ability's effect. */
  rolled?: number;
  /** edh-top-2 INTERFACE CHANGE (additive), CR 107.4f, 702.150a: how many Phyrexian mana symbols of the cost were paid with life (compleated reads it as the permanent enters). */
  phyrexianLife?: number;
  /**
   * FAST5X E1 INTERFACE CHANGE (additive): the player chosen to pay an additional cost, by the cost's name (CR 702.174a: the opponent a gift is promised to,
   * read by PlayerRef `costChosen`). A copy keeps it (CR 707.10), and so does the permanent's cast record (CR 607.2i-j, 400.7d).
   */
  chosenPlayers?: Record<string, PlayerId>;
  /**
   * FAST5X E11 INTERFACE CHANGE (additive): what was beheld to pay the cost (CR 701.4a), as its characteristics were at that time (CR 701.4b: "if a [quality]
   * was beheld" reads them, whatever the card or permanent became later). A copy keeps it (CR 707.10), and so does the permanent's cast record.
   */
  beheld?: BeheldSnapshot[];
  /**
   * std-costs-2 INTERFACE CHANGE (additive): the objects chosen to pay a `chooseObject` cost part (CR 601.2b, 601.2h), with the zone each was in then ("the chosen
   * creature or card", Close Encounter). Read by ObjRef `costChosenObject`. A copy keeps it (CR 707.10), and so does the permanent's cast record.
   */
  chosenObjects?: ObjHandle[];
  /**
   * p2-refs-1 INTERFACE CHANGE (additive): the cards revealed from the hand to pay a `reveal` cost part of cards other than ~ (CR 601.2b, 701.20a), each with the zone it
   * was in then ("the revealed card's mana value", Disaster Radius). Read by ObjRef `costRevealed`. A copy keeps it (CR 707.10), and so does the permanent's cast record.
   */
  revealed?: ObjHandle[];
  /**
   * std-costs-2 INTERFACE CHANGE (additive): the creature type chosen as an additional cost with `chooseType` was announced, by its link (CR 601.2b, 607.2d). The spell
   * also remembers it in its `links`; a copy keeps this record (CR 707.10), which an ObjectFilter `chosen` of the copy reads (rules/filter.ts).
   */
  chosenTypes?: Record<string, string>;
  /**
   * edh-m-10 INTERFACE CHANGE (additive): the number chosen as an additional cost with `chooseNumber` was announced, by its link (CR 601.2b, 107.1; Liquid Fire). The spell also
   * remembers it in its `links`; a copy keeps this record (CR 707.10), which `{q:'chosenNumber', link}` of the copy reads (effects/eval.ts).
   */
  chosenNumbers?: Record<string, number>;
  /**
   * FAST5X E11 INTERFACE CHANGE (additive): objects a cost part moved that a linked ability of the permanent the spell becomes reads, by link id (CR 607.2q:
   * "behold a Goblin and exile it" ... "return the exiled card"), as handles of the objects in their new zone. core/resolve.ts puts them in that
   * permanent's link store; a spell that never becomes a permanent links nothing, and a copy drops them (it paid no cost, CR 607.2q, 707.10).
   */
  costLinks?: Record<string, ObjHandle[]>;
}

/** FAST5X E11: the characteristics of a beheld card or permanent at the time it was beheld (CR 701.4b). */
export interface BeheldSnapshot {
  types: string[];
  subtypes: string[];
  supertypes: string[];
  /**
   * std-rx28 INTERFACE CHANGE (additive): the card revealed from the hand or the permanent chosen, and where it was then ("the power of the creature you chose or
   * the card you revealed", Monstrous Emergence; CR 701.4a, 608.2h). Read by ObjRef `costBeheld`.
   */
  id?: ObjectId;
  zone?: 'hand' | 'battlefield';
}

/** An object reference that remembers where the object is expected to be (CR 400.7, 603.7c, 608.2b). */
export interface ObjHandle {
  id: ObjectId;
  /** Zone the object was in when the handle was made; a handle whose object is no longer there is stale (it is a new object). */
  zone: ZoneKind;
}

/** What a linked ability remembers about its source object (CR 607). Stored on the source object; fresh after any zone change (CR 400.7). */
export interface LinkValue {
  objects?: ObjHandle[];
  players?: PlayerId[];
  /** A chosen color, creature type, card name, number, ... as strings. */
  values?: string[];
  /**
   * std-combat-5 ADDITION (additive), CR 608.2d: a secret choice ("secretly choose Human, Merfolk, or Goblin"): the players who know the value. The client view of
   * every other player leaves `values` out (core/view.ts#hideSecretLinks) until a `revealChosen` cost reveals it (rules/pay-parts.ts deletes this field).
   */
  secret?: PlayerId[];
  /**
   * edh-players-13 ADDITION (additive), CR 608.2d: what each player chose when several players chose for one link ("Each player chooses a creature type.",
   * "Each opponent chooses fame or fortune."): the value (as in `values`) by chooser. Kept for the resolution that made the choice only (`cx.choices`). Read by the `chose` player reference ("each player who chose fame") and,
   * through `values`, by a filter of the chosen quality ("a type chosen this way").
   */
  byPlayer?: Record<PlayerId, string>;
  /**
   * edh-j-320 ADDITION (additive), CR 406.3, 607.2a (Shared Fate): the player an instruction named as the one who exiled each object of `objects` (the move step's `by`), kept with the link
   * so a static "cards they exiled with ~" permission is judged by that player (statics/play-permits.ts#ownOnlyOk) instead of by the card's owner.
   */
  exiledBy?: Record<ObjectId, PlayerId>;
}

export type RoleValue = { objects: ObjHandle[] } | { players: PlayerId[] };

/** Everything an effect may ask about the event that triggered it (replaces the loose TriggerContext of milestone 4). */
export interface EventContext {
  ev: EventPattern['ev'];
  roles: Partial<Record<EventRole, RoleValue>>;
  /** edh-m-4 (CR 702.24a, 106.1): of a `payCumulativeUpkeep` action, the mana that paid the cumulative upkeep, one letter per unit (W U B R G C); read by `{q:'upkeepManaPaid'}`. */
  paidMana?: string;
  /** "that much": damage dealt, life gained, cards drawn, counters put. */
  amount?: number;
  /** edh-d-49 INTERFACE CHANGE (additive), CR 706.2, 603.2c: of a `dieRoll` event (a batch: every die of the occurrence), the highest result; read by `{q:'dieResultHighest'}`. */
  dieHighest?: number;
  /** edh-j-674 INTERFACE CHANGE (additive), CR 506.2, 508.5 (The Celestial Toymaker: "Defending player chooses one of those piles"): of an `attacks` event of one attacker, the player it attacked (or whose planeswalker/battle it attacked) as declared, so the defending player is still known when the attacker has left combat before the trigger resolves. */
  defendingPlayer?: PlayerId;
  /** edhn63 INTERFACE CHANGE (additive), CR 122.1, 122.6, 603.2c: of a `counters` event (a batch: every counters event of the occurrence), the number of counters of each kind put or removed; read by `putCounters.ofEvent` ("the same number and kind of counters"). */
  counterKinds?: Record<string, number>;
  /** edh-top-15 INTERFACE CHANGE (additive), CR 120.10: of a `damage` event, the part of its amount that was excess damage (the single event or the sum of a batch); read by `{q:'eventExcess'}`. */
  excess?: number;
  /** edh-next-97 INTERFACE CHANGE (additive), CR 700.4: of a `zoneChange` batch from the battlefield, whether every object in it died (was put into a graveyard); read by `{cond:'eventDied'}`. */
  died?: boolean;
  /** edh-f-5 INTERFACE CHANGE (additive), CR 701.21a: of a `zoneChange` batch from the battlefield, whether every object in it was sacrificed (the zone change's cause); read by `{cond:'eventSacrificed'}`. */
  sacrificed?: boolean;
  /**
   * edh-d-89 INTERFACE CHANGE (additive), CR 702.122e: of a `becomes crewed` event, how many creatures were tapped to pay the cost of the crew ability that resolved (`CostsPaid.crewers`); read by
   * `{cond:'eventCrewers'}`. Absent for any other event.
   */
  crewers?: number;
  /** edh-j-9 INTERFACE CHANGE (additive), CR 123.1: of a `putSticker` action event, the kind of the sticker put; read by `{cond:'eventSticker'}`. Absent for any other event. */
  sticker?: StickerKind;
  /** edh-h-10 INTERFACE CHANGE (additive), CR 701.30c: of a `clash` action event, whether its actor won that clash; read by `{cond:'eventClashWon'}`. Absent for any other event. */
  clashWon?: boolean;
  /** CR 701.9c: the event is a discard of a card put into a hidden zone without being revealed (triggers/normalize.ts `hidden`): its characteristics are undefined. */
  hiddenDiscard?: true;
  /** pc-tokens-2 INTERFACE CHANGE (additive): of a `createToken` event being replaced, the definition id of the token (`createToken.exceptReplaced` skips a step that would make that very token). */
  token?: string;
  /** INTEGRATION ADDITION (W1): of a `cast` event, the spells cast this turn by all players before that spell (CR 702.40a); read by `{q:'spellsBefore'}` (storm). */
  spellsBefore?: number;
  /** FAST5X E9 INTERFACE CHANGE (additive): of a `cast` event, the amount of mana spent to cast that spell (CR 601.2h); read by `{q:'spellManaSpent'}` (increment, CR 702.191a). */
  manaSpent?: number;
  /** Standard round 3, r3-trig INTERFACE CHANGE (additive): of a `cast` event, the number of modes chosen for that spell as it was cast (CR 601.2b, 700.2); read by `{q:'modesChosen'}`. */
  modesChosen?: number;
  /** Standard round 3, r3-trig INTERFACE CHANGE (additive): of an `activate` event of a loyalty ability, the loyalty counters its cost removed (CR 606.4); read by `{q:'loyaltyRemoved'}`. */
  loyaltyRemoved?: number;
  /** T38 INTERFACE CHANGE (additive): of an `activate` event of a mana ability (CR 605.1a), the mana that activation produced (CR 106.3); read by `ManaProduction` `eventProduced` ("one mana of any type that land produced"). */
  produced?: ManaType[];
  /**
   * FAST5X E19 INTERFACE CHANGE (additive): of a `cast` event, how many of the mana spent to cast that spell came from a source with each subtype, as it
   * produced the mana (CR 106.3; ManaUnit.sourceSubtypes): "if mana from a Treasure was spent to cast it". Absent when none did.
   */
  manaFrom?: Record<string, number>;
  /**
   * CLOUD std-dft INTERFACE CHANGE (additive): of a `cycle` action, the X announced for the cycling cost (CR 107.3a, 702.29a). The cycled card's own "when you
   * cycle ~" ability takes it as its X when it is put on the stack (triggers/stack.ts): "Cycling {X}{G}{G}" / "When you cycle this card, destroy up to one target
   * artifact or enchantment with mana value X".
   */
  x?: number;
  /**
   * M12F INTERFACE CHANGE (additive): of a `votesFinished` action event (CR 701.38a), every voter's votes in the order cast (the `votesFinished` GameEvent);
   * absent when the vote was resolved by hand. Read by the `voters` player reference ("each opponent who voted for a choice you voted for").
   */
  ballots?: { voter: PlayerId; votes: string[] }[];
  /** Snapshots taken before the event for look-back events (CR 603.10). */
  before: Record<ObjectId, LastKnown>;
}

/** A game object (CR 109): card, token, copy of a spell, ability on the stack, or emblem. */
export interface GameObject {
  id: ObjectId;
  kind: 'card' | 'token' | 'spellCopy' | 'ability' | 'emblem';
  /** edh-m-24 (CR 514.2, 611.2b; Guardian Angel's payment): an emblem-like object that lasts until the end of the turn; the cleanup step removes it (core/steps.ts). */
  endsWithTurn?: true;
  /** Physical card this object represents (cards only). */
  cardId?: CardId;
  defId: DefId;
  owner: PlayerId;
  /**
   * Who controls it (CR 108.4). MX2 INTERFACE CHANGE: on the battlefield and the stack this is the controller AFTER layer 2 (CR 613.1b), kept in step with the
   * control-changing effects by core/control.ts#syncControl, so every call-site that reads it (attackers, blockers, activations, the untap step, the legend
   * rule, ...) sees the current controller. The controller the layers start from is `baseController` when it differs.
   */
  controller: PlayerId;
  /**
   * MX2 ADDITION: the controller before any control-changing effect (what it entered under, CR 110.2), present only while a layer-2 effect gives it another
   * controller (core/control.ts). Layer 2 starts from `baseController ?? controller` (statics/layers.ts). Gone with the object (CR 400.7).
   */
  baseController?: PlayerId;
  zone: ZoneKind;
  /** CR 613.7: timestamp, updated when the object enters a zone or changes control etc. */
  timestamp: number;

  // Permanent status (CR 110.5)
  tapped: boolean;
  flipped: boolean;
  faceDown: boolean;
  phasedOut: boolean;
  /** CR 702.26g: this permanent phased out directly (by an effect or its own phasing), not with the permanent it is attached to; it phases in by itself (rules/phasing.ts). */
  phasedOutDirectly?: true;
  /** edh-next-132 INTERFACE CHANGE (additive), CR 601.2f, 707.12 (God-Eternal Kefnet: "That copy costs {2} less to cast"): a copy of a card created to be cast with a reduction of its own cost; read by statics/costmods.ts#costModsFor as it is cast. */
  castReduce?: ManaCost;
  /** edh-e-115 INTERFACE CHANGE (additive), CR 112.2a, 707.12, 601.2a (Reversal of Fortune): a copy of a card created in the hand of another player (it sits there, so its `owner` is that player while it does): the spell it becomes when cast is owned by its caster (actions/cast.ts). */
  ownedByCaster?: true;
  /** Face currently up for double-faced/split/flip handling (0 = front). */
  face: number;
  /** Turn number this object came under its controller's control (CR 302.6 summoning sickness). */
  controlledSinceTurn: number;

  counters: Record<string, number>;
  /**
   * edh-next-147 INTERFACE CHANGE (additive, optional): the name stickers on this object, in timestamp order (CR 123.1, 123.6c): each one's id among its owner's
   * stickers (`PlayerState.stickers`, CR 123.3a), its words and its position (`at`, the number of words of the name before it when it was put, CR 123.6b-c). Kept as the
   * object moves to a public zone, gone in a hidden one (CR 123.5, core/zones.ts#moveObject). Its words are added to the name (statics/stickers.ts#withNameStickers).
   */
  nameStickers?: { id: string; text: string; at: number }[];
  /**
   * edh-j-302 INTERFACE CHANGE (additive, optional): the art, ability and power and toughness stickers on this object, in timestamp order (CR 123.1, 123.7, 123.8, 123.9): each
   * one's id among its owner's stickers (`PlayerState.stickers`, CR 123.3a), its kind, the values copied from the sticker (the abilities it grants, its power and toughness) and
   * the timestamp it was put on with (CR 613.7: the effect of an ability or power and toughness sticker). Kept as the object moves to a public zone, gone in a hidden one
   * (CR 123.5, core/zones.ts#moveObject). Their effects are statics/stickers.ts#stickerEffects.
   */
  kindStickers?: PlacedSticker[];
  /**
   * r4-fxb INTERFACE CHANGE (additive): the timestamp of the latest keyword counter of each kind put on this object (CR 122.1b, 613.7c: a counter's effect has
   * the timestamp of when it was put on), written by rules/counters.ts#addCounters, read by statics/live.ts#counterEffects: a flying counter put on after a
   * "loses all abilities" effect began still gives flying. Absent = every keyword counter takes the object's own timestamp (as before).
   */
  counterStamps?: Record<string, number>;
  damage: number; // marked damage (CR 120.3e)
  /** edh-n-12 (CR 120.3e, 704.5g; Ogre Enforcer): the damage marked on this object by each source (the source object's id; `?` when the source is gone), cleared whenever the marked damage is removed. */
  damageFrom?: Record<string, number>;
  /** CR 704.5h: dealt damage by a source with deathtouch since the last SBA check. */
  deathtouchDamaged: boolean;
  /** The object (or player, for "Enchant player") this Aura / Equipment / Fortification is attached to (CR 301.5, 303.4, 301.5a). */
  attachedTo?: ObjectId | PlayerId;
  /**
   * edh-top-2 INTERFACE CHANGE (additive), CR 702.95b, 702.95d-e: the creature this one is paired with (soulbond); both creatures name each other, a creature has at most one.
   * Set by the `pair` op (effects/handlers/pair.ts), cleared by the state-based check of core/sba-objects.ts when the pair no longer holds (702.95e); a new object after any
   * zone change has none (CR 400.7).
   */
  pairedWith?: ObjectId;
  /** edh-top-2, CR 702.95e: the player who controlled both creatures when they were paired; another player gaining control of either one ends the pair. */
  pairedBy?: PlayerId;
  /** CR 310.9: the player who protects this battle (it can be attacked by that player's opponents). */
  protector?: PlayerId;
  /** Choices made as it entered ("As ~ enters, choose a color"). */
  chosen?: Record<string, unknown>;
  /** Players allowed to see this object while it is in a hidden zone (revealed/looked at). */
  revealedTo?: PlayerId[];
  /**
   * Additive (optional): the card was revealed to every player at once (CR 701.20a), not only looked at by each (CR 701.20e): its name is public, so a log line
   * may name it to a spectator too (core/view.ts#seenPublicly). Set by core/zones.ts#showCards; gone with the object, like `revealedTo`.
   */
  revealedPublic?: true;
  /**
   * Additive (optional): the players of `revealedTo` for whom this card in a hand is only remembered, from a look or a reveal that has finished (CR 701.20a,
   * 701.20e): they still see it in the view, but it no longer tells them which card the owner chooses or moves from that hand (core/view.ts#knowsCard), and
   * the card is not public any more. Set by core/zones.ts#endLooksTogether as a spell or ability finishes resolving; a new look or reveal removes the players
   * it shows the card to (core/zones.ts#showCards); gone with the object.
   */
  seenEarlier?: PlayerId[];
  /**
   * Additive (optional): a library card looked at together with other cards of that library by one instruction ("look at the top four cards", a search;
   * CR 701.20e, 701.23a): the players who looked (and any who looked at it alone afterwards). Only they can tell which of these cards is which as they
   * move: not a player who saw it on top through a permission (CR 401.5) or in an earlier look (core/view.ts#knowsCard). Set by core/zones.ts#showCards;
   * gone with the object, and cleared when the spell or ability finishes resolving (core/zones.ts#endLooksTogether).
   */
  lookedTogether?: PlayerId[];
  /**
   * edh-j-420 INTERFACE CHANGE (additive), CR 400.2, 402.3, 305.1, 601.3 (Firestorm Phoenix: "Until that player's next turn, that player plays with that card revealed in their hand and can't
   * play it."): the player whose next turn ends this hold. While set, the card in a hand is revealed to every player (core/view.ts#canSee) and can be neither cast nor played as a land
   * (statics/hooks.ts canCast, canPlayLand). Written by the `holdRevealed` op (effects/handlers/edh-j-420.ts), cleared as that player's next turn begins (core/turn.ts) and by any zone
   * change (a new object, CR 400.7).
   */
  revealHold?: PlayerId;
  /**
   * edh-j-664 INTERFACE CHANGE (additive), CR 706.2 (Centaur of Attention: "store those results on it"): the die results noted on this permanent (the die's number of sides and its result), in the order they were stored. Written by the `rollStore`
   * and `rerollStored` ops (effects/handlers/edh-j-664.ts), read by the quantity `storedDiceSame`. A new object (any zone change, CR 400.7) has none.
   */
  storedDice?: { sides: number; result: number }[];
  /** CR 607 link store of THIS object instance (a new object after any zone change, CR 400.7). Redacted like `chosen` for hidden objects. */
  links?: Record<LinkId, LinkValue>;
  /**
   * edh-next-137 ADDITION (additive), CR 114.2, 607.2a (Tibalt, Cosmic Impostor): an emblem whose abilities read the links of the permanent that made it ("You may play cards
   * exiled with ~"): a link this emblem does not hold itself is read from that object (its last known links once it has left, CR 400.7). Written by core/emblems.ts#createEmblem only.
   */
  linksFrom?: ObjectId;
  /** Kept from the spell that became this permanent (CR 400.7d, 607.2i): costs paid, X, alternative cost, zone cast from. */
  // FAST4 T27 INTERFACE CHANGE (additive): `by`, the player who cast the spell (CR 601.2a; "if you cast it": Condition `wasCast.by`)
  // std-rx22 INTERFACE CHANGE (additive): `controlLost`, the permanent's controller changed at least once since it entered (core/control.ts), so the caster has not
  // controlled it without a break (Condition `wasCast.kept`, suspend's haste, CR 702.62a)
  cast?: { costsPaid: CostsPaid; x?: number; /** absent on a copy (`copy`): it was not cast from anywhere */ from?: CastOrigin; via?: string; turn: number; /** CR 707.10: the permanent a copy of a spell became: it keeps the costs paid, kicker, alternative costs and X of the spell copied, but it was not cast (no `from`, `by`, `nth`, no mana spent) */ copy?: true; by?: PlayerId; controlLost?: true; /** edh-d-111 (CR 601.2i): which spell this was among those its caster cast that turn (1 is the first; `StackInfo.castOrdinal.turn`) */ nth?: number; /** edh-next-37 (CR 601.2i, 603.4): the answers of the "as you cast" conditions of its triggered abilities, copied from `StackInfo.castChecks` */ castChecks?: Record<string, boolean> };
  /**
   * trek-11 INTERFACE CHANGE (additive), CR 400.11b, 601.2a, 305.1: set ONLY on the staging object of a card a player plays from outside the game (core/zones.ts#stageFromOutside):
   * a card they own outside the game (`GameState.outside`) becomes this object, in its owner's hand, for the length of ONE special action (`playOutside`,
   * core/special/play-outside.ts), whose checks (actions/cast.ts#castCheck, actions/land.ts#landCheck) then read it as a card cast or played from no zone and move it to the
   * stack or the battlefield (the new object has no marker). It exists in no published state: a refused or cancelled action leaves the state it began with.
   */
  fromOutside?: true;

  /** Present while on the stack. */
  stack?: StackInfo;
  /** For tokens and other objects without a printed card: the definition lives in state.defs[defId]. */

  // ---- M6-0 ADDITIONS (m6 design 2.2; all optional, absent in every M5 state; util/clone.ts#cloneObject copies each) ----
  /**
   * CR 708.6, 702.37, 702.168, 701.40, 701.58: what made it face down and its profile. Present iff `faceDown` AND the object is on the battlefield or the
   * stack (a card exiled face down has no characteristics and no profile, CR 406.3a, 110.5d). The state holds the true method; views of other players show
   * 'megamorph' as 'morph' (CR 702.37b-c). Written from M6-3.
   */
  faceDownInfo?: FaceDownInfo;
  /** CR 702.37f, 702.168e: X chosen when the turn-face-up special action was taken; other abilities of the permanent read it (`q: 'faceUpX'`). */
  faceUpX?: number;
  /** edh-j-301 (CR 502.3, 400.7; Undiscovered Paradise): the player during whose next untap step this permanent returns to its owner's hand as that player untaps (effects/handlers/zones-status.ts#returnAtNextUntap; core/steps.ts). */
  returnAtUntapOf?: string;
  /** CR 719.3b, 719.2a: cast prototyped (copiable: CR 719.3c-d). */
  prototyped?: boolean;
  /**
   * std-ry7 INTERFACE CHANGE (additive), CR 702.103b, 702.103f: cast for its bestow cost, a bestowed Aura spell, and the permanent it becomes while it stays
   * attached (rules/base-parts/bestow.ts gives it the Aura's characteristics); it ends when the Aura becomes unattached or a new object is made (CR 400.7).
   */
  bestowed?: boolean;
  /** CR 717.2b: Class level designation (absent = level 1, CR 717.2d). Not copiable. */
  classLevel?: number;
  /** CR 720.3b solved, CR 723.3a prepared: designations of a permanent; they end when it leaves the battlefield. */
  solved?: boolean;
  /** Cloud r3-mech INTERFACE CHANGE (additive), CR 701.64: the harnessed designation of a permanent (effects/handlers/levels.ts); a new object has none (CR 400.7). */
  harnessed?: boolean;
  prepared?: boolean;
  /**
   * FAST5X E3 INTERFACE CHANGE (additive), CR 702.171b: the saddled designation. It lasts until the end of the turn (core/steps.ts, cleanup, CR 514.2) or until
   * the permanent leaves the battlefield (a new object, CR 400.7). Not copiable (CR 702.171b).
   */
  saddled?: boolean;
  /**
   * FAST5X E3 INTERFACE CHANGE (additive), CR 702.171c: the creatures that saddled this permanent this turn (tapped to pay the cost of its saddle ability,
   * whether or not the ability resolved), by their battlefield ids. Cleared with `saddled` at the end of the turn.
   */
  saddledBy?: ObjectId[];
  /**
   * r5-fxb INTERFACE CHANGE (additive), CR 702.122c: the creatures that crewed this Vehicle this turn (tapped to pay the cost of its crew
   * ability, whether or not the ability resolved), by their battlefield ids. Cleared in the cleanup step, as `saddledBy`.
   */
  crewedBy?: ObjectId[];
  /**
   * FAST5X E12 INTERFACE CHANGE (additive), CR 701.60a-d: the suspected designation, as the timestamp it got when it became suspected (the timestamp of the
   * rule-generated layer 6 effect that gives it menace and "This creature can't block", statics/suspect.ts). It lasts until the permanent leaves the
   * battlefield (a new object, CR 400.7, has none) or an effect makes it no longer suspected; a control change keeps it. Not copiable (CR 701.60b).
   */
  suspected?: number;
  /**
   * FAST5 T37 ADDITION, CR 701.37b: the monstrous designation. A marker only the monstrosity action (effects/handlers/actions-native-counters.ts) sets and reads
   * ("if this permanent isn't monstrous"); once set it stays until the permanent leaves the battlefield (a new object, CR 400.7, has none). Not copiable.
   */
  monstrous?: boolean;
  /**
   * std-ry8 ADDITION, CR 702.112b: the renowned designation. A marker only the renown action (effects/handlers/actions-native-counters.ts) sets; once set it stays
   * until the permanent leaves the battlefield (a new object, CR 400.7, has none). Not copiable.
   */
  renowned?: boolean;
  /** edh-next-122 ADDITION, CR 702.128b: the token was created by a resolving embalm ability (effects/handlers/tokens-copy.ts). Not copiable. */
  embalmed?: true;
  /**
   * FAST5X E8 INTERFACE CHANGE (additive), CR 709.5c: the unlocked designations of a permanent with a shared type line (a Room), as the indices of its unlocked
   * halves (0 = left, 1 = right; ascending, no duplicates). Absent or empty: every half is locked. Only on the battlefield; not copiable (a copy has the halves,
   * CR 709.5b, but not the designations); a new object has none (CR 400.7). Written only by core/rooms.ts.
   */
  unlocked?: number[];
  /** CR 723.3c: on a prepared permanent, the copy of its prepare spell in exile; on that copy, the permanent it belongs to. */
  preparedCopy?: ObjectId;
  preparedFor?: ObjectId;
  /**
   * CR 712.4a (melded), CR 731 (merged): the cards and tokens this one object is represented by, TOPMOST FIRST. Absent for an ordinary object. Melded:
   * `defId` is the meld RESULT's definition (CR 712.8g) and `cardId` is absent (two cards represent it). Merged: `defId`/`cardId` are those of the topmost
   * component (CR 731.2a, 731.2d).
   */
  components?: Component[];
  /** CR 701.27f: the value of `counters.timestamp` (the game's timestamp counter) when it last transformed or converted. */
  transformedAt?: number;

  // ---- M11-0 ADDITION (m11 design 4.2; absent in every state outside a Commander game; copied by util/clone.ts#cloneObject's spread) ----
  /**
   * CR 903.9a, 704.6d: this commander was put into a graveyard or exile since state-based actions were last checked, so its owner may now put it into the
   * command zone. Set on the new object by the move (CR 400.7) and removed when the state-based action has asked (whatever the answer). Written from M11-1.
   */
  commanderMoved?: true;
  /** CR 903.9a: with `commanderMoved`, what moved it (the cause in words, the resolving spell or ability and its controller), said in the owner's question. Hidden with it. */
  commanderMovedWhy?: { how?: string; by?: string };
  /**
   * M11-1 INTERFACE CHANGE (additive; review finding 2, CR 400.2, 708.2): combat damage this commander dealt to each player (by player id) while it was a
   * face-down permanent. Counting it in `PlayerState.commanderDamage` (keyed by its public card id) would tell the other players what it is, so it waits here
   * (private: core/view.ts#hiddenObject strips it) until the permanent is turned face up or leaves the battlefield (CR 708.9); then it joins the public tally
   * with its `commanderDamage` event (core/commander-damage.ts). CR 704.6c reads both. Replaced, never edited in place (the clone shares it).
   */
  hiddenCommanderDamage?: Record<PlayerId, number>;
  /**
   * M12-1 ADDITION (m12 design D14, 4.2; absent = not goaded): CR 701.15a-d: the players who goaded this creature, one entry per goader (CR 701.15c: goaded
   * by several players, it must attack a player other than each of them if able; goaded again by the same player, the entry stays one). Each entry ends at
   * the start of that goader's next turn, or when that turn would have begun if the goader has left the game (CR 800.4m; core/durations.ts, M12-2). No turn
   * number is stored: extra and skipped turns and a goader who leaves are read when the turn begins. Written by the native goad action (M12-3).
   */
  goaded?: { by: PlayerId }[];
  /**
   * MX4 INTERFACE CHANGE (additive), CR 309.4: on a dungeon card in the command zone, the room its owner's venture marker is on (an index into the dungeon's
   * rooms, core/dungeons.json; 0 = the topmost room, CR 309.4a).
   */
  ventureRoom?: number;
}

/** M6-0 (m6 design 2.2): how a face-down permanent or spell came to be face down (CR 708.6) and its face-down profile (CR 708.2a, 702.168a). */
export interface FaceDownInfo {
  by: 'morph' | 'megamorph' | 'disguise' | 'manifest' | 'cloak' | 'effect';
  profile: FaceDownProfile;
  /** edh-j-675 (CR 614.1a, 708.8; Illusionary Mask): the creature is turned face up instead when it would assign or deal damage, be dealt damage, or become tapped (rules/face-down.ts#turnUpMasked); lost when it is turned face up. */
  mask?: true;
}

/** M6-0 (m6 design 2.2): one card or token of a melded or merged object (CR 712.4a, 731.2). */
export interface Component {
  kind: 'card' | 'token';
  defId: DefId;
  cardId?: CardId;
  owner: PlayerId;
  /** CR 731.2e: a face-down component (mutating onto a face-down creature) keeps its own status. Redacted in views like any face-down card. */
  faceDown?: boolean;
  /**
   * M6-9 INTERFACE CHANGE (additive; m6 design 3.7, E20): the value of the timestamp counter when this component merged with the permanent (CR 731.2a: the
   * merged permanent's copiable effect has the timestamp of the merge). Absent for the component the permanent was before any merge (and for the cards of a
   * melded permanent), so a merged permanent is one with a component that has it (statics/merge.ts#isMergedObject). It also names the component's link
   * namespace (`merge@<object>@<mergedAt>`, CR 607, 707.7): the original component keeps the bare link ids of the permanent's link store.
   */
  mergedAt?: number;
}

/**
 * M6-0 (m6 design 2.2): the copiable values a copy effect gives (CR 707.2-707.3, 707.8, 707.9, 708.10, 712.8e, 712.8g, 719.3d, 731.2a), fixed when the
 * effect begins (CR 707.2b-c). Built by statics/copy.ts#copiableValuesOf (M6-2) as ALL of layer 1 of the copied object, never from its layered
 * characteristics.
 */
export interface CopiableValues {
  /**
   * The definition whose characteristics are copied: the copied object's face up for a DFC (CR 707.8), the meld result for a melded permanent (CR 712.8g),
   * the pseudo-definition `__facedown__` / `__facedown_ward2__` for a face-down object (CR 708.2: the profile IS its copiable values; the hidden card is
   * never referenced). A flip card's definition with face 0: the half is chosen by the AFFECTED object's status.
   */
  defId: DefId;
  face: number;
  /** CR 719.3d: the copied permanent was prototyped. */
  prototyped?: boolean;
  /** CR 202.3b-c, 712.8e, 712.8g: the copied face is a nonmodal DFC's back face or a melded face: the copy's mana value is 0. */
  manaValueZero?: true;
  /**
   * FAST5 T64 (CR 707.9b, 707.9c): the copy's name, when an exception keeps it ("except its name is Chameleon, Master of Disguise" is `retain: ['name']`): the
   * copy has this name instead of the copied definition's. Part of the copiable values, so a copy of the copy has it too (CR 707.2).
   */
  name?: string;
  /** CR 707.9d: the copied characteristic-defining abilities that an exception overrides (and the color indicator for 'colors'). */
  dropCda?: ('colors' | 'types' | 'subtypes' | 'power' | 'toughness')[];
  /** edh-next-122 (CR 707.9b, 202.1b): an exception says the copy has no mana cost (`{noManaCost: true}`): no mana cost, mana value 0. Part of the copiable values. */
  noManaCost?: true;
  /** edh-next-136 (CR 707.9b, 306.5b, 707.2): an exception says the copy's starting loyalty is this number (`{startingLoyalty: n}`, Jace, Mirror Mage): its loyalty. Part of the copiable values. */
  startingLoyalty?: number;
  /**
   * CR 707.9, 707.3, 613.2a: concrete modifications that are part of the copiable values, in order along the whole chain (oldest first): copy exceptions
   * (retained values materialized, conditional ones resolved) and the P/T-setting "as enters" / "as turned face up" effects.
   */
  except: Modification[];
  /** CR 702.140e, 731.2a: the other components of a merged permanent, whose abilities the copy also has. */
  alsoAbilitiesOf?: { defId: DefId; face: number }[];
}

/** An attacking creature (CR 508.1k). */
export interface AttackerState {
  id: ObjectId;
  /** The player, planeswalker or battle it attacks; null once that planeswalker or battle left combat (CR 506.4c): it deals no combat damage. */
  defender: PlayerId | ObjectId | null;
  /** The player it was attacking or whose planeswalker / battle it was attacking (CR 508.5). */
  defendingPlayer: PlayerId;
  /** Creatures currently blocking it (declared blockers that are still in combat). */
  blockedBy: ObjectId[];
  /** CR 509.1h: set when blockers are declared and unchanged by blockers leaving. */
  blocked: boolean;
  /** edh-j-364 ADDITION (optional; CR 509.1h): every creature that has blocked this attacker this combat, also after it left combat (op `becomeUnblocked`: "had become blocked by only this creature"). */
  allBlockers?: ObjectId[];
  /** edhv31 (CR 702.22c, 702.22e): the band this attacker was declared in (attackers with the same number are banded together); lasts for the rest of combat. */
  band?: number;
  /** edh-d-90 ADDITION (optional): it was declared attacking a planeswalker (CR 508.1b): with trample over planeswalkers, its damage may go to the defending player once that planeswalker is removed from combat (CR 702.19e). */
  atPlaneswalker?: true;
}

/** Combat bookkeeping (CR 506-511). Exists from the beginning of combat step until the end of combat step (CR 511.3). */
export interface CombatState {
  /** Which combat phase of the turn this is: 1 for the first, 2 for an extra one, ... (CR 500.8). Stamps `HistoryEntry.combat`. */
  number: number;
  /** True once at least one creature was declared as an attacker: only then do the declare blockers and combat damage steps happen (CR 508.8). */
  attacked: boolean;
  attackers: AttackerState[];
  /**
   * edh-d-75 ADDITION (optional; CR 508.1d, 506.4, 603.4; Firkraag, Cunning Instigator): the creatures that "had to attack this combat": an attack requirement applied to each when it was declared as an attacker
   * (core/combat.ts#declareAttackers). Kept for the whole combat, also for a creature that has left it, because the trigger asks after the damage.
   */
  forced?: ObjectId[];
  /** Blocking creatures and the attackers they block. */
  blockers: { id: ObjectId; blocking: ObjectId[]; /** The player who declared it as a blocker: a blocker whose controller is no longer this player is removed from combat (CR 506.4). */ defendingPlayer: PlayerId }[];
  /** Combat damage steps that have happened (0, 1 or 2; CR 510.4). */
  damageSteps: number;
  /** True after the first-strike combat damage step: the regular combat damage step must follow (CR 510.4, 702.7b). */
  extraDamageStep: boolean;
  /** Attackers and blockers that had first strike or double strike as the first combat damage step began (CR 702.7b-c, 702.4b). */
  firstStrikers: ObjectId[];
  /**
   * edh-combat-7 ADDITION (optional, absent = each defending player declares their own blockers): the player who chooses which creatures block this combat and how they block (op `controlBlocks`,
   * Odric, Master Tactician; CR 509.1, 724.1). Set while the trigger resolves, before blockers are declared; the most recent such effect decides.
   */
  blocksBy?: PlayerId;
}

/** A continuous effect created by a resolving spell or ability (CR 611.2). Static abilities store nothing: they are re-derived (CR 611.3a). */
export interface ContinuousEffectRec {
  id: string;
  source: ObjHandle | null;
  sourceName: string;
  controller: PlayerId;
  /** CR 613.7b: one timestamp per effect (all its modifications share it). */
  timestamp: number;
  startedTurn: number;
  duration: Duration;
  /**
   * The effect as created: every non-`live` Quantity replaced by its number (CR 611.2d, 608.2h) and every reference to a specific object
   * replaced by `{ref:'fixed'}` (CR 611.2c: for effects that change characteristics or control the affected set, including an `each`
   * filter, is determined when the effect begins and never changes).
   */
  effect: StaticEffect;
  /** Remaining uses of a shield: "prevent the next 3 damage" (CR 615.7), "the next time" (CR 615.8). */
  usesLeft?: number;
  /**
   * edhe145 (CR 701.19a, 603.7; Matopi Golem): a regeneration shield's "When it regenerates this way, ..." (`regenerate.then`): the instructions as the shield was made (what they name already fixed by the resolution that made the shield, like a
   * delayed trigger's), put on the stack as a triggered ability when this shield is used (rules/destroy.ts).
   */
  regenRider?: { do: EffectStep[] };
  /**
   * WP15 INTERFACE CHANGE (review): for a `{d:'whileSource', as:'attached'}` duration ("for as long as ~ remains attached to it"), what the source was attached
   * to as the effect began; the effect ends when the source is attached to anything else or to nothing (CR 611.2b, 301.5c). Set by the `effect` handler.
   */
  attachedTo?: ObjectId | PlayerId;
  /**
   * edh-e-52 (CR 116.2c, 611.2a; Tempting Licid): "You may pay {G} to end this effect.": the cost the controller may pay as a special action to end this record (core/special/end-effect.ts). Copied
   * from the `effect` step's `endCost` when the record is created.
   */
  endCost?: CostDef;
  /** M6-0 (m6 design 2.2), M6-2: the snapshot a copy effect applies (written once by effects/copy.ts#beginCopy; never by card data). */
  copy?: CopiableValues;
  /** edh-next-120 (CR 612.5, 701.12h): the snapshot of the other object's copiable values whose rules text a `rulesTextOf` layer 3 effect gives (written once by effects/text-exchange.ts). */
  textOf?: CopiableValues;
  /**
   * M6-0 (m6 design 2.2), M6-2, CR 613.2a: created by an "as ~ enters" or "as ~ is turned face up" ability that sets power and toughness (Primal Clay,
   * Aquamorph Entity): its modifications apply in layer 1a with this record's timestamp and are part of the copiable values (CR 707.2).
   */
  asEntry?: true;
}

/*
 * Transition T1 (design 4.5) is complete: milestone 4's legacy records (a string `duration`, an open `effect: {kind}`) are gone. WP11 migrated the
 * regeneration shields, WP16 the player restrictions, and WP31 removed `LegacyContinuousEffect`, `ContinuousEffectEntry`, `isTypedEffect` and
 * `isLegacyEffect` (INTERFACE CHANGE): `GameState.continuousEffects` holds only typed `ContinuousEffectRec`s.
 */

/** Does this effect have the simple duration `d` ('endOfTurn', 'endOfCombat', ...)? */
export function hasSimpleDuration(e: ContinuousEffectRec, d: Duration['d']): boolean {
  return e.duration.d === d;
}

/** A delayed triggered ability waiting for its event (CR 603.7). */
export interface DelayedTriggerRec {
  id: string;
  source: ObjHandle;
  /** CR 603.7d-g. */
  controller: PlayerId;
  when: Extract<EffectStep, { op: 'delay' }>['when'];
  do: EffectStep[];
  /** Names captured at creation with the zone each object was expected in (CR 603.7c). */
  captured: Record<Name, ObjHandle[]>;
  /** Variables fixed at creation (CR 608.2h). */
  vars: Record<string, number>;
  createdTurn: number;
  duration?: Duration;
  /** FAST5 T45: with a `duration`, triggers only once ("When you next cast ... this turn"); see `delay.once` (types/ability.ts). */
  once?: boolean;
  /** FAST5 T50 (CR 603.2c): the event is a "one or more" batch: the matching events of one batch are one occurrence (the `batch` of the `delay` step). */
  batch?: boolean;
  /** edh-players-13 (CR 603.2c): with `batch`, the whole batch is one occurrence, whoever it was dealt to (`delay.wholeBatch`, types/ability.ts). */
  wholeBatch?: true;
  /** std-tdm (CR 603.7, 603.3d): the targets of the delayed triggered ability, chosen when it is put on the stack (`delay.targets`, types/ability.ts). */
  targets?: TargetSpec[];
  /** edh-j-101 (CR 116.2, 603.7): the player who may pay `cost` before this triggers, which ends it (`delay.payOff`, core/special/pay-off.ts). */
  payOff?: { player: PlayerId; cost: CostDef };
  /** edh-j-4 (CR 103.6b, 603.7d): an event record that only an event of this player fires (the first spell of each opponent, Chancellor of the Annex); other players' events never fire it. */
  onlyActor?: PlayerId;
  /** edh-j-323 (CR 603.7, 603.2; Explosion of Riches): fires for the events of the resolution that made it, those before it was made too, and is gone when that resolution's triggers are collected (`delay.thisResolution`, types/ability.ts). */
  thisResolution?: true;
  firedCount: number;
  /** M6-0 (m6 design 2.2), CR 701.27f: the timestamp counter when the delayed ability was created ("if it hasn't transformed since"). Read from M6-4. */
  createdAt?: number;
}

/**
 * FAST4 MX1 ADDITION: a zone change "until" an event (CR 610.3: "exile target creature an opponent controls until this creature leaves the battlefield").
 * Written by the `move` handler (effects/handlers/zones-move.ts) after the first one-shot effect; when the event happens, core/durations.ts#endDurations
 * deletes it and the second one-shot effect returns each object still in the zone it was moved to (CR 610.3, 400.7) to its previous zone, under its
 * owner's control (CR 610.3c), all records ended by the same events at once (CR 610.3d). Not a triggered ability: nothing goes on the stack.
 */
export interface UntilMoveRec {
  id: string;
  /** The source whose event ends it (the object on the battlefield as the move happened; a new object is not it, CR 400.7). */
  source: ObjHandle;
  controller: PlayerId;
  duration: Extract<Duration, { d: 'until' }>;
  /** edh-j-616 (CR 610.3c, 122.1; Lagrella, the Magpie): counters put on each returned card that enters under `controller`'s control. */
  returnCounters?: { kind: string; count: number };
  /** The objects the move made (in the zone they were moved to) and the zone each returns to. */
  objects: { object: ObjHandle; back: ZoneKind }[];
  /** Name of the source for the log. */
  sourceName: string;
  /**
   * edh-perms-22 (CR 702.26, 610.3): the record is about permanents that PHASED OUT until the event ("phases out until ~ leaves the battlefield"): `objects` are on the
   * battlefield (back 'battlefield'), they stay phased out through the untap steps, and when the event happens they phase in (tapped when `tapped`), not move.
   */
  phase?: { tapped: boolean };
}

/** What the "happened this turn" conditions and the history filters read (CR 603.4 style). Pruned at cleanup, except game-scope entries. */
export interface HistoryEntry {
  turn: number;
  /** Combat number inside the turn, for scope 'combat'. */
  combat: number;
  ev: EventPattern['ev'];
  actor?: PlayerId;
  subject?: ObjectId;
  /** Characteristics summary good enough to re-run an ObjectFilter ("a creature died this turn"). */
  facts: Record<string, string | number | boolean>;
  /**
   * Standard round 5, r5-trig INTERFACE CHANGE (additive): the index of `GameState.history` where the entries of this entry's simultaneous batch begin (CR 603.2c;
   * triggers/stack.ts): two entries with the same `batch` happened at the same time. Absent on an entry written without it (each is then a batch of its own).
   */
  batch?: number;
  /**
   * INTERFACE CHANGE (additive), CR 400.2: set only in a player's view (core/view.ts#redactHistory) on an entry about a card that player can't see, whose subject
   * and facts the view removed. History patterns never match such an entry (rules/history.ts#historyMatches): the viewer can't tell what it was about.
   */
  hidden?: true;
}

export interface DesignationState {
  monarch?: PlayerId;
  /**
   * edh-players-18 INTERFACE CHANGE (additive), CR 610.3a-b, 726.3: the last players who became the monarch, each with the game's timestamp counter as it became so (core/designations.ts#setMonarch;
   * the latest 16). An exile "until a player becomes the monarch" that resolves after one of them became the monarch since its ability was put onto the stack moves nothing
   * (effects/handlers/zones-move.ts), as the stack object's timestamp is older than the entry's.
   */
  monarchLog?: { timestamp: number; player: PlayerId }[];
  /** edh-next-82 (CR 726.1, 500.1): who was the monarch as the current turn began (core/turn.ts writes it as each turn starts; absent when nobody was). "If you were the monarch as the turn began." */
  monarchAtTurnStart?: PlayerId;
  initiative?: PlayerId;
  dayNight?: 'day' | 'night';
  /** Players who have the city's blessing (CR 702.131c): once gained it stays for the rest of the game. */
  citysBlessing?: PlayerId[];
  /**
   * FAST5X E18 ADDITION (INTERFACE CHANGE, optional): players who have an enduring story (Storied reminder text: "If you control three or more artifacts,
   * legendaries, and/or Sagas, you have an enduring story for the rest of the game."). Like the city's blessing (CR 702.131c) it is kept for the rest of the
   * game and is not a counter (CR 122). Written only by core/enduring-story.ts.
   */
  enduringStory?: PlayerId[];
  /** Player speed 0-4 (CR 702.179). A player absent here has no speed (CR 702.179b); written only by core/designations.ts. */
  speed?: Record<PlayerId, number>;
  /**
   * FAST5X-4 ADDITION (INTERFACE CHANGE, optional): the turn number in which each player's inherent speed ability last triggered ("This ability triggers only
   * once each turn", CR 702.179d). Written only by core/designations.ts.
   */
  speedTriggered?: Record<PlayerId, number>;
  /**
   * MX4 INTERFACE CHANGE (additive), CR 309.7: the names of the dungeons each player has completed this game, in order (one entry per completion). Written by
   * core/dungeons.ts; read by the `completedDungeon` condition. Absent = nobody has completed a dungeon.
   */
  completedDungeons?: Record<PlayerId, string[]>;
  /** MX3 ADDITION (CR 701.54): the Ring, per player it has tempted (absent for a player it never tempted). Written only by core/ring.ts. */
  ring?: Record<PlayerId, RingState>;
}

/** MX3 (CR 701.54): one player's Ring. */
export interface RingState {
  /** How many times the Ring has tempted this player this game (CR 701.54c-d). */
  tempted: number;
  /**
   * The permanent chosen last as this player's Ring-bearer (CR 701.54a-b). It is the Ring-bearer only while it is on the battlefield under this player's
   * control (CR 701.54e); core/ring.ts drops it when another player gains control of it (CR 701.54a). A permanent that left the battlefield is a new object
   * (CR 400.7), so its id no longer names a permanent.
   */
  bearer?: ObjectId;
  /** The emblem named The Ring in this player's command zone (CR 701.54c). */
  emblem?: ObjectId;
}

/** A chip the UI shows until `until` passes: manual shields and unenforced one-shot text ("If it would die this turn, exile it instead."). */
export interface ManualReminder {
  id: string;
  text: string;
  sourceName: string;
  controller: PlayerId;
  until: Duration;
  createdTurn: number;
  /**
   * WP15 INTERFACE CHANGE (review): the source of the effect the chip stands for, so a `whileSource` chip ends when the source leaves and an `until ~ leaves
   * the battlefield` chip when it does (core/durations.ts). WP10's `askManual` sets it from `cx.source` when it leaves a chip; without it such a chip never ends.
   */
  source?: ObjHandle;
}

/** One engine happening in the shape triggers, replacements and history need. Produced by the normalizer (WP8) from GameEvents. */
export interface SemEvent {
  ev: EventPattern['ev'];
  seq: number;
  /** Events produced by one simultaneous action share a batch id (CR 603.2c, 603.6a, 603.10a). */
  batch: number;
  roles: Partial<Record<EventRole, RoleValue>>;
  data: Record<string, string | number | boolean | undefined>;
  /** Last known information of objects as they were just before the event (look-back events). */
  before: Record<ObjectId, LastKnown>;
}

/** Event kinds that "look back in time" (CR 603.10a-g); decided by code from the pattern, never stored in card data. */
export type LookBackKind =
  | 'leavesBattlefield' | 'sacrifice' | 'leavesGraveyard' | 'visibleToHandOrLibrary' // 603.10a
  | 'phaseOut' | 'unattach' | 'controlLost' | 'spellCountered' | 'playerLoses' | 'planeswalkAway'; // 603.10b-g

/** A triggered ability that has triggered but has not been put on the stack yet (CR 603.3). */
export interface PendingTrigger {
  id: string;
  sourceId: ObjectId;
  sourceName: string;
  controller: PlayerId;
  abilityRef: AbilityRef;
  context: EventContext;
  /** edhn78 INTERFACE CHANGE (additive), CR 715.2, 715.2d: this trigger is the Saga's final chapter ability (the greatest chapter number it has); copied to StackInfo.finalChapter. */
  finalChapter?: true;
  /** CR 715.2c: of a chapter ability, the chapter number reached that this trigger is for; copied to StackInfo.chapter. */
  chapter?: number;
  /** CR 603.2d: this trigger is an additional one, made by the "triggers an additional time" effect of the permanent with this name; copied to StackInfo.extraBy. */
  extraBy?: string;
  /** For delayed/reflexive triggers: the inline ability. */
  inline?: AbilityDef;
  /** Specs of targets already known when it was created (reflexive triggers choose targets on being put on the stack, CR 603.3d). */
  targetSpecs?: TargetSpec[];
  /** The `seq` of this trigger's "triggers:" log line; putting it on the stack folds into that line while it is still the last one (triggers/stack.ts). */
  logSeq?: number;
}

/** Last known information about an object that left a zone (CR 608.2h, 603.10). */
export interface LastKnown {
  object: GameObject;
  /** Characteristics computed at the moment it left (layers applied), filled by `moveObject` (CR 608.2h, 603.10). */
  chars: Chars | null;
  leftZone: ZoneKind;
  newId?: ObjectId;
  /**
   * CR 712.21c: the other cards a melded permanent became as it left the battlefield (`newId` is its first card). An effect that finds the new object finds
   * each of them too (effects/refs.ts#alsoBecameHandles). Set by core/move-parts/components.ts.
   */
  alsoBecame?: ObjectId[];
  /**
   * FAST4 T34 ADDITION (INTERFACE CHANGE, additive): whether the permanent was an attacking or a blocking creature as it left the battlefield (CR 506.4
   * removes it from combat as it leaves, so the combat state cannot say it afterwards; CR 608.2h: "if it wasn't attacking" reads it as it last existed).
   * Absent: it was in no combat. Set by core/zones.ts#moveObject; read by rules/filter.ts for an object that is only last known information.
   */
  /**
   * r5-fxb ADDITION (additive): what was attached to the permanent as it left the battlefield (CR 603.10a, 700.9, 301.5): equipped (an Equipment attached) and
   * modified (a counter on it, an Equipment attached, or an Aura its controller controls attached); the Aura may leave with it or go to the graveyard after,
   * so the battlefield cannot say it afterwards. Set by core/zones.ts#moveObject; read by rules/filter.ts#isEquipped / isModified for last known information.
   */
  attached?: { equipped: boolean; modified: boolean; /** edh-d-5 (CR 303.4b, 603.10a): an Aura of any controller was attached */ enchanted?: boolean; ids?: ObjectId[] }; // `ids`: the permanents attached to it then (filter `wasAttachedTo`)
  /**
   * std-combat-3 ADDITION (additive), CR 603.10a: the permanents on the battlefield immediately before it left (itself included; for objects that leave together,
   * before the first of them moved, core/zones.ts#leavingTogether). A leaves-the-battlefield trigger "looks back in time": a quantity in its pattern ("with the
   * greatest power among creatures that player controls") is read on the battlefield as it was then (triggers/lookback-board.ts). Set by core/zones.ts#moveObject.
   * Review 2026-10-26 F18: frozen, and shared by every object that left in the same event.
   */
  board?: readonly ObjectId[];
  combat?: {
    attacking: boolean;
    blocking: boolean;
    /**
     * edh-f-8 ADDITION (additive), CR 506.5, 603.10a: it was attacking alone or blocking alone as it left: the only attacking creature, or the only blocking creature, of the combat as it
     * was before the first object of its event moved (core/game.ts#leavingCombat). Absent: it was not. Read by rules/filter.ts (`inCombatAlone`).
     */
    alone?: true;
    /**
     * FAST5X E7 ADDITION (additive): when it was attacking, what it was attacking and the defending player (`AttackerState.defender` / `defendingPlayer`,
     * CR 508.5): "attacking the same player, planeswalker, or battle as the creature that was returned" (sneak, CR 702.190b) reads it after it left.
     */
    defender?: PlayerId | ObjectId | null;
    defendingPlayer?: PlayerId;
    /**
     * p2-combat-flow-1 ADDITION (additive): when it was attacking, the creatures blocking it then (`AttackerState.blockedBy`; CR 506.4: they remain blocking
     * creatures after it left): "sacrifice it. If you do, it deals 4 damage to each creature blocking it" (Ib Halfheart) reads them (rules/filter.ts).
     */
    blockedBy?: ObjectId[];
    /** p2-combat-flow-1 ADDITION (additive): when it was blocking, the attackers it blocked then ("whenever a creature blocking ~ dies", rules/filter.ts). */
    blockingIds?: ObjectId[];
  };
  /**
   * Cloud C3 (batch 3) ADDITION (additive): the players who goaded the permanent through a static ability as it left the battlefield ("enchanted creature is
   * goaded", `RestrictionDef.goad`; CR 701.15a-c, 603.10a, 608.2h): the static designation ends with it, so "whenever a goaded creature dies" reads it here.
   * Absent: none (the goad action's entries are in `object.goaded`). Set by core/zones.ts#moveObject; read by rules/filter.ts.
   */
  goadedBy?: PlayerId[];
  /**
   * edh-d-93 ADDITION (additive), CR 208.1, 613.4, 603.10a, 608.2h: the permanent's base power as it left the battlefield (its power after layer 7b; null when it had none), so "if its power was
   * different from its base power" of a dies trigger reads it afterwards (`ObjectFilter.powerDiffersFromBase`, rules/filter.ts). Recorded only in a game one of whose definitions asks
   * (core/zones.ts#basePowerLookbackPresent). Set by core/zones.ts#moveObject (for objects that leave together, as they were before the first of them moved).
   * edh-next-133 (CR 608.2h, 613.4b; Curie, Emergent Intelligence ruling 2024-03-08) reads the same fact as a quantity (effects/eval.ts `basePower`): recorded too in a game where some
   * ability reads a base power (core/zones.ts#basePowerReadersPresent), when not already recorded; a null (no number) reads as no value there.
   */
  basePower?: number | null;
}

/** A log line. `text` is public; `privateText` replaces it for the listed players (hidden info). */
export interface LogEntry {
  seq: number;
  turn: number;
  text: string;
  /** Comprehensive Rules citations, e.g. ["CR 704.5a"]. */
  rules?: string[];
  privateText?: { players: PlayerId[]; text: string };
  level?: 'info' | 'action' | 'warning' | 'manual' | 'error';
  /** A line telling a player tapping permanents for mana (rules/mana.ts): who, the names in order and the mana, so the next such tap joins this line. */
  taps?: { player: PlayerId; names: string[]; mana: ManaType[] };
  /** A line telling players passing priority in succession (core/turn.ts): the next player passing joins it, "One and Two pass." */
  passes?: PlayerId[];
  /** A line telling combat damage dealt to a player whose life total it then says (rules/damage.ts): the sources and amounts, so the next source's damage to that player joins it. */
  hits?: { target: PlayerId; parts: { name: string; amount: number }[] };
  /** Copies of one trigger told in one line, "Soul Warden triggers 3 times: ..." (triggers/collect.ts): the line as one copy says it, how many, and how many of them its controller has put on the stack (triggers/stack.ts). */
  trig?: { one: string; head: string; count: number; stacked: number; controller: PlayerId | null; plain?: string };
  /** A line said again right after itself, told once with "(3 times)" (triggers/stack.ts): the line as said once and how many times. */
  again?: { one: string; count: number };
  /** A life change line (rules/life.ts): whose, how much, why and how many times it has been told in this one line (effects/run.ts joins repeats). */
  life?: { player: PlayerId; delta: number; cause: string; times: number };
  /** The last line of a resolution (effects/run.ts): what resolved and how many lines it logged, so the same resolution right after it can join them. */
  resolved?: { what: string; lines: number };
}

export interface GameResult {
  winner: PlayerId | null; // null = draw (CR 104.4)
  reason: string;
}

/** A suspended action waiting for a player's decision; see core/apply.ts. */
/** Shortcuts (CR 733, docs/design/shortcuts.md 1): a settled action of this turn with the answers it took (`GameState.turnActions`). */
export interface TurnActionRec {
  /** A priority action or a pass (never an answer, a cancel, a concession, a stops change or a shortcut). */
  action: Extract<Action, { type: 'pass' | 'playLand' | 'cast' | 'activate' | 'manualTrigger' | 'manualStatic' | 'special' }>;
  /** Every answer the action took, in the order the decisions were asked (whoever answered). */
  answers: DecisionAnswer[];
  /** Multiplayer only, like `Suspension.answeredBy`: who gave each answer. */
  answeredBy?: PlayerId[];
  /**
   * INTERFACE CHANGE (additive): each object id the answers name that was a card in a library when the action began, with that library's player and its place
   * from the top (0: the top card). A choice among the cards looked at on top of a library (scry, surveil, fateseal) is a choice of places: when the step is
   * repeated, the card at the same place of the same library as the step begins stands for it (core/shortcut-run.ts, core/game.ts#samePlacesNow). Absent: none.
   */
  libraryAt?: Record<ObjectId, { library: PlayerId; at: number }>;
}

export interface Suspension {
  /** The settled state the action started from. */
  base: GameState;
  /** The action being performed. */
  action: Action;
  /** Answers given so far, in the order decisions were asked. */
  answers: DecisionAnswer[];
  /**
   * M12-2 INTERFACE CHANGE (additive; multiplayer games only, absent in every two-player state, m12 design D16): who gave each of `answers` (the player of
   * the decision it answered). When a re-run (a concession, D11) asks a decision of another player at that position, the answer is refused
   * (IllegalAnswer, core/game.ts#choose): an answer never passes from one player to another. The answers of a player who concedes are dropped before
   * the re-run.
   */
  answeredBy?: PlayerId[];
  /**
   * INTERFACE CHANGE (additive, optional): how many events the run had reported when it stopped for this decision (`applyAction` returned them with this
   * state). Answering re-runs the action from `base`, so the answer's events begin with these very events again (determinism); `replayedEvents`
   * (core/apply.ts) tells a screen how many of them it was already given, so a trigger is not animated twice. Absent: unknown (a concession's re-run).
   */
  emitted?: number;
  /**
   * INTERFACE CHANGE (additive, optional): stops changed while this action was suspended (`setStops`), each with how many answers had been given then
   * (`at`). A re-run from `base` keeps the stops of `base` up to the decision at position `at` (the answers were given with them: the re-run must stop where
   * the first run stopped) and uses the new stops from that decision on (core/game.ts#choose). Absent: none.
   */
  stopsChanged?: StopsChange[];
}

/** A player's stops set while an action was suspended, before its decision at position `at` was answered (`Suspension.stopsChanged`). */
export interface StopsChange {
  at: number;
  player: PlayerId;
  stops: StopSettings;
}

export interface GameOptions {
  startingLife: number; // CR 103.4
  startingHandSize: number; // CR 103.5
  /** Skip the mulligan process (useful for tests and scenarios). */
  skipMulligans?: boolean;
  /** Who plays first; if absent it is determined randomly and the chosen player decides (CR 103.1). */
  startingPlayer?: PlayerId;
  /** `startingPlayer` was drawn at random by whoever set up the game (nobody chose it): the log says so (CR 103.1). */
  startingPlayerAtRandom?: boolean;
  /**
   * M11-0 (m11 design 4.1): present exactly in a Commander game (CR 903; Duel Commander and Brawl as variants of it). Absent: the normal game, unchanged.
   * Set by core/create.ts#initialState from `GameConfig.options.commander` (each player's `PlayerConfig.commanders` then names their commander cards).
   */
  commander?: CommanderOptions;
  /**
   * M12-1 (m12 design D1, 4.1): present exactly in a game that began with 3 or 4 players (CR 800.1: "a game that begins with more than two players"); a game
   * reduced to two players stays multiplayer. Absent: the two-player game, unchanged. core/create.ts#initialState refuses it with two players and refuses 3-4
   * players without it.
   */
  multiplayer?: MultiplayerOptions;
}

/** std-rq: the creatures that may attack during one added combat phase: the filter, read for the controller of the effect that added it and its source. */
export interface AttackersOnly {
  filter: ObjectFilter;
  controller: PlayerId;
  sourceId?: ObjectId;
  /** edh-d-34: the objects an effect named when it added the phase ("Only the chosen creatures can attack"), instead of a description to match (the `filter` is then empty). */
  ids?: ObjectId[];
  /** The creatures that match, fixed as the declare attackers step of that combat phase begins (core/turn-effects.ts#fixAllowedAttackers). */
  allowed?: ObjectId[];
}

/**
 * std-control-3: one player-controlling effect (CR 724.1): `controller` makes `player`'s decisions during `player`'s next turn, or during the next combat
 * phase of a turn of theirs (`during`). `active` once that turn or combat phase has begun; the record is removed as it ends (core/player-control.ts).
 */
export interface PlayerControlRec {
  id: string;
  controller: PlayerId;
  player: PlayerId;
  /** edh-next-119 INTERFACE CHANGE (additive): 'search', while one search of the player's own library goes on (CR 724.2, Opposition Agent; effects/handlers/search-control.ts), created active and removed as the search ends. */
  during: 'turn' | 'combat' | 'search' | 'resolving';
  /** edh-k-42 INTERFACE CHANGE (additive), CR 724.1, 608.2 (Word of Command): with `during: 'resolving'`, the stack object whose resolution the control lasts through (the record is created active and removed as that object finishes resolving, core/resolve.ts). */
  stack?: string;
  /** CR 724.1a: of two active records for one player, the most recently created one works. */
  timestamp: number;
  /** edh-next-119 INTERFACE CHANGE (additive), CR 500.7: "After that turn, that player takes an extra turn." (Emrakul, the Promised End): the controlled turn adds an extra turn of the player as it ends. */
  thenExtraTurn?: true;
  active?: true;
  /** For the log. */
  sourceName: string;
}

export interface GameState {
  schema: 1;
  seed: string;
  rng: RngState;
  options: GameOptions;
  /** Compiled card definitions used in this game (cards, tokens, emblems). */
  defs: Record<DefId, CardDef>;
  /** Players in turn order (CR 101.4). */
  players: PlayerState[];
  objects: Record<ObjectId, GameObject>;
  zones: {
    library: Record<PlayerId, ObjectId[]>; // index 0 = top
    hand: Record<PlayerId, ObjectId[]>;
    graveyard: Record<PlayerId, ObjectId[]>; // last = top
    battlefield: ObjectId[];
    stack: ObjectId[]; // last = top (CR 405.2)
    exile: ObjectId[];
    command: ObjectId[];
  };
  turn: {
    number: number; // 0 before the first turn begins
    activePlayer: PlayerId;
    step: Step;
    startingPlayer: PlayerId;
    /** edh-j-114 (CR 101.4, 103.1; Aeon Engine): the turn order runs against the seating order ("Reverse the game's turn order" turns it over; absent = the default order). */
    reversed?: boolean;
    /** Extra turns queued (CR 500.7). */
    extraTurns: PlayerId[];
    /**
     * audit-fix-2 INTERFACE CHANGE (additive): the id of each queued extra turn, in the same order as `extraTurns` (core/turn-effects.ts#addExtraTurns adds both
     * at the front, core/turn.ts takes both from the front), so "During that turn" can name the extra turn an effect created (`Duration` `duringNextTurn.turn`,
     * CR 500.7, 611.2a). Absent in a state with no extra turn added yet. `extraTurnSeq`: the last id given. `extraTurnId`: the id of the current turn when it is
     * an extra turn with one.
     */
    extraTurnIds?: number[];
    extraTurnSeq?: number;
    /** edh-next-46 (CR 500.7, 502.1, 614.10; Savor the Moment): ids (`extraTurnIds`) of queued extra turns that skip their untap step; core/turn.ts#beginNextTurn removes an id as its turn begins. */
    extraTurnSkipUntap?: number[];
    extraTurnId?: number;
    /** Steps to skip this turn. */
    skipSteps: Step[];
    /**
     * edh-d-89 ADDITION (optional, absent = the active player and each defending player declare their own): the player who chooses which creatures attack this turn (`attacksBy`) and which block
     * and how (`blocksBy`), for every combat of the rest of the turn (ops `controlAttacks`, `controlBlocks` with `turn`; Master Warcraft; CR 508.1a, 509.1a, 724.1). Cleared as a turn begins.
     */
    attacksBy?: PlayerId;
    blocksBy?: PlayerId;
    /**
     * edh-k-1101 ADDITION (optional, absent = blockers are declared as usual): "This turn, instead of declaring blockers, each defending player chooses any number of creatures they
     * control and divides them into piles ... assigned to the attackers at random" (op `pileBlocks`, CR 509.1; Camouflage). Read by core/combat.ts#declareBlockers; cleared as a turn begins.
     */
    pileBlocks?: true;
    /**
     * edhj120 ADDITION (optional, absent = no creature could be declared as an attacker, or no declare attackers step happened yet this turn; CR 508.1a-b, 302.6; Season of the Witch ruling
     * 2013-09-20): the creatures that were able to be declared as attackers when attackers were declared (core/combat.ts#declareAttackers; every combat of the turn adds to it). Cleared as a turn begins.
     */
    couldAttack?: ObjectId[];
    /** CR 514.3a: another cleanup step follows the current one. */
    cleanupAgain?: boolean;
    /** Combat phases that have begun this turn (CR 500.8); reset when the turn begins. Numbers `CombatState.number`. */
    combats?: number;
    /**
     * FAST5X E17 ADDITION (optional, absent = none yet): main phases that have begun this turn (CR 505.1b: "first main phase", "second main phase" count the
     * main phases that have occurred in the current turn; an additional main phase counts too, CR 505.1a). Set as a main phase begins (core/turn.ts#beginStep),
     * cleared when the turn begins; the `stepBegan` event of a main phase carries its number (`mainPhase`).
     */
    mains?: number;
    /** edh-d-71 ADDITION (optional, absent = none yet): upkeep steps that have begun this turn (CR 503.1, 500.9: "the first upkeep each turn" counts the additional ones too). Set as an upkeep step begins (core/turn.ts#beginStep), cleared when the turn begins; the `stepBegan` event of an upkeep carries its number (`upkeepStep`). */
    upkeeps?: number;
    /** ADDITION (optional, absent = none yet): steps of any kind that have begun this turn (CR 500.1, 500.8, 500.9: an additional step or phase is a later step of the same name). Set as a step begins (core/turn.ts#beginStep), cleared when the turn begins; the `stepBegan` event carries its number (`stepNo`), and a delayed trigger made in a step remembers it (`DelayedTriggerRec.vars.$stepNo`, triggers/delayed.ts#fires). */
    stepsBegun?: number;
    /**
     * WP15 ADDITION (optional, absent = none): phases an effect added to this turn (CR 500.8), each to happen right after the next end of a phase of the kind
     * `after` (the current phase included). Several added after the same phase: the most recently created one occurs first (the last entry here).
     */
    extraPhases?: { after: PhaseKind; phase: 'combat' | 'main'; attackers?: AttackersOnly; id?: number; seq?: number; /** trek-20 ADDITION: "after the second main phase" (World at War; CR 505.1, 500.8): only the end of the postcombat main phase begins it, never the first main phase's or an added one's. */ postcombat?: true; /** trek-20 ADDITION: the main phase "followed by" the added combat phase with this id begins only when that combat phase ends. */ follows?: number; /** trek-20 ADDITION: "after the second main phase" counts main phases (CR 505.1b): taken only when the second main phase of the turn ends, and never when too late. */ secondMain?: true }[];
    /**
     * edh-combat-5 ADDITION (optional, absent = none): `extraPhaseSeq`, the last id given to a phase an effect added this turn (`extraPhases[].id`, core/turn-effects.ts#addExtraPhase);
     * `addedPhaseId`, the id of the added phase under way (set as it begins, removed as any phase ends and at the turn's start). "At the beginning of that combat" (Moraug, Fury of
     * Akoum; CR 500.8, 603.7a) waits for the beginning of that one phase (the delayed trigger's `when.phase: 'added'`, triggers/delayed.ts#fires).
     */
    extraPhaseSeq?: number;
    addedPhaseId?: number;
    /**
     * std-rq ADDITION (optional, absent = none): while an added combat phase with an attacker restriction is under way ("Only land creatures can attack during
     * that combat phase", CR 500.8, 508.1), the creatures that may attack in it. Set as that phase begins (core/turn.ts), removed as any phase ends and at the turn's start.
     */
    combatAttackers?: AttackersOnly;
    /**
     * r4-fxb ADDITION (optional, absent = none): steps an effect added to this turn (CR 500.9), each right after the step `afterStep`, or after the next end of a phase
     * of the kind `afterPhase`. Several added after the same step or phase: the most recently created one occurs first (the last entry here).
     */
    extraSteps?: { afterStep?: Step; afterPhase?: PhaseKind; step: Step; seq?: number }[];
    /** edh-misc-5 ADDITION (optional): creation order shared by `extraPhases` and the `afterPhase` entries of `extraSteps` (CR 500.8, 500.9: the most recently created occurs first, whichever kind). */
    anchorSeq?: number;
    /**
     * Standard round 10 ADDITION (optional, absent = none): riders on the next spell a player casts this turn ("the next spell you cast this turn can't be
     * countered", op `nextSpell`, CR 601.2i, 611.2): each applies to the first spell `player` casts after it was created that matches `filter`, read with
     * `controller` as "you" and `sourceId` as the source, and is then removed (actions/cast.ts#takeNextSpellRiders). Cleared as a turn begins ("this turn").
     */
    nextSpell?: {
      player: PlayerId; controller: PlayerId; sourceId?: ObjectId; filter?: ObjectFilter; rider: 'cantBeCountered' | 'keyword' | 'free' | 'reduce' | 'flash' | 'enters' | 'life' | 'handInstead' | 'anyTypeChoice';
      /** edh-d-95 ADDITION: the counters an `enters` rider gives the permanent the spell becomes (core/turn-effects.ts#takeNextSpellRiders puts them in the spell's `permitEnters`). */
      counters?: CounterSpec[];
      /** std-rx26 ADDITION: the keyword a `keyword` rider gives the spell, from the moment it is put on the stack to be cast (core/turn-effects.ts#lockNextSpellKeywords). */
      keyword?: KeywordAbilityDef;
      /** edh-d-50 ADDITION: a `keyword` rider that stays after a spell took it (every matching spell this turn; core/turn-effects.ts#lockNextSpellKeywords). */
      lasting?: true;
      /** edh-d-50 ADDITION: the name of a `lasting` rider; a spell it was given to carries `nsl:<id>` in its stack flags so the rider gives it the keyword once (the cast locks riders twice, actions/cast.ts). */
      lockId?: string;
      /** edh-c-53 ADDITION: the symbols a `reduce` rider takes off the next matching spell's cost (statics/costmods.ts#costModsFor). */
      mana?: ManaCost;
    }[];
    /** r4-fxb ADDITION (optional): while added steps run, the steps they were added after (the last is the running one's): the turn resumes as if it had just ended. */
    stepResume?: Step[];
    /** WP15 ADDITION (optional): while an added phase runs, where the turn resumes once it ends: the last step of the phase it was added after, and whether that phase was an added one itself. */
    phaseResume?: { after: Step; added: boolean; /** trek-20: the id of the added phase that `after` ended, and how many main phases had begun then (the anchor's own, restored when the turn resumes there). */ id?: number; mains?: number }[];
    /** WP15 ADDITION (optional): an effect ended the turn (CR 725.1): nobody gets priority, the current step ends and the game skips to the cleanup step. */
    ending?: boolean;
    /** trek-18 ADDITION (optional): an effect ended the combat phase (CR 725.2): nobody gets priority, the current step ends and the game skips to the next phase (core/turn.ts). */
    endingCombat?: boolean;
    /** WP15 ADDITION (optional): this turn is an extra turn (CR 500.7). */
    extra?: boolean;
    /**
     * WP15 ADDITION (optional, present only while extra turns run): the active player of the last turn that was not an extra turn; the normal turn order
     * continues from it (CR 500.7: extra turns are added directly after a turn).
     */
    normalActive?: PlayerId;
  };
  /** Game start procedure stage (CR 103). 'playing' once the first turn has begun. */
  stage: 'choosePlayOrder' | 'mulligan' | 'playing' | 'over';
  priority: {
    player: PlayerId | null;
    /** Number of consecutive passes (CR 117.4: all players pass in succession). */
    passes: number;
    /**
     * TRG-STOP ADDITION (optional; absent = none, so states saved before it still load): the controller of the triggered ability that resolved last and
     * left the stack empty (CR 117.3b). Smart auto-pass stops for every player who can act in this step even when it is not one of their stops
     * (`shouldAutoPass`), so a beginning-of-combat trigger (Irma, Part-Time Mutant) can be answered before attackers are declared. Cleared when another
     * object resolves or a step begins.
     */
    afterTrigger?: PlayerId;
    /**
     * TRG-STOP2 ADDITION (optional; absent = 0): how many objects were left on the stack by the last resolution in this step (CR 117.3b). The objects above
     * them were put on the stack since; smart auto-pass passes for a player only on their own spell or activated ability among those (Arena, CR 117.3c),
     * so after a resolution they get a chance at their own spell again. Cleared when the stack is empty or a step begins.
     */
    stackBase?: number;
    /**
     * RES-ALL ADDITION (optional; absent = nobody): the players who chose "Resolve all" (`pass` with `resolveAll`): smart auto-pass passes for them until
     * the stack is empty. A player is taken off when another player casts a spell or activates an ability (`resetPasses`); cleared when a player would
     * receive priority with the stack empty (abilities that trigger as the last object resolves keep it: a loop of triggers, core/turn.ts) or a step ends.
     */
    resolveAll?: PlayerId[];
  };
  combat: CombatState | null;
  continuousEffects: ContinuousEffectRec[];
  pendingTriggers: PendingTrigger[];
  /**
   * Activations this turn per `<objectId>|<abilityKey>` (CR 602.5b "once each turn", CR 606.3 loyalty abilities). Reset every turn. Also the triggerings of a
   * limited trigger (`<objectId>|trigger:<key>`, CR 603.2h) and, FAST5X E17, the resolutions of an ability this turn (`<objectId>|resolved:<key>`, read by
   * `{q:'resolvedThisTurn'}`, CR 608.2). edh-h-75: and `costTapped:<source id>|<object id>` (1), the permanents tapped this turn to pay a tap-an-untapped-permanent cost of an ability of that source.
   */
  turnActivations: Record<string, number>;
  /** Delayed triggered abilities (CR 603.7) waiting for their event. */
  delayedTriggers: DelayedTriggerRec[];
  /**
   * FAST4 MX1 ADDITION (optional, created by the first move "until" an event; absent = none, so states saved before it still load): zone changes waiting
   * for the event they last until (CR 610.3). Not read by the layers (rules/characteristics.ts#FINGERPRINTED lists only keys every new state has).
   */
  untilMoves?: UntilMoveRec[];
  /**
   * r5-dig ADDITION (optional; absent = no card exiled yet, so states saved before it still load): how many cards an effect of each source object has exiled
   * ("exile ... with ~", CR 607.2a), by the object id of the source (a new object after a zone change has its own count, CR 400.7). Read by the duration
   * `untilExiledWith` (core/durations.ts).
   */
  exiledWith?: Record<ObjectId, number>;
  /**
   * FAST5 MX7 INTERFACE CHANGE (additive, optional; present only when a player config gave a sideboard, so states saved before it still load): the cards each
   * player owns outside the game (CR 400.11, 400.11a: the sideboard, CR 100.4), as definition ids, one entry per card. They are no objects (outside the game
   * is not a zone, CR 400.11; they can't be affected, CR 400.11c) until an effect brings one into the game (CR 400.11b; learn, CR 701.48a), which removes
   * its entry (core/zones.ts#bringIntoGame). Hidden: a view shows a player only their own (core/view.ts). Not read by the layers.
   */
  outside?: Record<PlayerId, DefId[]>;
  /**
   * std-control-3 ADDITION (optional, absent = none, so states saved before it still load): "you control target opponent during their next turn / their next
   * combat phase" (CR 724.1), waiting or active (core/player-control.ts). Not read by the layers.
   */
  playerControl?: PlayerControlRec[];
  /**
   * Shortcuts ADDITION (optional, absent = none, so states saved before it still load; docs/design/shortcuts.md 1): the settled actions of the current
   * turn, the newest last, at most `TURN_ACTIONS_KEPT` (core/shortcut.ts; the oldest dropped), so a player can propose to repeat a sequence of them (CR 733,
   * `Action` 'shortcut'). Recorded by core/apply.ts#applyAction, cleared when a turn begins (core/turn.ts#beginNextTurn). Not read by the layers; never in a
   * view (core/view.ts derives `GameView.repeatable` and `loop` from it), so the hidden ids its answers may hold never leave the engine.
   */
  turnActions?: TurnActionRec[];
  /** What "happened this turn" conditions and history filters read (CR 603.4). Filled by the trigger normalizer (WP8). */
  history: HistoryEntry[];
  /**
   * edh-next-143 INTERFACE CHANGE (additive), CR 116.2d (Leonin Arbiter): the players who paid, as a special action, to ignore the effect of a static ability of an object
   * (`RestrictionDef.ignoreFor`) until end of turn: that object, that player and the turn it was paid on (an entry of an earlier turn has ended). Absent when nobody did.
   */
  ignoredEffects?: { source: ObjectId; player: PlayerId; turn: number }[];
  /** Monarch, initiative, day/night, speed. */
  designations: DesignationState;
  /** Chips for manual shields and unenforced one-shot text; state, not log entries. */
  reminders: ManualReminder[];
  lki: Record<ObjectId, LastKnown>;
  /** The decision the game is waiting on (priority, target choice, ...). null only when the game is over. */
  pending: Decision | null;
  /** Present when `pending` is a mid-action decision (see core/apply.ts). */
  suspended: Suspension | null;
  log: LogEntry[];
  result: GameResult | null;
  counters: { object: number; timestamp: number; log: number; decision: number; card: number; effect: number };
  /** Number of actions applied (for replay bookkeeping). */
  actionCount: number;
}
