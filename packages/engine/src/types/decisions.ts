/**
 * Decisions: everything the game asks a player. Exactly one decision is pending at a time
 * (GameState.pending). Priority is also a decision, so UIs and bots have one place to look.
 */
import type { CardNameKind } from './card';
import type { CardId, ObjectId, PlayerId } from './ids';
import type { TargetChoice } from './state';
import type { ManaType } from './mana';
import type { Duration, ObjectFilter } from './ability';

interface DecisionBase {
  /** Unique id; answers must quote it. */
  id: string;
  player: PlayerId;
  prompt: string;
  /** Comprehensive Rules citations explaining why this is being asked. */
  rules?: string[];
  /** If true the player may cancel, reversing the whole action (CR 734.1). */
  cancellable?: boolean;
  /**
   * M12-1 INTERFACE CHANGE (additive, optional; m12 design 4.5): who would ask this and why, for the CR 800.4f-h guard of `Game.choose` (M12-2) when the
   * player asked has left the game. Absent: a rule's choice (CR 800.4h: the next player in turn order chooses). `cost`: a cost that player would pay is not
   * paid (CR 800.4f). `choice`: a choice an object would have that player make goes to `controller`, the object's controller (CR 800.4g). `opponentChoice`:
   * the same, but it was an opponent's choice, so `controller` picks another opponent instead (CR 800.4g). Stamped by M12-2 (the effect runner's choose
   * wrapper and cost payment); nothing writes it before, and nothing reads it in a two-player game.
   */
  asker?: DecisionAsker;
  /**
   * std-control-3 INTERFACE CHANGE (additive, optional): the player who answers this decision for `player`, who is controlled (CR 724.5: "you control target
   * opponent during their next turn"; core/player-control.ts). The answer still names `player` (`Action.player`); a transport accepts it from this player's
   * seat (`mayActAs`). Absent: `player` answers.
   */
  decidedBy?: PlayerId;
}

/** M12-1 (m12 design 4.5): the asker of a decision (`DecisionBase.asker`; CR 800.4f-h). */
export interface DecisionAsker {
  kind: 'cost' | 'choice' | 'opponentChoice';
  /** The controller of the spell, ability or object that asks (CR 800.4g: the choice goes to them, or to another opponent they pick). */
  controller: PlayerId;
}

/** The player has priority (CR 117). Answer with a priority action, not an `answer`. */
export interface PriorityDecision extends DecisionBase { kind: 'priority' }

/** CR 103.1: the chosen player decides who takes the first turn. */
export interface PlayFirstDecision extends DecisionBase { kind: 'playFirst'; options: PlayerId[] }

/** CR 103.5: keep or take a mulligan. */
export interface MulliganDecision extends DecisionBase { kind: 'mulligan'; handSize: number; mulligans: number }

/** Choose objects from a list (discard, sacrifice, put on bottom, search, ...). */
export interface ChooseObjectsDecision extends DecisionBase {
  kind: 'chooseObjects';
  options: ObjectId[];
  min: number;
  max: number;
  /** If true the answer's order matters (e.g. "in any order"). */
  ordered?: boolean;
  /**
   * FAST5 T66 INTERFACE CHANGE (additive): the objects chosen together must keep a total ("up to two creature cards with total mana value 4 or less", CR 608.2d,
   * 115.1): the sum of `values` (the statistic of each option, read as the choice is offered) compared with `value` by `op`. An answer that breaks it is
   * rejected (core/validate.ts); a bot or UI picks a set that keeps it (`chooseObjectsLimitHolds`).
   */
  limit?: { stat: 'power' | 'toughness' | 'manaValue'; op: '<=' | '>=' | '==' | '!=' | '<' | '>'; value: number; values: Record<ObjectId, number> };
  /**
   * edh-d-85 INTERFACE CHANGE (additive): a nonempty set of objects chosen together must have at least `n` different card types among them ("any number of cards ... with four or
   * more card types among them", CR 205.2a, 608.2d): `types` is each option's card types, read as the choice is offered. Choosing none is always allowed. An answer that breaks it is
   * rejected (core/validate.ts#chooseObjectsTypesHold).
   */
  typesAtLeast?: { n: number; types: Record<ObjectId, string[]> };
  /**
   * INTERFACE CHANGE (additive): a library search that can find nothing (CR 701.23a: the searcher still looks at every card of the zone): the cards looked at, shown
   * to the searcher, while `options` is empty and `max` is 0. Answer with no objects.
   */
  looked?: ObjectId[];
}

export interface YesNoDecision extends DecisionBase { kind: 'yesNo'; yesLabel?: string; noLabel?: string }

export interface ChooseOptionDecision extends DecisionBase {
  kind: 'chooseOption';
  /** `objects` (additive, CR 608.2d): the cards an option stands for, when it is a pile of cards both players see (Fact or Fiction), so they can be shown. */
  options: { id: string; label: string; disabled?: string; objects?: ObjectId[] }[];
  min: number;
  max: number;
  allowRepeat?: boolean;
  /** edh-players-19 (CR 700.2, 603.3c): "you may choose two": the answer is no option at all or exactly `max` of them, never a number in between (`min` is 0). */
  noneOrAll?: true;
  /**
   * INTERFACE CHANGE (additive), CR 700.2i: "Choose up to N {P} worth of modes": N (`budget`) and the pawprints of each option, by option index (`each`); the
   * chosen options' pawprints, each instance counted, total at most `budget`. Lets a screen stop a choice the engine would refuse.
   */
  pawprints?: { budget: number; each: number[] };
}

export interface ChooseNumberDecision extends DecisionBase {
  kind: 'chooseNumber';
  min: number;
  max: number;
  /**
   * INTERFACE CHANGE (additive, optional; CR 601.2b, 601.2f, 107.3a): for the X of a spell, the total cost to pay with each value, as written ("{3}{R}",
   * "{2}{B}, Pay 3 life"): `costs[n - min]` is the cost with X = n. Absent when it is not known or the range is too long to list.
   */
  costs?: string[];
}

export interface ChooseColorDecision extends DecisionBase { kind: 'chooseColor'; options: ManaType[] }

/** Put things in order (simultaneous triggers CR 603.3b, cards on top of library, ...). */
export interface OrderDecision extends DecisionBase {
  kind: 'order';
  /** `sourceId` (additive, CR 603.3b): for a triggered ability, the object it came from, so the player can tell apart sources that read alike ("#1", "#2"). */
  items: { id: string; label: string; sourceId?: ObjectId }[];
}

/** Choose targets for one TargetSpec group (CR 601.2c, 115). Only legal choices are offered. */
export interface ChooseTargetsDecision extends DecisionBase {
  kind: 'chooseTargets';
  /** Text of the target requirement, e.g. "target creature". */
  targetText: string;
  objects: ObjectId[];
  players: PlayerId[];
  min: number;
  max: number;
  /** Additive: permanents that fit the target's words but can't be chosen now, with the reason ("it has hexproof"; CR 115.1, 702.11b, 702.16b, 702.18a). */
  untargetable?: { id: ObjectId; why: string }[];
  /** Additive (CR 601.2c): the targets already chosen for the earlier target words of the same spell or ability, in the order chosen, so the player sees them while choosing these. Absent when none. */
  chosenEarlier?: { text: string; targets: TargetChoice[] }[];
  /** Additive: offered permanents that cost something extra to target (ward, Frost Titan, Kopala), with what (CR 702.21a, 601.2f; rules/untargetable.ts#targetCostNotes). Absent when none. */
  targetCosts?: { id: ObjectId; why: string }[];
  /**
   * Additive: offered permanents that counter the first spell or ability that targets them each turn and have not been targeted yet this turn (Glyph Keeper,
   * the ability Kira, Great Glass-Spinner gives; CR 603.2), with what is countered (rules/untargetable.ts#firstTargetCounterNotes). Absent when none.
   */
  targetCounters?: { id: ObjectId; why: string }[];
}

/** Pay a cost (CR 601.2g-h). The answer is "auto" or an explicit plan. */
export interface PayCostDecision extends DecisionBase {
  kind: 'payCost';
  /** Human-readable cost, e.g. "{2}{R}{R}". */
  costText: string;
  /** Mana-producing abilities the player could activate (CR 605.3a). */
  /**
   * `adds` (additive): the mana one activation adds when that is more than one mana, one entry per mana with the types it may be (a type picked for the
   * activation is used for every entry with several: "Add {W}{W}, {W}{B}, or {B}{B}" is [[W,B],[W,B]]). `manaCost` (additive): the ability's own mana cost
   * ("{W/B}, {T}: ..."), paid with other mana (CR 605.3a). Both absent when not so.
   * `oneColor` (additive): every mana one activation adds is the same type ("Add three mana of any one color", CR 106.1b), so a `colors` answer must name
   * one type only. Absent when the mana may differ (the activation's `colors` names a type per mana, as `adds`: {W}{B} from the filter above).
   */
  manaSources: { objectId: ObjectId; abilityKey: string; label: string; produces: ManaType[]; adds?: ManaType[][]; manaCost?: string; oneColor?: true; /** INTERFACE CHANGE (additive), CR 107.4h: the source is snow, so its mana pays {S}. Absent otherwise. */ snow?: true }[];
  /** Whether automatic payment found a solution. */
  autoPayable: boolean;
  /** INTERFACE CHANGE (additive): automatic payment is refused because every way it found would cost the player's last life (CR 119.4, 104.3b). Absent otherwise. */
  autoLethal?: true;
  /**
   * Automatic payment found the only way to pay (rules/pay-ways.ts): every way taps sources with the same names, no Phyrexian symbol could be paid with
   * life, and no X was announced. A client may answer `auto` at once without asking. Absent otherwise.
   */
  onlyWay?: true;
  /**
   * INTERFACE CHANGE (additive), CR 605.3a, 701.21: the names of the permanents the automatic payment would sacrifice for their mana (a Treasure, a Gold
   * token, Lotus Petal), one per permanent, so a client can say so before the player picks Auto pay. Absent when it sacrifices none.
   */
  autoSacrifices?: string[];
  /**
   * edhc5 INTERFACE CHANGE (additive), CR 118.1: the indices (in `costText` order) of symbols that are not Phyrexian but may be paid with 2 life because of "For each {B} in a cost,
   * you may pay 2 life rather than pay that mana" or a Defiler (rules/life-for.ts). Answer `lifeForPhyrexian` with them like a Phyrexian symbol's. Absent when none.
   */
  lifeSymbols?: number[];
  /**
   * The player can't pay 2 life now (CR 119.4, 119.8: too little life, or an effect says they can't pay or lose life, Platinum Emperion): no symbol may be paid
   * with life, so a client offers none. Absent when life can be paid.
   */
  noLifePayment?: true;
  /** Who pays: "unless that player pays" (CR 118.12a) is paid by a player other than the controller of the spell or ability. */
  forPlayer?: PlayerId;
  /** Why the cost is being paid. */
  origin?: 'cast' | 'activate' | 'unless' | 'optional';
  /**
   * INTERFACE CHANGE (additive), CR 601.2f: the effects that change the total cost of the spell being cast ("Noncreature spells cost {1} more to cast", affinity):
   * the name of each source and its text, and whether it raises, lowers, sets or puts a floor under the cost, so a client can say why the cost differs from the mana cost. Absent when none.
   */
  costChanges?: { source: string; text: string; kind: 'increase' | 'reduce' | 'set' | 'floor' }[];
  /**
   * INTERFACE CHANGE (additive), CR 106.6, 609.4: the player's mana sources that can't pay for this at all, so they are not in `manaSources`: 'source' when the
   * spell takes mana only from other sources (Myr Superion), 'restriction' when the source's mana has a spending restriction this payment doesn't meet
   * (Pillar of the Paruns for a one-color spell), 'sick' when summoning sickness stops its {T} mana ability (Llanowar Elves the turn it arrives, CR 302.6).
   * Absent when none.
   */
  unusableSources?: { objectId: ObjectId; name: string; why: 'source' | 'restriction' | 'sick' }[];
  /**
   * INTERFACE CHANGE (additive), CR 106.6, 609.4: the indices of the payer's mana pool units that can't be spent on this (a spending restriction it doesn't meet,
   * Food Chain's mana for a noncreature spell; or a source the spell takes no mana from). Absent when every unit can pay.
   */
  unusablePool?: number[];
  /**
   * INTERFACE CHANGE (additive), CR 601.2g-h, 119.4: the life the automatic payment would cost the player (a pain land's or Ancient Tomb's damage, City of Brass's
   * trigger, "Pay 1 life" in a mana ability's cost such as Mana Confluence's), in all and the names of the sources it comes from. An upper bound: prevention is
   * not read. Absent when auto pay costs no life (Phyrexian symbols paid with life are told apart by the client).
   */
  autoLife?: { amount: number; sources: string[] };
  /**
   * INTERFACE CHANGE (additive), CR 601.2g-h: the names of the mana sources the automatic payment would use, one per permanent in the order it uses them
   * ("Island", "Forest"), so a client can show them before the player picks Auto pay. Absent when auto pay uses none (the pool pays) or can't say in advance.
   */
  autoTaps?: string[];
}

export interface DeclareAttackersDecision extends DecisionBase {
  kind: 'declareAttackers';
  /**
   * r5-static INTERFACE CHANGE (additive): `taxed`: attacking with it costs something for at least one of its defenders (CR 508.1h: "Creatures can't attack you
   * unless their controller pays ..."); the declaring player is asked to pay after declaring (core/combat-tax.ts).
   */
  /** Creatures that may attack and what each may attack (CR 508.1a-b). `mustAttack`: an attack requirement applies to it (R1, from `requirements`). FAST5 T37: `onlyWithOthers`: "can't attack alone" (CR 506.5): a declaration in which it is the only attacker is refused. */
  candidates: { id: ObjectId; defenders: (PlayerId | ObjectId)[]; mustAttack?: boolean; onlyWithOthers?: boolean; /** edh-f-3 (CR 508.1c; Okk): "can't attack unless a creature with greater power also attacks": a declaration with it and none of these creatures is refused (empty: it can't be declared now). */ onlyWith?: ObjectId[]; /** edh-h-3 (Orcish Conscripts): how many of `onlyWith` must be declared with it when more than one ("unless at least two other creatures attack"). */ onlyWithCount?: number; /** edh-combat-6 (CR 506.5, 508.1c): "~ can only attack alone": declared with another attacker the declaration is illegal. */ onlyAlone?: true; taxed?: true; /** M12 gaps: the defenders an attack on which has a cost (with `taxed`) */ taxedDefenders?: (PlayerId | ObjectId)[]; /** CR 508.1h (additive): for each of `taxedDefenders`, what attacking it with this creature costs (`cost` null: settled by hand) and the names of the effects asking. */ taxCosts?: { defender: PlayerId | ObjectId; cost: string | null; sources: string[] }[]; /** CR 702.22c (additive): it has banding or "bands with other": the answer may put it in an attacking band (`bands`). */ banding?: true }[];
  /**
   * R1 (M6-7a) INTERFACE CHANGE (design m6 2.3), CR 508.1d: the requirements that apply to creatures that can attack ("attacks each combat if able"), so a
   * client or bot can obey them. The declaration is checked against them (rules/requirements.ts) when `mustObey` is present. Absent when none applies.
   */
  requirements?: CombatRequirement[];
  /**
   * R1, CR 508.1d: how many of `requirements` a legal declaration obeys (the maximum without breaking a restriction). Absent: not enforced, because the
   * engine can't know the maximum (`unchecked` says why: manual text that mentions attacking, a requirement it can't evaluate, the search budget).
   */
  mustObey?: number;
  /** R1: a declaration that obeys `mustObey` requirements (for a client's hint and a bot's fallback); only a hint when `mustObey` is absent. */
  obeying?: { attacker: ObjectId; defender: PlayerId | ObjectId }[];
  /** R1 review (design m6 3.9, never a silent pass), CR 508.1d: what the engine does not check in this declaration, said before the choice. */
  unchecked?: { sourceName: string; text: string }[];
  /**
   * r5-static INTERFACE CHANGE (additive), CR 508.1c: "No more than one creature can attack each combat": at most `max` of these attacker-defender pairs (by
   * attacker) may be declared. Absent when no such limit applies.
   */
  limits?: { max: number; pairs: { attacker: ObjectId; defender: PlayerId | ObjectId }[] }[];
  /**
   * edh-d-89 INTERFACE CHANGE (additive), CR 508.1b, 724.1 (Master Warcraft, ruling 2008-04-01): every candidate attacks (another player chose them, `turn.attacksBy`); the active player's answer
   * only chooses which player, planeswalker or battle each one attacks, and must list every candidate. `obeying` is then a legal choice (the one the other player declared). Absent: a normal declaration.
   */
  allAttack?: true;
  /**
   * CR 508.1b, 724.1 (Master Warcraft, ruling 2008-04-01): another player (`turn.attacksBy`) chooses only which creatures attack; the active player then chooses what each
   * attacks (a second decision with `allAttack`). Each attack's defender in this answer is only a legal placeholder: an app need not ask for it.
   */
  groupOnly?: true;
}

export interface DeclareBlockersDecision extends DecisionBase {
  kind: 'declareBlockers';
  /** Creatures that may block and which attackers each may block (CR 509.1a-b). r5-static: `taxed`, blocking with it costs something (CR 509.1d). */
  candidates: { id: ObjectId; attackers: ObjectId[]; maxBlocks: number; onlyWithOthers?: boolean; /** edh-f-3 (CR 509.1b; Okk): "can't block unless a creature with greater power also blocks": a declaration with it and none of these creatures is refused (absent when a creature already blocking fits). */ onlyWith?: ObjectId[]; /** edh-h-3 (Orcish Conscripts): how many of `onlyWith` must be declared with it when more than one. */ onlyWithCount?: number; taxed?: true; /** CR 509.1d (additive): what blocking with it costs (`cost` null: settled by hand) and the names of the effects asking. */ taxCost?: { cost: string | null; sources: string[] } }[];
  /** Attackers that can't be blocked except by two or more creatures (menace, CR 702.111b): blocking one with a single creature is illegal. */
  needsMultiple: ObjectId[];
  /**
   * MX5 (additive), CR 509.1b: attackers that can't be blocked by more than `max` creatures ("~ can't be blocked by more than one creature"); blocking one
   * with more is illegal. Absent: no such limit on an attacker offered. (An attacker that also needs two or more blockers can't be blocked: not offered.)
   */
  maxBlockers?: { attacker: ObjectId; max: number }[];
  /**
   * FAST5 T57 (additive), CR 509.1b: attackers that can't be blocked except by `min` or more creatures, `min` above two ("~ can't be blocked except by three
   * or more creatures"); they are also in `needsMultiple`. Absent: none (menace's two is only `needsMultiple`).
   */
  minBlockers?: { attacker: ObjectId; min: number }[];
  /** R1 (M6-7a), CR 509.1c: the requirements that apply ("blocks each combat if able", "must be blocked if able"); as for attackers. */
  requirements?: CombatRequirement[];
  /** R1, CR 509.1c: how many of `requirements` a legal declaration obeys. Absent: not enforced (see `unchecked`). */
  mustObey?: number;
  /** R1: a declaration that obeys `mustObey` requirements; only a hint when `mustObey` is absent. */
  obeying?: { blocker: ObjectId; attacker: ObjectId }[];
  /** R1 review, CR 509.1c: what the engine does not check in this declaration, said before the choice. */
  unchecked?: { sourceName: string; text: string }[];
  /** r5-static INTERFACE CHANGE (additive), CR 509.1b: "No more than one creature can block each combat": at most `max` of `blockers` may block. */
  limits?: { max: number; blockers: ObjectId[] }[];
}

/**
 * R1 (M6-7a), design m6 2.3: one attack or block requirement (CR 508.1d, 509.1c).
 *   attack: `creature` attacks (anything, or one of `among`); block: `creature` blocks (any attacker, or one of `among`);
 *   beBlocked: the attacking `creature` is blocked by AT LEAST ONE creature (Gaea's Protector, "must be blocked if able"), or (M6-7 INTERFACE CHANGE) by
 *     at least one of `among`, the potential blockers matching the requirement's filter ("must be blocked by a Dalek if able"); `by` is not produced
 *     (the engine resolves the filter to `among`, so a client needs no filter evaluator). It never means "by every able creature": Lure's "All creatures
 *     able to block enchanted creature do so." is one `block` requirement per able creature with `among` naming the lured creature (from
 *     `RestrictionDef.other`, M6-7, `feature:require.other.block`).
 */
export interface CombatRequirement {
  id: string;
  creature: ObjectId;
  kind: 'attack' | 'block' | 'beBlocked';
  among?: (ObjectId | PlayerId)[];
  /** edh-d-38 (CR 509.1c; Gorm the Great): `beBlocked` only, "must be blocked by two or more creatures if able": obeyed by at least this many blockers (absent: one). */
  min?: number;
  /**
   * edh-d-75 (CR 508.1d; Seeker of Slaanesh, Trove of Temptation): `attack` only, "must attack with at least one creature each combat if able": a requirement of the player's whole group of
   * creatures, obeyed when any creature of `group` attacks (a defender of `among` when it has them). `creature` is the first of the group (the one a pre-selected declaration attacks with).
   */
  group?: ObjectId[];
  /** edh-d-75 (CR 509.1c; Nacatl War-Pride): `beBlocked` only, "must be blocked by exactly one creature if able": obeyed by exactly this many blockers (neither fewer nor more). */
  exactly?: number;
  /**
   * edh-d-88 (CR 508.1d; War's Toll): `attack` only, with `group`: "if a creature that player controls attacks, all creatures that player controls attack if able": obeyed when
   * `creature` attacks or when no creature of `group` attacks (then the requirement does not apply).
   */
  allIfAny?: true;
  by?: ObjectFilter;
  sourceName: string;
  /** R1: the requirement in words, for explanations ("Goblin Brigand attacks each combat if able."). */
  text: string;
}

/**
 * Divide a creature's combat damage among the creatures it is blocking or blocked by (CR 510.1c-d), or, for an attacker with trample,
 * also the player / planeswalker / battle it attacks (CR 702.19b). There is no damage assignment order in this edition of the rules.
 */
export interface AssignDamageDecision extends DecisionBase {
  kind: 'assignDamage';
  /** The creature whose damage is assigned (a blocker when a blocking creature blocks several attackers). */
  attacker: ObjectId;
  amount: number;
  /**
   * Who can be assigned damage. `lethal` is the damage that counts as lethal for the purposes of trample (CR 702.19b, damage already
   * marked and damage assigned by other creatures in this step is taken into account; deathtouch makes it 1, CR 702.2c).
   * `trampleTarget` marks the player / planeswalker / battle the attacker attacks: it may only be assigned damage once every
   * other recipient is assigned at least its `lethal` amount.
   */
  /**
   * edh-d-90 ADDITION (optional): `attacked` marks, for an attacker with trample over planeswalkers (CR 702.19c), the planeswalker it attacks: it may be assigned damage once every blocker
   * is assigned its `lethal` amount, and its own `lethal` is its loyalty (less the damage other creatures assign it in this step); the `trampleTarget` is then that planeswalker's
   * controller, who may be assigned damage once the blockers and the planeswalker are.
   */
  recipients: { id: ObjectId | PlayerId; lethal: number; trampleTarget?: boolean; attacked?: true }[];
  canTrample: boolean;
}

/** CR 616.1: choose which replacement/prevention effect to apply first. */
export interface ChooseReplacementDecision extends DecisionBase {
  kind: 'chooseReplacement';
  /** `klass` (M6-0, m6 design 2.3, optional): the CR 616.1a-e class of the option (0 self-replacement ... 4 any other), for a client to group them. */
  options: { id: string; label: string; klass?: 0 | 1 | 2 | 3 | 4 }[];
}

/**
 * The engine does not understand this effect. Players resolve it by hand, using manual
 * adjustment operations, and then confirm. Never silently skipped.
 */
export interface ManualResolveDecision extends DecisionBase {
  kind: 'manualResolve';
  sourceName: string;
  text: string;
  /** The spell or ability that is resolving right now: it leaves the stack by itself, so manual ops may not move it. */
  resolvingId?: ObjectId;
  /** The permanent the text is about, when no spell or ability is resolving: a permanent that entered with counters to be added by hand (CR 614.1c). */
  subjectId?: ObjectId;
  /** Names bound so far in this resolution, with the objects' display names (design 10.5). */
  bound?: { name: string; objects: string[] }[];
  /** Sentences of the ability already resolved automatically (display text), in order. */
  done?: string[];
  /** The unit is a manual shield: after the answer a ManualReminder is created with this duration. */
  reminder?: Duration;
  /** Why the engine asks (the reason of the manual node), shown verbatim. */
  reason?: string;
  /**
   * MRE (C6 gap 6): how many steps of this resolution were already applied ("Apply now", an answer with `continue: true`); absent on the first prompt.
   * The game state that comes with the decision already shows them (a drawn card is in the hand), and they are logged. Answering with `continue: true`
   * again is refused once `step` reaches MANUAL_MAX_STEPS - 1.
   */
  step?: number;
}

/**
 * MRE (C6 gap 6): the most prompts one manual resolution may take (the first one and every re-issue after an answer with `continue: true`). The whole action is
 * re-run from its base state for each answer (the decision model), so the bound keeps a runaway "Apply now" loop cheap; the last prompt can only be confirmed.
 */
export const MANUAL_MAX_STEPS = 50;

/** CR 601.2d: the caster divides damage or counters among the announced targets; each gets at least 1. */
export interface ChooseDivisionDecision extends DecisionBase {
  kind: 'chooseDivision';
  what: 'damage' | 'counters' | 'other';
  total: number;
  /** edh-perms-22 (CR 601.2d): the amounts add up to `total` or to less ("up to that many"), each target still gets at least 1. */
  upTo?: true;
  targets: { id: ObjectId | PlayerId; label: string }[];
}

/** CR 607.2d, 608.2d: name a card, a creature type, a basic land type ... from a searchable list. */
export interface ChooseNameDecision extends DecisionBase {
  kind: 'chooseName';
  what: 'cardName' | 'creatureType' | 'cardType' | 'landType' | 'planeswalkerType'; // edh-d-94: 'planeswalkerType' (CR 205.3j)
  /** Closed list for types; for card names the whole local Oracle name index (the UI searches it). */
  options?: string[];
  /**
   * std-rx28 INTERFACE CHANGE (additive): of a card name, only the name of a land card ('land': "choose a land card name", Petrified Hamlet) or of a nonland card
   * ('nonland': "choose a nonland card name", Skyseer's Chariot; CR 201.3). The UI searches only such names; the engine refuses a name that the game's own cards
   * show to be of the other kind (core/validate.ts; a card that is not in the game has no object the choice could affect).
   */
  /** edh-next-146 (CR 201.3): 'creature', "choose a creature card name" (Psychic Paper): the name of a creature card (checked as 'land' is). */
  cardKind?: CardNameKind; // edh-e-8: also 'artifact' and 'nonartifactNonland' (CR 201.3; Dispossess, Lost Legacy)
}

/**
 * M11-0 (m11 design 4.3): the owner of a commander chooses whether it goes to the command zone (CR 903.9). Asked of the commander's OWNER.
 *  - `rule: '903.9b'`: the commander would be put into its owner's hand or library (`zone`) from anywhere; it may be put into the command zone instead. A
 *    replacement effect that may apply more than once to the same event (an exception to CR 614.5); asked after any CR 616.1 ordering put it next.
 *  - `rule: '903.9a'`: the commander was put into a graveyard or exile (`zone`) since the last time state-based actions were checked; its owner may put
 *    it into the command zone. A state-based action (CR 704.6d), asked while state-based actions are performed (CR 704.3).
 * Answer `{ kind: 'commanderZone', command: true }` to put it into the command zone. Emitted from M11-1 (nothing asks it before).
 */
export interface CommanderZoneDecision extends DecisionBase {
  kind: 'commanderZone';
  /** The commander object: where it is now (903.9a) or before the move (903.9b). */
  object: ObjectId;
  /** Its card (CR 903.3: the designation belongs to the card). */
  card: CardId;
  rule: '903.9a' | '903.9b';
  /** 903.9b: the zone it would be put into; 903.9a: the zone it is in. */
  zone: 'hand' | 'library' | 'graveyard' | 'exile';
  /** What moved it, in words ("destroyed", "lethal damage", "drawn"); absent when the cause has no plain word. */
  how?: string;
  /** The spell or ability that moved it, with its controller ("Doom Blade (Bob)"); absent outside a resolution. */
  by?: string;
  /** 903.9b into a library: where in it the commander would go (an index counts from the top, 0 = top). */
  libraryPlace?: 'top' | 'bottom' | 'shuffled' | number;
}

/**
 * Shortcuts INTERFACE CHANGE (additive; docs/design/shortcuts.md 3): CR 733.2b, another player answers a proposed shortcut
 * (`Action` 'shortcut'). Asked of each other player still in the game, in turn order after the proposer; never cancellable. Answer
 * `{ kind: 'shortcut' }` to let it run (the shortcut passes for this player wherever it would), or `{ kind: 'shortcut', stop: { pass, step } }` to take
 * priority the first time this player would receive it at or after step `step` of pass `pass` (`1 <= pass <= times`, `1 <= step <= steps.length`).
 */
export interface ShortcutDecision extends DecisionBase {
  kind: 'shortcut';
  proposer: PlayerId;
  times: number;
  /** The proposer's steps of one pass, in words, in order (public: each is an action everybody saw happen). */
  steps: string[];
}

/**
 * INTERFACE CHANGE (additive): CR 733.4, 104.4b, another player answers a proposed draw by loop (`Action` 'proposeDraw').
 * Asked of each other player still in the game, in turn order after the proposer; never cancellable. Answer `{ kind: 'drawOffer', accept: true }` to agree
 * that the game is a draw, `accept: false` to play on (the proposal ends there).
 */
export interface DrawOfferDecision extends DecisionBase {
  kind: 'drawOffer';
  proposer: PlayerId;
  /** Whether the game had already been in this very position (life totals aside) at an earlier priority of the loop (core/loop-history.ts). */
  repeated: boolean;
}

export type Decision =
  | PriorityDecision
  | PlayFirstDecision
  | MulliganDecision
  | ChooseObjectsDecision
  | YesNoDecision
  | ChooseOptionDecision
  | ChooseNumberDecision
  | ChooseColorDecision
  | OrderDecision
  | ChooseTargetsDecision
  | PayCostDecision
  | DeclareAttackersDecision
  | DeclareBlockersDecision
  | AssignDamageDecision
  | ChooseReplacementDecision
  | ManualResolveDecision
  | ChooseDivisionDecision
  | ChooseNameDecision
  | CommanderZoneDecision
  | ShortcutDecision
  | DrawOfferDecision;

export type DecisionKind = Decision['kind'];

/** Zones a manual `move` may use. */
export const MANUAL_MOVE_ZONES: readonly string[] = ['hand', 'battlefield', 'graveyard', 'exile', 'libraryTop', 'libraryBottom'];

/** A manual adjustment used to resolve effects the engine does not understand. */
export type ManualOp =
  /** `attachTo`: an Aura (or Equipment...) put onto the battlefield without being cast enters attached to this object or player (CR 303.4f); only with `to: 'battlefield'`. */
  | { op: 'move'; object: ObjectId; to: 'hand' | 'battlefield' | 'graveyard' | 'exile' | 'libraryTop' | 'libraryBottom'; attachTo?: ObjectId | PlayerId }
  | { op: 'life'; player: PlayerId; delta: number }
  /** Counters on an object, or poison counters on a player (`object` is then a player id and `counter` is "poison", CR 122.1f). */
  | { op: 'counters'; object: ObjectId | PlayerId; counter: string; delta: number }
  | { op: 'tap'; object: ObjectId; tapped: boolean }
  | { op: 'draw'; player: PlayerId; count: number }
  | { op: 'shuffle'; player: PlayerId }
  | { op: 'control'; object: ObjectId; player: PlayerId }
  | { op: 'damage'; target: ObjectId | PlayerId; amount: number }
  /** Attach an Aura / Equipment / Fortification to an object or player, or detach it (`to: null`). Equip and "put onto the battlefield attached" until milestone 5. */
  | { op: 'attach'; object: ObjectId; to: ObjectId | PlayerId | null }
  /** Add mana to a player's pool (CR 106.3): rituals and loyalty abilities that add mana, or a mana ability the engine can't run. */
  | { op: 'mana'; player: PlayerId; types: ManaType[]; snow?: boolean }
  /** Create a token (CR 111): its characteristics are the ones the effect states. `typeLine` as printed on a token ("Token Creature - Soldier" with an em dash), `text` is its rules text. */
  /**
   * `attacking`: "enters tapped and attacking": the token becomes an attacking creature (CR 508.4) attacking this player, or with `true` what its controller
   * chooses among the defending players and their planeswalkers and battles. Outside combat, or under a player who isn't attacking, it only enters (CR 506.3a, 508.4a).
   */
  | { op: 'token'; player: PlayerId; name: string; typeLine: string; power?: string; toughness?: string; colors?: ('W' | 'U' | 'B' | 'R' | 'G')[]; text?: string; tapped?: boolean; attacking?: PlayerId | true }
  /**
   * INTERFACE CHANGE (additive): discard a card from its owner's hand (CR 701.9a). A discard, not a plain move: "whenever a player discards" triggers and madness
   * (CR 702.35a) see it, as for a card's own discard.
   */
  | { op: 'discard'; object: ObjectId }
  /**
   * INTERFACE CHANGE (additive): a token that's a copy of a permanent (CR 707.2, 111.1), created under `player`'s control. `haste`: "except it has haste" (CR 707.9a,
   * 702.10). `atNextEndStep`: "Sacrifice it" or "Exile it at the beginning of the next end step", a delayed triggered ability (CR 603.7): Kiki-Jiki, Splinter Twin,
   * Saheeli Rai.
   */
  | { op: 'tokenCopy'; object: ObjectId; player: PlayerId; haste?: boolean; atNextEndStep?: 'sacrifice' | 'exile' }
  /** INTERFACE CHANGE (additive): sacrifice a permanent the resolving player controls (CR 701.21a): a sacrifice, not a plain move, so "whenever you sacrifice" triggers see it. */
  | { op: 'sacrifice'; object: ObjectId }
  /**
   * INTERFACE CHANGE (additive): the resolving player looks at the top `count` cards of `player`'s library (CR 701.20e), or with `reveal` every player sees them
   * (CR 701.20a). The cards stay where they are; a later step of the same resolution can name them.
   */
  | { op: 'look'; player: PlayerId; count: number; reveal?: boolean }
  /**
   * INTERFACE CHANGE (additive): "you may play it" (CR 601.2, 305.1): `player` may play the card from the zone it is in until `until` ends ("this turn", "until the end
   * of your next turn", or no stated duration: while it stays in that zone, CR 400.7). The usual timing and costs apply.
   */
  | { op: 'mayPlay'; object: ObjectId; player: PlayerId; until: 'endOfTurn' | 'endOfNextTurn' | 'permanent' }
  /** INTERFACE CHANGE (additive): the resolving player casts the card now, as the text instructs (CR 608.2g, unverified), with `free` without paying its mana cost (CR 118.9). */
  | { op: 'cast'; object: ObjectId; free?: boolean }
  | { op: 'note'; text: string };

export type DecisionAnswer =
  | { kind: 'playFirst'; player: PlayerId }
  | { kind: 'mulligan'; keep: boolean }
  | { kind: 'chooseObjects'; ids: ObjectId[] }
  | { kind: 'yesNo'; yes: boolean }
  | { kind: 'chooseOption'; ids: string[] }
  | { kind: 'chooseNumber'; n: number }
  | { kind: 'chooseColor'; color: ManaType }
  | { kind: 'order'; ids: string[] }
  | { kind: 'chooseTargets'; targets: TargetChoice[] }
  /**
   * INTERFACE CHANGE (additive), CR 601.2g-h: `avoid`: mana sources the automatic payment uses only when no payment of the same cost without them exists
   * (the player keeps them for something else; among equal payments only). Absent: the engine's choice.
   */
  | { kind: 'payCost'; auto: true; avoid?: ObjectId[] }
  | {
    kind: 'payCost';
    auto: false;
    /**
     * `color`: the type of every mana the activation adds that may be one of several. `colors` (additive, CR 106.1, 605.3a): the type of each mana it adds,
     * in `adds` order ("Add {W}{W}, {W}{B}, or {B}{B}" with ['W', 'B'] adds {W}{B}); it takes priority over `color`.
     */
    activations: { objectId: ObjectId; abilityKey: string; color?: ManaType; colors?: ManaType[] }[];
    lifeForPhyrexian?: number[];
    /** Indices into the mana pool (after the activations) that may be spent; the rest stays. Omit to let the engine choose (CR 601.2h). */
    spendPool?: number[];
  }
  /** edhv31 (CR 702.22c): `bands`: the attacking bands (creatures with banding and up to one without, all attacking the same defender); absent = no band. */
  | { kind: 'declareAttackers'; attacks: { attacker: ObjectId; defender: PlayerId | ObjectId }[]; bands?: ObjectId[][] }
  | { kind: 'declareBlockers'; blocks: { blocker: ObjectId; attacker: ObjectId }[] }
  | { kind: 'assignDamage'; amounts: { id: ObjectId | PlayerId; amount: number }[] }
  | { kind: 'chooseReplacement'; id: string }
  /**
   * MRE (C6 gap 6): `continue: true` applies `ops` now and keeps resolving by hand: the engine re-issues the manualResolve decision (a new id, `step` + 1)
   * with the game after them, until an answer without it (or `continue: false`) confirms. Each answer's ops must not be empty when it continues.
   */
  | { kind: 'manualResolve'; ops: ManualOp[]; continue?: boolean }
  | { kind: 'chooseDivision'; amounts: number[] }
  | { kind: 'chooseName'; name: string }
  /** M11-0: CR 903.9a-b: `command: true` puts the commander into the command zone; false lets it stay in (903.9a) or go to (903.9b) `zone`. */
  | { kind: 'commanderZone'; command: boolean }
  /** Shortcuts (CR 733.2b): accept the proposed shortcut, or name the point where this player wants priority instead of being passed for. */
  | { kind: 'shortcut'; stop?: { pass: number; step: number } }
  /** CR 733.4: accept the proposed draw by loop, or decline it. */
  | { kind: 'drawOffer'; accept: boolean };

export type AnswerFor<K extends DecisionKind> = Extract<DecisionAnswer, { kind: K }>;
