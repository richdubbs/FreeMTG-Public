/**
 * The cost model (CR 118, 601.2f): a CostPlan is the total cost of a spell or ability once X, optional
 * additional costs and alternative costs are fixed. This module builds plans and answers "could this
 * player pay it right now?" without changing the game (used by legalActions and the early checks
 * in cast/activate). Paying is in pay.ts and pay-parts.ts. Owner: WP7.
 */
import type { CostDef, CostPart, KeywordActionName, ObjectFilter, TokenDef } from '../types/ability';
import type { ObjectId, PlayerId } from '../types/ids';
import { COLOR_NAMES, formatManaSymbol, type Color, type OnlyXColors, type ManaCost, type ManaSymbol, type ManaType } from '../types/mana';
import type { GameState } from '../types/state';
import { evalCount } from '../effects/eval';
import { charsOfObject } from './characteristics';
import { deny, type Denial } from './denial';
import { lifeBudget } from './life';
import { playerRestricted } from './restrictions';
import { cantDo, costUseDenial } from './cant';
import { removableCounters, stunRemovalDenial } from './counters';
import { countersAmong, countersFor, findAssignment, isPickPart, pickCandidates, pickFeasible, type PickPart } from './cost-pick';
import { filterMentionsX, fixX, relaxUnannouncedX } from './filter-env';
import { costKindOf, manaSources, unusableManaSources, type SpendContext } from './sources';
import { summoningSickWhenWords } from './timing';

/** Pick parts may carry the objects the player already chose (a payment option such as convoke or delve names them while the total cost is being built). */
interface Chosen {
  chosen?: ObjectId[];
  /** "Any number of": the count is chosen by the player when the cost is announced (CR 601.2b); until then `count` is 0 (`resolveAnyCounts` in rules/pay.ts). */
  any?: boolean;
}

/**
 * A cost part with every `Count` and `Quantity` resolved to a number (done once X is fixed, CR 601.2f). A `CostPart` the build can't pay (a computed count, an
 * action it doesn't implement, a form it doesn't honor) becomes a `manual` plan part: the cost can't be paid automatically, so the spell or ability is not
 * offered, never silently free. `confirm` is different: it is the `manual` CostPart of the model, a cost word the compiler didn't understand, which the controller
 * confirms having paid by hand (declining cancels, CR 734.1).
 */
export type PlanPart =
  | (Chosen & { kind: 'sacrifice'; filter: ObjectFilter; count: number; self?: boolean; distinctNames?: true; atLeast?: number; all?: true; half?: 'up'; /** edh-next-144: "up to N" */ atMost?: number; totalPower?: number }) // edh-next-147: `totalPower`, a threshold part (cost-pick.ts) // edh-next-106: `half`; r3-cost; edh-next-45: `all`: no two with the same name (cost-pick.ts); std-mana-1: `atLeast`
  | { kind: 'payLife'; amount: number }
  | { kind: 'rollDie'; sides: number } // edh-d-49 (CR 706.2, 118.3): rolling a die is the cost (Clay Golem)
  /** edh-top-15 (CR 701.3d, 118.3): unattach the permanent the part names (the source, or the Equipment that granted the ability); it must be attached to something. */
  | (Chosen & { kind: 'unattach'; filter: ObjectFilter; count: number; self?: boolean })
  | (Chosen & { kind: 'discard'; filter?: ObjectFilter; count: number; random?: boolean; self?: boolean; hand?: boolean; sameName?: true; distinctNames?: true }) // edh-next-90: all with different names; edh-c-111: all with the same name (cost-pick.ts)
  /** FAST5X E13: 'battlefield' (self, or a permanent you control), `orGraveyard` (craft materials, CR 702.167a-b), `atLeast` ("N or more", CR 601.2b). */
  | (Chosen & { kind: 'exileFrom'; zone: 'graveyard' | 'hand' | 'battlefield' | 'stack'; filter?: ObjectFilter; count: number; self?: boolean; orGraveyard?: true; atLeast?: number; link?: string; total?: number; symbolTotal?: { color: Color; atLeast: number }; /** edh-d-100: a total mana value of at least this (CR 202.3) */ mvTotal?: { atLeast: number }; /** edh-d-100: at least this many card types among them (CR 205.2a) */ typesAmong?: { atLeast: number }; /** edhe7: the top card of the filter in your graveyard (CR 404.2); edh-d-107: the top `count` cards */ top?: true; /** edh-d-107: from any player's graveyard (CR 118.3) */ anyGraveyard?: true; /** edh-d-107: all from one graveyard */ singleGraveyard?: true; /** edh-j-311 (CR 601.2b, 118.3): the card exiled is chosen as the cost is announced and its mana cost is paid too (rules/pay.ts#resolvePayItsManaCost) */ payManaCost?: true; /** edh-k-35 (CR 702.167a, 205.2a): all the objects exiled share a card type (rules/cost-pick.ts) */ shareCardType?: true }) // `link`: FAST5 T59 (CR 607.2q); `total`: std-costs-1, the exact total mana value of the objects (rules/cost-pick.ts)
  /** `waterbend`: FAST5X E10, the artifacts and creatures tapped to pay generic mana of a waterbend cost (CR 701.67a; not a "tapped creature" of the cost). */
  | (Chosen & { kind: 'tapUntapped'; filter: ObjectFilter; count: number; other?: boolean; waterbend?: true; /** edh-b-37: the tapped permanents share a creature type (rules/cost-pick.ts) */ shareCreatureType?: true })
  | (Chosen & { kind: 'tapPower'; filter: ObjectFilter; power: number; other?: boolean; as?: 'crew' | 'saddle' }) // `as`: FAST5X E3 (CR 702.122a, 702.171a)
  /** p2-cost-parts-1 (CR 118.3, 701.26b): untap `count` tapped permanents you control of the filter (paid with the tap costs, rules/pay.ts). */
  | (Chosen & { kind: 'untapTapped'; filter: ObjectFilter; count: number })
  | (Chosen & { kind: 'gainControl'; filter: ObjectFilter; count: number }) // edh-k-14
  /** r3-cost: `among`, "from among <permanents>": `count` counters in all from any of them (rules/pay-parts.ts#removeCountersAmong, CR 118.3). */
  | { kind: 'removeCounters'; counter: string; count: number; filter?: ObjectFilter; among?: true }
  | { kind: 'putCounters'; counter: string; count: number; self?: boolean; filter?: ObjectFilter }
  | (Chosen & { kind: 'returnToHand'; filter: ObjectFilter; count: number; self?: boolean; beamUp?: true }) // trek-1: `beamUp`, a beam me up cost (rules/cant.ts)
  /** trek-9 (CR 118.3, 401.4): the source itself, from your graveyard, to the top or the bottom of its owner's library. */
  | (Chosen & { kind: 'putIntoLibrary'; zone: 'graveyard' | 'battlefield'; self: true; position: 'top' | 'bottom' })
  | (Chosen & { kind: 'reveal'; filter?: ObjectFilter; count: number; self?: boolean; hand?: true; shareColor?: true }) // edh-j-110: `shareColor`, "that share a color" (CR 105.1); edh-next-117: `hand`, "reveal your hand" (every card, none chosen)
  /** edh-d-54 (CR 118.3, 400.3, 401.4): cards of the filter from exile (any owner the filter names) or your hand go to their owner's graveyard or the top of their owner's library. */
  | (Chosen & { kind: 'moveCards'; from: 'exile' | 'hand' | 'graveyard'; filter?: ObjectFilter; count: number; to: 'graveyard' | 'libraryTop' | 'libraryBottom'; singleGraveyard?: true })
  | { kind: 'mill'; count: number }
  | { kind: 'draw'; count: number } // edh-c-48 (CR 702.24a, 121.2): drawing cards is the cost
  | { kind: 'payEnergy'; amount: number }
  | { kind: 'addMana'; mana: ManaType[] } // edh-mana-keywords-12 (CR 702.24a, 106.4): adding mana is the cost
  /** CR 701.59a: exile cards from your graveyard with total mana value N or greater. */
  | (Chosen & { kind: 'collectEvidence'; amount: number; link?: string }) // `link`: std-rx27 (CR 607.2a)
  /** FAST5X E11, CR 701.4a: behold N [quality]: reveal such cards from your hand or choose such permanents you control (and exile them, `exile`). */
  | (Chosen & { kind: 'behold'; filter: ObjectFilter; count: number; exile?: boolean; link?: string })
  /** std-costs-2 (CR 601.2b, 601.2h): choose N objects, each matching one of the filters (each names its zone); nothing happens to them (`CostsPaid.chosenObjects`). */
  | (Chosen & { kind: 'chooseObject'; filters: ObjectFilter[]; count: number })
  /** CR 701.61a: exile three cards from your graveyard or sacrifice a Food. */
  | { kind: 'forage' }
  /** FAST5X E28, CR 701.43a: "Exert ~": the source won't untap during your next untap step (rules/pay-parts.ts#exertForCost); only a permanent on the battlefield (CR 701.43c). */
  | { kind: 'exert' }
  /**
   * FAST5X E10, CR 701.67a-b: "waterbend {N}". Its N generic mana is in the plan's `mana` (planFromCostDef adds it, so cost changes apply to the total cost,
   * CR 601.2f); this part says that up to N of the generic mana of the total may be paid by tapping untapped artifacts and creatures, each one paying {1}
   * (`waterbendWith`). Resolved before the payment (rules/pay.ts#resolveWaterbend): it becomes a chosen `tapUntapped` part and less mana.
   */
  | { kind: 'waterbend'; amount: number }
  /** FAST5X E27 (CR 122.1f, 702.21a): the paying player gets this many poison counters. */
  | { kind: 'getCounters'; counter: 'poison'; amount: number }
  /** edh-cast-14 (CR 118.1, 119.7; Invigorate): the paying player chooses an opponent, who gains this much life as the cost is paid (rules/pay-parts.ts). */
  | { kind: 'opponentGainsLife'; amount: number }
  /** edh-g-11 (CR 118.1, 111.2; Varchild's War-Riders): the paying player chooses an opponent, who creates this token as the cost is paid (rules/pay-parts.ts). */
  | { kind: 'opponentCreatesToken'; token: TokenDef }
  /** edh-e-16 (CR 118.1, 119.3; Reverent Silence): every other player gains this much life as the cost is paid (rules/pay-parts.ts). */
  | { kind: 'eachOtherGainsLife'; amount: number }
  /** edh-d-74 (CR 701.13a, 118.3; Thought Lash): the top cards of the payer's library are exiled as the cost is paid (rules/pay-parts.ts). */
  | { kind: 'exileTop'; count: number }
  /** edh-d-74 (CR 705.1-705.2, 118.3; Karplusan Minotaur): the payer flips a coin as the cost is paid (rules/pay-parts.ts). */
  | { kind: 'flipCoin' }
  /**
   * FAST5X E27 (CR 601.2b, 602.2b, 118.12a): pay ONE of these costs, the player's choice among those they can pay. A plan with one is payable when some option
   * is (`planDenial`); rules/pay.ts#resolveOneOf replaces it with the chosen option before anything is paid.
   */
  | { kind: 'oneOf'; options: CostPlan[] }
  /** std-combat-5 (CR 608.2d, 118.3): reveal the value the source's choice `link` holds (rules/pay-parts.ts). */
  | { kind: 'revealChosen'; link: string; what: 'creatureType' | 'player' }
  /** edh-k-1103 (CR 601.2b, 602.2b, 118.3; Phyrexian Splicer): the ability's controller names one of the options as the ability is announced (actions/activate.ts); paying it changes nothing. */
  | { kind: 'chooseOption'; link: string; options: string[] }
  | { kind: 'confirm'; text: string }
  | { kind: 'manual'; text: string };

/** Every `CostPart` kind of the model, by its capability name `cost:<kind>` (design 5.2). All of them can be paid; the value forms they can't pay are not in `COST_FORMS`. */
export const COST_PART_IMPLS: Readonly<Record<CostPart['kind'], true>> = {
  sacrifice: true, unattach: true /* edh-top-15 */, payLife: true, rollDie: true /* edh-d-49 */, discard: true, exileFrom: true, tapUntapped: true, tapPower: true, removeCounters: true, putCounters: true, returnToHand: true,
  gainControl: true /* edh-k-14 */, reveal: true, mill: true, draw: true /* edh-c-48 (CR 702.24a, 121.2) */, payEnergy: true, action: true, manual: true, behold: true,
  getCounters: true, oneOf: true, // FAST5X E27
  chooseObject: true, // std-costs-2 (CR 601.2b, 601.2h)
  revealChosen: true, // std-combat-5
  chooseOption: true, // edh-k-1103 (CR 601.2b, 602.2b)
  untapTapped: true, // p2-cost-parts-1 (CR 118.3, 701.26b)
  putIntoLibrary: true, // trek-9 (CR 118.3, 401.4)
  moveCards: true, // edh-d-54 (CR 118.3, 400.3, 401.4)
  addMana: true, // edh-mana-keywords-12 (CR 702.24a, 106.4)
  opponentGainsLife: true, // edh-cast-14 (CR 118.1, 119.7)
  opponentCreatesToken: true, // edh-g-11 (CR 118.1, 111.2)
  eachOtherGainsLife: true, // edh-e-16 (CR 118.1, 119.3)
  exileTop: true, flipCoin: true, // edh-d-74 (CR 701.13a, 705.1, 118.3)
};

/** The keyword actions this build can pay as a cost (capabilities `cost:action.<name>`). `exert`, `behold` and the like stay manual until their keyword action exists. */
export const COST_ACTIONS: readonly KeywordActionName[] = ['collectEvidence', 'forage', 'blight', 'waterbend', 'exert' /* FAST5X E28: CR 701.43a */];


/**
 * The VALUE FORMS of those kinds this build can pay, WITHOUT the `cost:` prefix (design 5.2, WP0 review; names in model/forms.ts `costPartForms`):
 * `discard.self` (cycling), `discard.hand`, `removeCounters.filter`, `tapUntapped.other`, and one `action.<name>` per keyword action of `COST_ACTIONS`.
 * `count.any` ("any number of": the player chooses the count when the cost is announced, CR 601.2b). Not here: `count.quantity` (a computed count: it waits for
 * WP4's `evalCount`) and `exileFrom.zone`
 * (a zone other than graveyard or hand): a cost that uses one stays a manual plan part and the spell or ability is not offered.
 */
export const COST_FORMS: readonly string[] = [
  'count.any', 'discard.self', 'discard.hand', 'reveal.hand' /* edh-next-117 */, 'removeCounters.filter', 'tapUntapped.other', ...COST_ACTIONS.map((a) => `action.${a}`),
  // CLOUD std-ecl: "Remove two counters from this creature" (no kind named): counters of any kinds, the payer's choice (CR 122.1, 118.3; rules/pay-parts.ts)
  // (cloud std-spm wrote the same cost; this one implementation serves both)
  'removeCounters.any',
  // r3-cost: "Remove two +1/+1 counters from among artifacts you control" (CR 118.3, 122.1): in all, from any of them (rules/pay-parts.ts#removeCountersAmong)
  'removeCounters.among',
  // p2-counters-move-2: "Remove all charge counters from ~" (CR 118.3, 107.3a): the ability's X, fixed to the counters of that kind on ~ (actions/activate.ts#fixedCounterX)
  'removeCounters.all',
  // edh-d-111: "Remove one or more +1/+1 counters from ~" (CR 107.1c, 107.3a, 602.2b): the ability's X, announced at least 1 (actions/activate.ts#leastX)
  'removeCounters.oneOrMore',
  // r3-cost: "Sacrifice three artifact tokens with different names" (CR 118.3, 201.2): rules/cost-pick.ts#findAssignment picks objects with different names
  'sacrifice.distinctNames',
  // std-mana-1: "Sacrifice one or more artifacts" (CR 601.2b, 118.3): announced, at least `atLeast` (rules/pay.ts#resolveAnyCounts)
  'sacrifice.atLeast',
  // FAST5X E13: "Exile ~" / "Exile a <permanent> you control" (CR 118.3, 602.2), craft's materials from the battlefield and/or your graveyard (CR 702.167a-b)
  // and their "N or more" count (CR 601.2b); model/forms.ts names them, `exileZonePayable` below decides what is paid
  'exileFrom.battlefield', 'exileFrom.orGraveyard', 'exileFrom.atLeast',
  // r5-mech: "you may exile ~ and four cards named ~ from your graveyard" while the spell resolves: the spell itself, from the stack (CR 118.3, 608.2m, 608.2n)
  'exileFrom.stack',
  // std-costs-1: "Exile one or more other artifacts you control with total mana value X" (CR 118.3, 107.3a): rules/cost-pick.ts picks an exact total
  'exileFrom.totalManaValue',
  // std-cardcopy-7: "with fifteen or more black mana symbols among their mana costs" (CR 118.3, 107.4): a threshold part (rules/cost-pick.ts)
  'exileFrom.symbolTotal',
  // trek-1: the creature returned for a beam me up cost (Star Trek; CR 702 rule number unverified): rules/cost-pick.ts#costUse asks rules/cant.ts for `beBeamedUp`
  'returnToHand.beamUp',
  // edh-c-111: "Discard two nonland cards with the same name" (CR 118.3, 201.2): rules/cost-pick.ts#findAssignment picks cards of one name
  'discard.sameName',
  // edh-next-90: "Discard three cards with different names" (CR 118.3, 201.2): rules/cost-pick.ts#findAssignment picks cards of different names
  'discard.distinctNames',
  // edh-next-45: "Sacrifice all creatures you control" (CR 601.2b, 118.3): every candidate pays (rules/pay.ts#resolveAnyCounts)
  'sacrifice.all',
  // edh-next-106: "Sacrifice half the lands you control, rounded up" (CR 601.2b, 118.3, 107.1a): rules/pay.ts#resolveAnyCounts counts the candidates
  'sacrifice.half',
  // edh-next-135: "Reveal the player you chose" (CR 608.2d, 118.3; Stalking Leonin): the player a secret choice holds (rules/pay-parts.ts)
  'revealChosen.player',
  // edh-next-144: "Sacrifice up to three permanents" (CR 601.2b, 118.3): announced, at most `atMost` (rules/pay.ts#resolveAnyCounts)
  'sacrifice.atMost',
  'sacrifice.totalPower', // edh-next-147
  // edh-d-100: "with total mana value 30 or greater" (CR 118.3, 202.3): a threshold part (rules/cost-pick.ts)
  'exileFrom.mvTotal',
  // edh-d-100: "with four or more card types among them" (CR 118.3, 205.2a): a threshold part counting the union of card types (rules/cost-pick.ts)
  'exileFrom.typesAmong',
  // edh-e-37: "Put a card from your graveyard on the bottom of your library" (CR 118.3, 401.4): rules/pay-parts.ts moves each picked card to the bottom of its owner's library
  'moveCards.libraryBottom',
  // edh-j-315: "Put two cards from a single graveyard on the bottom of their owner's library" (CR 404.1, 401.4): the cards of one player's graveyard (rules/cost-pick.ts)
  'moveCards.singleGraveyard',
  // edhe7: "Exile the top creature card of your graveyard" (CR 404.2, 118.3): the one card on top of the matching cards (rules/cost-pick.ts)
  'exileFrom.top',
  // edh-d-107: "Exile the top three black cards of your graveyard" (CR 404.2, 118.3): the N topmost cards of the filter (rules/cost-pick.ts)
  'exileFrom.topCount',
  // edh-d-107: "Exile a Fungus card from a graveyard" / "Exile two creature cards from a single graveyard" (CR 118.3, 404.1): cards of any graveyard, all of one graveyard (rules/cost-pick.ts)
  'exileFrom.anyGraveyard', 'exileFrom.singleGraveyard',
  'exileFrom.payItsManaCost', // edh-j-311 (CR 601.2b, 118.3, 202.1)
  'exileFrom.shareCardType', // edh-k-35 (CR 702.167a, 205.2a)
  // edh-b-32: "Exile an instant or sorcery spell you control" (CR 118.3, 112.1, 400.7; Nivmagus Elemental): a spell on the stack that you control (rules/cost-pick.ts)
  'exileFrom.stackSpell',
  // edh-b-37: "Tap two untapped creatures you control that share a creature type" (CR 118.3, 205.3m; Weight of Conscience): rules/cost-pick.ts picks permanents with a common creature type
  'tapUntapped.shareCreatureType',
  // edh-j-110: "Reveal two cards from your hand that share a color" (CR 118.3, 105.1): rules/cost-pick.ts picks cards with a color in common
  'reveal.shareColor',
];

/**
 * FAST5X E13: the zones an `exileFrom` part can be paid from: your graveyard or hand (CR 118.3: only your own cards), and the battlefield for the source itself
 * ("Exile ~", CR 602.2), for permanents the filter says you control ("Exile a creature you control"), or for craft's materials (`orGraveyard`, CR 702.167a).
 * The same test as model/forms.ts#costPartForms (`cost:exileFrom.zone` otherwise).
 */
export function exileZonePayable(part: Extract<CostPart, { kind: 'exileFrom' }>): boolean {
  if (part.orGraveyard) return part.zone === 'battlefield' && part.self !== true;
  if (part.zone === 'graveyard' || part.zone === 'hand') return true;
  // r5-mech: a resolving spell exiling itself (CR 608.2m, 608.2n); edh-b-32: or spells of a description that you control (Nivmagus Elemental)
  if (part.zone === 'stack') return part.self === true || (part.filter?.stackKind === 'spell' && part.filter.controller === 'you');
  return part.zone === 'battlefield' && (part.self === true || part.filter?.controller === 'you');
}

export interface CostPlan {
  /** Mana symbols with X substituted. Empty = no mana to pay. */
  mana: ManaSymbol[];
  /** {T} / {Q} of the source of an ability (CR 602.1a). */
  tap: boolean;
  untap: boolean;
  /** Loyalty cost of a planeswalker ability: +N adds, -N removes counters (CR 606.4). */
  loyalty?: number;
  other: PlanPart[];
  /** What the mana is for (the spell, or the source of the ability): restricted mana ("only to cast creature spells", CR 106.6) pays only where it allows. */
  spend?: SpendContext;
  /** FAST5X E10: how many waterbend costs this plan pays (after rules/pay.ts#resolveWaterbend): each is "you waterbend" once it is paid (CR 701.67c). */
  waterbends?: number;
  /** edh-mana-keywords-8 (CR 702.51a): the creatures the caster named to convoke this spell (applyPaymentOptions), kept in `CostsPaid.convoked`. */
  convoked?: ObjectId[];
  /** edh-j-311: the cost changes of other objects, to apply again (to `raw`, the plan before them) once the card of an "exile a card and pay its mana cost" part is chosen. */
  late?: { apply: (plan: CostPlan) => CostPlan; raw: CostPlan };
}

/** Short description of a cost part this engine build cannot pay (the text of its manual plan part). */
function unavailableText(part: CostPart): string {
  switch (part.kind) {
    case 'manual': return part.text;
    case 'tapPower': return 'Tap untapped creatures you control with total power N or more';
    case 'putCounters': return `Put ${part.counter} counters`;
    case 'payEnergy': return 'Pay energy';
    case 'reveal': return part.hand === true ? 'Reveal your hand' : 'Reveal a card from your hand';
    case 'mill': return 'Mill cards';
    case 'draw': return 'Draw cards';
    case 'action': return `Perform the keyword action ${part.action}`;
    default: return `Pay ${part.kind}`;
  }
}

/**
 * X while a cost is built: the announced number (CR 107.3a), or `'unannounced'` for a check made before X is announced (CR 601.2b: modes and optional costs
 * come first; the legality check, CR 601.3, 602.5). Unannounced, an {X} in the mana and a count of X are 0 (the announcement that always exists, CR 107.3b),
 * and an X inside a part's filter is relaxed ("sacrifice an artifact with mana value X" is "sacrifice an artifact": some X may fit, WP30 review).
 */
export type CostX = number | 'unannounced';

/** One `CostPart` of the model as a plan part, or as a manual part when it uses something this build cannot pay. */
export function toPlanPart(part: CostPart, xs: CostX): PlanPart {
  const manual = (): PlanPart => ({ kind: 'manual', text: unavailableText(part) });
  const x = typeof xs === 'number' ? xs : 0;
  /** CR 601.2f: the total cost is locked in with the announced X, so an X in a part's filter is that number (WP30; the filter is then read by cost-pick.ts). */
  const fx = <F extends ObjectFilter>(f: F): F => (xs === 'unannounced' ? (relaxUnannouncedX(f) as F) : fixX(f, x));
  const n = (c: Parameters<typeof evalCount>[0]): number | null => {
    try {
      const v = evalCount(c, { x });
      return Number.isFinite(v) ? v : null; // "any number" is read by `counted` below; a computed quantity needs the evaluators of WP4
    } catch {
      return null;
    }
  };
  /** The count of a part that picks objects: a number, or 0 with `any` when the player chooses it (CR 601.2b). null = can't be read. */
  const counted = (c: Parameters<typeof evalCount>[0]): { count: number; any?: true } | null => {
    if (c === 'any') return { count: 0, any: true };
    const v = n(c);
    return v === null ? null : { count: v };
  };
  switch (part.kind) {
    case 'sacrifice': {
      const c = counted(part.count);
      if (part.distinctNames === true && (c === null || 'any' in c)) return manual(); // r3-cost: a fixed number with different names only
      if (part.atLeast !== undefined && (c === null || c.any !== true)) return manual(); // std-mana-1: "N or more" is an announced count only
      // std-mana-1 (CR 601.2b, 118.3): "Sacrifice one or more artifacts": announced like "any number" but never fewer than N; until announced the plan needs N
      // edh-next-147 (CR 118.3, 701.21a; Phyrexian Dreadnought): "any number of creatures with total power N or greater": a threshold part, no number announced (rules/cost-pick.ts)
      if (part.totalPower !== undefined) return c === null || c.any !== true || part.self === true || part.distinctNames === true || part.all === true || part.half !== undefined || part.atLeast !== undefined ? manual() : { kind: 'sacrifice', filter: fx(part.filter), count: 0, totalPower: part.totalPower };
      if (part.atLeast !== undefined) return { kind: 'sacrifice', filter: fx(part.filter), count: part.atLeast, any: true, atLeast: part.atLeast };
      // edh-next-45 (CR 601.2b, 118.3; Soulblast): "Sacrifice all creatures you control": the whole set, announced by the cost itself (rules/pay.ts#resolveAnyCounts)
      if (part.all === true) return c === null || c.any !== true || part.self === true || part.distinctNames === true ? manual() : { kind: 'sacrifice', filter: fx(part.filter), count: 0, any: true, all: true };
      // edh-next-144 (CR 601.2b, 118.3; Baba Lysaga, Night Witch): "Sacrifice up to three permanents": announced like "any number", never more than N (rules/pay.ts#resolveAnyCounts)
      if (part.atMost !== undefined) return c === null || c.any !== true || part.self === true || part.distinctNames === true || part.all === true || part.half !== undefined || part.atLeast !== undefined ? manual() : { kind: 'sacrifice', filter: fx(part.filter), count: 0, any: true, atMost: part.atMost };
      if (part.half === 'up') return c === null || c.any !== true || part.self === true || part.distinctNames === true || part.all === true || part.atLeast !== undefined ? manual() : { kind: 'sacrifice', filter: fx(part.filter), count: 0, any: true, half: 'up' }; // edh-next-106
      return c === null ? manual() : { kind: 'sacrifice', filter: fx(part.filter), ...c, ...(part.self ? { self: true } : {}), ...(part.distinctNames === true ? { distinctNames: true as const } : {}) };
    }
    case 'unattach': { // edh-top-15 (CR 701.3d, 118.3): exactly one permanent
      const c = counted(part.count);
      return c === null || c.any === true || c.count !== 1 ? manual() : { kind: 'unattach', filter: fx(part.filter), ...c, ...(part.self ? { self: true } : {}) };
    }
    case 'payLife': {
      const amount = n(part.amount);
      return amount === null ? manual() : { kind: 'payLife', amount };
    }
    case 'rollDie': return Number.isInteger(part.sides) && part.sides >= 1 ? { kind: 'rollDie', sides: part.sides } : manual(); // edh-d-49 (CR 706.2): nothing to choose or lack
    case 'discard': {
      const c = counted(part.count);
      if (c === null) return manual();
      if (part.hand) return { kind: 'discard', hand: true, count: 0 }; // CR 701.9: discard your hand
      if (part.self) return { kind: 'discard', self: true, count: 1 }; // cycling: discard this card
      if (part.sameName === true && (part.random === true || !('count' in c) || typeof c.count !== 'number' || c.count < 2)) return manual(); // edh-c-111: a fixed number of two or more, chosen
      if (part.distinctNames === true && (part.random === true || part.sameName === true || !('count' in c) || typeof c.count !== 'number' || c.count < 2)) return manual(); // edh-next-90: a fixed number of two or more, chosen
      return { kind: 'discard', ...(part.filter ? { filter: fx(part.filter) } : {}), ...c, ...(part.random ? { random: true } : {}), ...(part.sameName === true ? { sameName: true as const } : {}), ...(part.distinctNames === true ? { distinctNames: true as const } : {}) };
    }
    case 'exileFrom': {
      const c0 = counted(part.count);
      if (c0 === null || !exileZonePayable(part)) return manual();
      // edh-j-311 (CR 601.2b, 118.3, 202.1; Back from the Brink): "Exile a creature card from your graveyard and pay its mana cost": one card of your graveyard, no other form
      if (part.payItsManaCost === true) {
        if (part.zone !== 'graveyard' || part.self === true || part.orGraveyard === true || part.atLeast !== undefined || c0.any === true || c0.count !== 1 || part.top === true || part.anyGraveyard === true
          || part.singleGraveyard === true || part.totalManaValue !== undefined || part.symbolTotal !== undefined || part.mvTotal !== undefined || part.typesAmong !== undefined || part.faceUp === true) return manual();
        return { kind: 'exileFrom', zone: 'graveyard', ...(part.filter ? { filter: fx(part.filter) } : {}), count: 1, payManaCost: true, ...(part.link !== undefined ? { link: part.link } : {}) };
      }
      // edh-k-35 (CR 702.167a, 205.2a; Eye of Ojer Taq): "Craft with two that share a card type": a fixed number of two or more permanents and/or graveyard cards, one card type in common; no other form
      if (part.shareCardType === true) {
        if (part.zone !== 'battlefield' || part.orGraveyard !== true || part.self === true || c0.any === true || !Number.isInteger(c0.count) || c0.count < 2 || part.atLeast !== undefined || part.top === true
          || part.anyGraveyard === true || part.singleGraveyard === true || part.totalManaValue !== undefined || part.symbolTotal !== undefined || part.mvTotal !== undefined || part.typesAmong !== undefined
          || part.payItsManaCost === true || part.faceUp === true) return manual();
        return { kind: 'exileFrom', zone: 'battlefield', ...(part.filter ? { filter: fx(part.filter) } : {}), count: c0.count, orGraveyard: true, shareCardType: true, ...(part.link !== undefined ? { link: part.link } : {}) };
      }
      // std-costs-1 (CR 118.3, 107.3a, 601.2f): "Exile one or more other artifacts you control with total mana value X": as many permanents as the player picks, at
      // least `atLeast`, whose mana values add up to exactly the announced X. Before X is announced any X may fit: the part needs `atLeast` of them.
      if (part.totalManaValue !== undefined) {
        if (part.zone !== 'battlefield' || part.self === true || part.orGraveyard === true || part.atLeast === undefined || c0.any !== true) return manual();
        const total = xs === 'unannounced' ? null : n(part.totalManaValue);
        if (xs !== 'unannounced' && total === null) return manual();
        return { kind: 'exileFrom', zone: 'battlefield', ...(part.filter ? { filter: fx(part.filter) } : {}), count: part.atLeast, ...(total !== null ? { total } : {}), ...(part.link !== undefined ? { link: part.link } : {}) };
      }
      if (part.atLeast !== undefined && c0.any !== true) return manual(); // "N or more" is an announced count only
      // std-cardcopy-7 (CR 118.3, 107.4): "any number of black cards ... with fifteen or more black mana symbols among their mana costs": a threshold part (as many
      // cards as the player chooses to reach the total, rules/cost-pick.ts), from your graveyard only; its count is not announced
      if (part.symbolTotal !== undefined) {
        if (c0.any !== true || part.zone !== 'graveyard' || part.self === true || part.orGraveyard === true || part.atLeast !== undefined) return manual();
        return { kind: 'exileFrom', zone: 'graveyard', ...(part.filter ? { filter: fx(part.filter) } : {}), count: 0, symbolTotal: { ...part.symbolTotal }, ...(part.link !== undefined ? { link: part.link } : {}) };
      }
      // edh-d-100 (CR 118.3, 202.3; The Capitoline Triad): "any number of historic cards ... with total mana value 30 or greater": the same threshold part, counting mana values
      // edh-d-100 (CR 118.3, 205.2a; Nethergoyf): "any number of other cards ... with four or more card types among them": a threshold part on the union of the cards' card types
      if (part.typesAmong !== undefined) {
        if (c0.any !== true || part.zone !== 'graveyard' || part.self === true || part.orGraveyard === true || part.atLeast !== undefined || part.symbolTotal !== undefined || part.totalManaValue !== undefined || part.mvTotal !== undefined) return manual();
        return { kind: 'exileFrom', zone: 'graveyard', ...(part.filter ? { filter: fx(part.filter) } : {}), count: 0, typesAmong: { ...part.typesAmong }, ...(part.link !== undefined ? { link: part.link } : {}) };
      }
      if (part.mvTotal !== undefined) {
        if (c0.any !== true || part.zone !== 'graveyard' || part.self === true || part.orGraveyard === true || part.atLeast !== undefined || part.symbolTotal !== undefined || part.totalManaValue !== undefined) return manual();
        return { kind: 'exileFrom', zone: 'graveyard', ...(part.filter ? { filter: fx(part.filter) } : {}), count: 0, mvTotal: { ...part.mvTotal }, ...(part.link !== undefined ? { link: part.link } : {}) };
      }
      // edhe7 (CR 404.2, 118.3; Necratog): "Exile the top creature card of your graveyard": one card, from your graveyard, with no choice (rules/cost-pick.ts)
      // edh-d-107 (CR 404.2, 118.3; Spinning Darkness): "Exile the top three black cards of your graveyard": the N topmost cards of the filter, a fixed number
      if (part.top === true) {
        if (part.zone !== 'graveyard' || part.self === true || part.orGraveyard === true || part.atLeast !== undefined || c0.any === true || !Number.isInteger(c0.count) || c0.count < 1 || part.anyGraveyard === true) return manual();
        return { kind: 'exileFrom', zone: 'graveyard', ...(part.filter ? { filter: fx(part.filter) } : {}), count: c0.count, top: true, ...(part.link !== undefined ? { link: part.link } : {}) };
      }
      // edh-d-107 (CR 118.3, 404.1; Thelon of Havenwood, Night Soil): "from a graveyard" (any player's), "from a single graveyard" (all of one): a fixed number of cards, chosen
      if (part.anyGraveyard === true || part.singleGraveyard === true) {
        if (part.anyGraveyard !== true || part.zone !== 'graveyard' || part.self === true || part.orGraveyard === true || part.atLeast !== undefined || c0.any === true || !Number.isInteger(c0.count) || c0.count < 1
          || part.totalManaValue !== undefined || part.symbolTotal !== undefined || part.mvTotal !== undefined || part.typesAmong !== undefined || part.faceUp === true) return manual();
        return { kind: 'exileFrom', zone: 'graveyard', ...(part.filter ? { filter: fx(part.filter) } : {}), count: c0.count, anyGraveyard: true, ...(part.singleGraveyard === true ? { singleGraveyard: true as const } : {}), ...(part.link !== undefined ? { link: part.link } : {}) };
      }
      // FAST5X E13: "N or more" (CR 702.167a): announced like "any number" (CR 601.2b) but never fewer than N; until it is announced the plan needs N
      const c = part.atLeast !== undefined ? { count: part.atLeast, any: true as const, atLeast: part.atLeast } : c0;
      return {
        kind: 'exileFrom', zone: part.zone as 'graveyard' | 'hand' | 'battlefield' | 'stack', ...(part.filter ? { filter: fx(part.filter) } : {}), ...c,
        ...(part.self ? { self: true } : {}), ...(part.orGraveyard ? { orGraveyard: true as const } : {}), ...(part.link !== undefined ? { link: part.link } : {}),
      };
    }
    case 'tapUntapped': {
      const c = counted(part.count);
      // edh-b-37 (CR 118.3, 205.3m): "that share a creature type": a fixed number of two or more only
      if (part.shareCreatureType === true && (c === null || c.any === true || c.count < 2)) return manual();
      return c === null ? manual() : { kind: 'tapUntapped', filter: fx(part.filter), ...c, ...(part.other ? { other: true } : {}), ...(part.shareCreatureType === true ? { shareCreatureType: true as const } : {}) };
    }
    case 'gainControl': { // edh-k-14 (CR 118.3, 701.12): a fixed count of permanents
      const c = counted(part.count);
      return c === null || c.any === true ? manual() : { kind: 'gainControl', filter: fx(part.filter), count: c.count };
    }
    case 'untapTapped': { // p2-cost-parts-1: a fixed count only ("any number of" tapped permanents is no wording of the corpus)
      const c = counted(part.count);
      return c === null || c.any === true ? manual() : { kind: 'untapTapped', filter: fx(part.filter), count: c.count };
    }
    case 'tapPower': {
      const power = n(part.power);
      return power === null ? manual() : { kind: 'tapPower', filter: fx(part.filter), power, ...(part.other ? { other: true } : {}), ...(part.as ? { as: part.as } : {}) };
    }
    case 'removeCounters': {
      const count = n(part.count);
      if (part.among === true && part.filter === undefined) return manual(); // r3-cost: "from among" names the permanents
      return count === null ? manual() : { kind: 'removeCounters', counter: part.counter, count, ...(part.filter ? { filter: fx(part.filter) } : {}), ...(part.among === true ? { among: true as const } : {}) };
    }
    case 'putCounters': {
      const count = n(part.count);
      if (count === null || (!part.self && !part.filter)) return manual();
      return { kind: 'putCounters', counter: part.counter, count, ...(part.self ? { self: true } : { filter: fx(part.filter!) }) };
    }
    case 'returnToHand': {
      const c = counted(part.count);
      return c === null ? manual() : { kind: 'returnToHand', filter: fx(part.filter), ...c, ...(part.self ? { self: true } : {}), ...(part.beamUp === true ? { beamUp: true as const } : {}) }; // trek-1: beam me up
    }
    case 'putIntoLibrary': // trek-9 (CR 118.3, 401.4): the source itself from your graveyard only
      return (part.zone === 'graveyard' || part.zone === 'battlefield') && part.self === true ? { kind: 'putIntoLibrary', zone: part.zone, self: true, position: part.position } : manual(); // edh-d-34: or from the battlefield
    case 'moveCards': { // edh-d-54: a fixed count only
      const c = counted(part.count);
      if (part.singleGraveyard === true && (part.from !== 'graveyard' || part.to !== 'libraryBottom' || part.filter !== undefined || c === null || c.any === true || c.count < 2)) return manual(); // edh-j-315 (CR 404.1, 401.4): its one form
      return c === null || c.any === true ? manual() : { kind: 'moveCards', from: part.from, ...(part.filter ? { filter: fx(part.filter) } : {}), count: c.count, to: part.to, ...(part.singleGraveyard === true ? { singleGraveyard: true as const } : {}) };
    }
    case 'reveal': {
      if (part.hand === true) return { kind: 'reveal', hand: true, count: 0 }; // edh-next-117 (CR 701.20a, 118.3): reveal your hand
      const c = counted(part.count);
      if (c !== null && part.shareColor === true && (part.self === true || !('count' in c) || typeof c.count !== 'number' || c.count < 2)) return manual(); // edh-j-110: a fixed number of two or more cards
      return c === null ? manual() : { kind: 'reveal', ...(part.filter ? { filter: fx(part.filter) } : {}), ...c, ...(part.self ? { self: true } : {}), ...(part.shareColor === true ? { shareColor: true as const } : {}) };
    }
    case 'mill': {
      const count = n(part.count);
      return count === null ? manual() : { kind: 'mill', count };
    }
    case 'draw': { // edh-c-48 (CR 702.24a, 121.2)
      const count = n(part.count);
      return count === null ? manual() : { kind: 'draw', count };
    }
    case 'behold': {
      // FAST5X E11 (CR 701.4a): an "any number" behold is not printed; only a fixed count is paid automatically
      const c = counted(part.count);
      return c === null || c.any ? manual() : { kind: 'behold', filter: fx(part.filter), count: c.count, ...(part.exile ? { exile: true } : {}), ...(part.link !== undefined ? { link: part.link } : {}) };
    }
    case 'chooseObject': {
      // std-costs-2 (CR 601.2b): a fixed number of objects, each of a filter that names its zone
      const c = counted(part.count);
      return c === null || c.any || part.filters.length === 0 || part.filters.some((f) => typeof f.zone !== 'string') ? manual() : { kind: 'chooseObject', filters: part.filters.map(fx), count: c.count };
    }
    case 'addMana': return { kind: 'addMana', mana: [...part.mana] }; // edh-mana-keywords-12: nothing to choose or lack
    case 'payEnergy': {
      const amount = n(part.amount);
      return amount === null ? manual() : { kind: 'payEnergy', amount };
    }
    case 'action': {
      // std-costs-1 (CR 601.2c, 601.2f, 701.59a): "collect evidence X, where X is the total mana value of the permanents this spell targets" is read once the targets
      // are chosen: actions/cast.ts#withTargetTotals replaces the quantity by the number before the total cost is built. Before that (the castability check of
      // CR 601.3, the X and cost announcements of 601.2b) the spell targets nothing yet: 0.
      const unfixed = typeof part.arg === 'object' && part.arg.q === 'spellTargetTotal';
      const arg = part.arg === undefined ? undefined : unfixed ? 0 : n(part.arg);
      if (arg === null) return manual();
      switch (part.action) {
        case 'collectEvidence': return arg === undefined ? manual() : { kind: 'collectEvidence', amount: arg, ...(part.link !== undefined ? { link: part.link } : {}) };
        case 'forage': return { kind: 'forage' };
        case 'exert': return { kind: 'exert' }; // FAST5X E28: "Exert ~" (the cost template's only form, CR 701.43a)
        // CR 701.68a: to blight N is to put N -1/-1 counters on a creature you control.
        case 'blight': return arg === undefined ? manual() : { kind: 'putCounters', counter: '-1/-1', count: arg, filter: { types: ['Creature'] } };
        // CR 701.67a: "waterbend {N}" (its N generic mana is added to the plan's mana by planFromCostDef)
        case 'waterbend': return arg === undefined || arg < 0 ? manual() : { kind: 'waterbend', amount: arg };
        default: return manual();
      }
    }
    case 'revealChosen': return { kind: 'revealChosen', link: part.link, what: part.what }; // std-combat-5
    case 'chooseOption': return part.options.length === 0 ? manual() : { kind: 'chooseOption', link: part.link, options: part.options }; // edh-k-1103 (CR 601.2b)
    case 'getCounters': {
      // FAST5X E27 (CR 122.1f): "get N poison counters"
      const amount = n(part.amount);
      return amount === null || part.counter !== 'poison' ? manual() : { kind: 'getCounters', counter: 'poison', amount };
    }
    case 'exileTop': { // edh-d-74 (CR 701.13a, 118.3)
      const count = n(part.count);
      return count === null || count < 1 ? manual() : { kind: 'exileTop', count };
    }
    case 'flipCoin': return { kind: 'flipCoin' }; // edh-d-74 (CR 705.1): nothing to choose or lack
    case 'opponentCreatesToken': {
      // edh-g-11 (CR 118.1, 111.2; Varchild's War-Riders): a token of fixed numbers (a computed or chosen characteristic keeps the cost manual)
      const t = part.token;
      return t.chosenColor !== undefined || t.chosenSubtype !== undefined || (t.power !== undefined && typeof t.power !== 'number') || (t.toughness !== undefined && typeof t.toughness !== 'number') ? manual() : { kind: 'opponentCreatesToken', token: t };
    }
    case 'opponentGainsLife': {
      // edh-cast-14 (CR 118.1, 119.3): "have an opponent gain N life"
      const amount = n(part.amount);
      return amount === null || amount < 1 ? manual() : { kind: 'opponentGainsLife', amount };
    }
    case 'eachOtherGainsLife': {
      // edh-e-16 (CR 118.1, 119.3): "have each other player gain N life"
      const amount = n(part.amount);
      return amount === null || amount < 1 ? manual() : { kind: 'eachOtherGainsLife', amount };
    }
    case 'oneOf': {
      // FAST5X E27 (CR 601.2b, 118.12a): each option is a whole cost; one the build can't pay stays a manual part inside its option (that option is never payable)
      if (!Array.isArray(part.options) || part.options.length < 2) return manual();
      return { kind: 'oneOf', options: part.options.map((o) => planFromCostDef(o, xs)) };
    }
    case 'manual':
      return { kind: 'confirm', text: part.text };
  }
}

export const emptyPlan = (): CostPlan => ({ mana: [], tap: false, untap: false, other: [] });

/** Number of {X} symbols in a cost (the cost counts X once per symbol, CR 107.3a). */
export const countX = (mana: ManaCost | null | undefined): number => (mana ?? []).filter((s) => s.kind === 'variable').length;

/** edh-e-89 (CR 107.4c, 106.6): does a mana cost contain a {C} symbol ("pay a cost that contains {C}")? A generic symbol, a colorless-hybrid symbol {C/W} and the like are not {C}. */
/**
 * edh-e-89 (CR 106.6, 107.4c, 118.12; Cultivator Drone ruling 2016-01-22): a cost an effect asks for ("you may pay {C}{C}") has no spell or ability it is the cost of; it is read as an
 * 'effect' payment so that mana restricted to "pay a cost that contains {C}" can pay it. Only a plan with no context of its own, and only when its mana has a {C}.
 */
export function effectPlan(plan: CostPlan, sourceId: ObjectId | null): CostPlan {
  return plan.spend === undefined && hasColorlessSymbol(plan.mana) ? { ...plan, spend: { kind: 'effect', id: sourceId ?? ('' as ObjectId), cCost: true } } : plan;
}

export const hasColorlessSymbol = (mana: ManaCost | null | undefined): boolean => (mana ?? []).some((s) => s.kind === 'colorless');

/** Replace each {X} with X generic mana (CR 107.3b); {0} symbols vanish. */
export function substituteX(mana: ManaCost | null | undefined, x: number): ManaSymbol[] {
  const out: ManaSymbol[] = [];
  for (const sym of mana ?? []) {
    if (sym.kind === 'variable') { if (x > 0) out.push({ kind: 'generic', amount: x }); } else if (sym.kind === 'generic' && sym.amount === 0) continue;
    else out.push(sym);
  }
  return out;
}

/**
 * Does this cost have an X that its controller announces (CR 107.3a)? An {X} in the mana, a count / amount of exactly X in any other part ("pay X life", "remove X
 * counters"), or an X inside a part's filter ("Sacrifice an artifact with mana value X", `costFilterHasX`). A cost whose X is read from a computed quantity is a
 * manual plan part (`toPlanPart`) and is never paid automatically.
 */
export function costHasX(cost: CostDef | undefined): boolean {
  if (!cost) return false;
  const isX = (v: unknown): boolean => typeof v === 'object' && v !== null && (v as { q?: unknown }).q === 'X';
  return countX(cost.mana) > 0 || costFilterHasX(cost) || cost.loyaltyX === true // std-r9: "−X" (CR 606.4, 107.3a)
    || (cost.other ?? []).some((p) => isX((p as { count?: unknown }).count) || isX((p as { amount?: unknown }).amount) || isX((p as { power?: unknown }).power) || isX((p as { arg?: unknown }).arg)
      || isX((p as { totalManaValue?: unknown }).totalManaValue)); // std-costs-1: "with total mana value X" (CR 107.3a)
}

/**
 * Does a part of this cost pick objects by a filter that reads X (CR 107.3a: X in an activation or additional cost)? Then whether the cost can be paid is not
 * monotone in X ("an artifact with mana value X": only the mana values on the board fit), so every X up to the cap is tried (`payableXs`).
 */
export const costFilterHasX = (cost: CostDef | undefined): boolean => (cost?.other ?? []).some((p) => filterMentionsX((p as { filter?: unknown }).filter)
  || (p as { totalManaValue?: unknown }).totalManaValue !== undefined); // std-costs-1: an exact total mana value is not monotone in X either

/** The plan of several costs added together, with the announced X in every one of them (CR 601.2f, 107.3a). */
export function planFromCostDefs(costs: readonly (CostDef | undefined)[], x: CostX): CostPlan {
  return costs.reduce<CostPlan>((plan, c) => addPlans(plan, planFromCostDef(c, x)), emptyPlan());
}

/**
 * edh-next-85 (CR 107.3a, 601.2f, 106.6; Crypt Rats, Consume Spirit: "Spend only black mana on X."): applied to the TOTAL cost, after every cost change (reductions and increases work on
 * generic mana, X included): up to X of the generic mana left becomes black mana marked `xOnly` (still generic mana for the rules that look at the symbols themselves, so no life can be
 * paid for it, ruling of K'rrik, Son of Yawgmoth 2019-08-23). `spend.onlyX` names the color, `spend.x` the announced X.
 */
export function applyOnlyX(plan: CostPlan): CostPlan {
  const sp = plan.spend as { onlyX?: OnlyXColors; x?: number } | undefined;
  if (sp?.onlyX === undefined || !(sp.x !== undefined && sp.x > 0)) return plan;
  let left = sp.x;
  const mana: ManaSymbol[] = [];
  if (sp.onlyX === 'distinct') {
    // edh-j-407: the X of the kicker cost is appended after the printed cost, so it is the generic mana at the end; a plan that already carries the marked mana is left alone (the plan is modified more than once)
    if (plan.mana.some((m) => m.kind === 'generic' && m.xDistinct === true)) return plan;
    const out = plan.mana.map((m) => ({ ...m }) as ManaSymbol);
    for (let i = out.length - 1; i >= 0 && left > 0; i--) {
      const m = out[i]!;
      if (m.kind !== 'generic' || m.amount <= 0) continue;
      const take = Math.min(left, m.amount);
      left -= take;
      if (take === m.amount) out[i] = { kind: 'generic', amount: take, xDistinct: true };
      else { out[i] = { kind: 'generic', amount: m.amount - take }; out.splice(i + 1, 0, { kind: 'generic', amount: take, xDistinct: true }); }
    }
    return { ...plan, mana: out };
  }
  for (const m of plan.mana) {
    if (m.kind === 'generic' && left > 0) {
      const take = Math.min(left, m.amount);
      left -= take;
      for (let i = 0; i < take; i++) mana.push(typeof sp.onlyX === 'string' ? { kind: 'colored', color: sp.onlyX, xOnly: true } : { kind: 'hybrid', colors: [sp.onlyX[0], sp.onlyX[1]], xOnly: true }); // edh-j-351: "black and/or red" is a hybrid X mana
      if (m.amount > take) mana.push({ kind: 'generic', amount: m.amount - take });
    } else mana.push(m);
  }
  return { ...plan, mana };
}

export const MANA_OF_ATTACHED_TEXT = "pay the mana cost of the permanent this is attached to (outside an activated ability's cost)";

export function planFromCostDef(cost: CostDef | undefined, x: CostX): CostPlan {
  const plan = emptyPlan();
  if (!cost) return plan;
  plan.mana = substituteX(cost.mana, typeof x === 'number' ? x : 0);
  plan.tap = cost.tap === true;
  plan.untap = cost.untap === true;
  if (cost.loyalty !== undefined) plan.loyalty = cost.loyalty;
  if (cost.loyaltyX === true) plan.loyalty = -(typeof x === 'number' ? x : 0); // std-r9 (CR 606.4, 107.3a): before X is announced, 0
  plan.other = (cost.other ?? []).map((part) => toPlanPart(part, x));
  // edh-k-1104: the mana cost of the permanent the source is attached to is worked out for an activated ability alone (actions/activate.ts#abilityPlan replaces this part); any other payment can't be made
  if (cost.manaOfAttached === true) plan.other.push({ kind: 'manual', text: MANA_OF_ATTACHED_TEXT });
  // FAST5X E10 (CR 701.67a, 601.2f): a waterbend cost is mana to pay: its generic mana is part of the total cost (some of it may be paid by tapping)
  for (const p of plan.other) if (p.kind === 'waterbend' && p.amount > 0) plan.mana.push({ kind: 'generic', amount: p.amount });
  return plan;
}

// ---- waterbend (FAST5X E10, CR 701.67) ----------------------------------------------------------------------------------------------------------------

/** CR 701.67a: what may be tapped to pay for a waterbend cost: untapped artifacts and creatures you control (the tap part adds "untapped" and "you control"). */
export const WATERBEND_TAPS: ObjectFilter = { types: ['Artifact', 'Creature'] };

export const hasWaterbend = (plan: CostPlan): boolean => plan.other.some((p) => p.kind === 'waterbend');

/** The generic mana of the plan's mana symbols. */
const genericOf = (mana: readonly ManaSymbol[]): number => mana.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : 0), 0);

/**
 * CR 701.67a-b: how many of the plan's generic mana its waterbend costs let the player pay by tapping: the generic mana in the waterbend costs, never more than
 * the generic mana left in the total cost (a cost reduction may have removed some, CR 601.2f), and never generic mana of other parts of the total cost (701.67b).
 */
export function waterbendCap(plan: CostPlan): number {
  const total = plan.other.reduce((n, p) => n + (p.kind === 'waterbend' ? p.amount : 0), 0);
  return Math.min(total, genericOf(plan.mana));
}

/**
 * The plan with its waterbend costs paid partly by tapping `k` untapped artifacts and/or creatures (CR 701.67a: each pays {1}): `k` less generic mana and a
 * tap part of `k` objects (`chosen`: the ones the player named). The plan counts the waterbend costs it pays (`waterbends`, CR 701.67c).
 */
export function waterbendWith(plan: CostPlan, k: number, chosen?: readonly ObjectId[]): CostPlan {
  const count = plan.other.filter((p) => p.kind === 'waterbend').length;
  const other = plan.other.filter((p) => p.kind !== 'waterbend');
  if (k > 0) other.push({ kind: 'tapUntapped', filter: WATERBEND_TAPS, count: k, waterbend: true, ...(chosen ? { chosen: [...chosen] } : {}) });
  let left = k;
  const mana: ManaSymbol[] = [];
  for (const sym of plan.mana) {
    if (sym.kind === 'generic' && left > 0) {
      const take = Math.min(left, sym.amount);
      left -= take;
      if (sym.amount - take > 0) mana.push({ kind: 'generic', amount: sym.amount - take });
    } else mana.push(sym);
  }
  return { ...plan, mana, other, ...(count > 0 || plan.waterbends ? { waterbends: (plan.waterbends ?? 0) + count } : {}) };
}

// ---- a choice between costs (FAST5X E27, CR 601.2b, 602.2b, 118.12a) ---------------------------------------------------------------------------------

export const hasOneOf = (plan: CostPlan): boolean => plan.other.some((p) => p.kind === 'oneOf');

/**
 * The plans a plan with a choice between costs stands for: its first `oneOf` part replaced by each of its options in turn (the option's mana, tap and parts
 * added to the rest, CR 601.2f). A plan with none is the only one.
 */
export function oneOfPlans(plan: CostPlan): CostPlan[] {
  const i = plan.other.findIndex((p) => p.kind === 'oneOf');
  if (i < 0) return [plan];
  const part = plan.other[i] as Extract<PlanPart, { kind: 'oneOf' }>;
  const rest: CostPlan = { ...plan, other: plan.other.filter((_, j) => j !== i) };
  return part.options.map((o) => addPlans(rest, { ...o, ...(rest.spend ? { spend: rest.spend } : {}) }));
}

/** Null when one of the plans a choice stands for passes `check` (CR 118.3: the player chooses a cost they can pay); otherwise the first option's denial. */
function firstPayable(plan: CostPlan, check: (p: CostPlan) => Denial | null): Denial | null {
  // edh-e-73 (CR 702.24a, 118.12a): a cumulative upkeep with N age counters has N choices; the plans are expanded one choice at a time and the equal ones (the same costs in another
  // order) are kept once, so N choices between two options stand for N + 1 plans, never 2^N
  let level: CostPlan[] = [plan];
  while (level.some(hasOneOf)) {
    const seen = new Set<string>();
    const next: CostPlan[] = [];
    for (const p of level) {
      for (const o of oneOfPlans(p)) {
        const key = JSON.stringify([o.mana.map((m) => JSON.stringify(m)).sort(), o.other.map((m) => JSON.stringify(m)).sort(), o.tap, o.untap, o.loyalty ?? 0]);
        if (!seen.has(key)) { seen.add(key); next.push(o); }
      }
    }
    level = next;
  }
  let first: Denial | null = null;
  for (const o of level) {
    const d = check(o);
    if (!d) return null;
    first ??= d;
  }
  return first ?? deny('None of the costs to choose from can be paid.', 'CR 118.3');
}

/** CR 601.2f: total cost = base cost + additional costs (cost increases and reductions are a hook for milestone 5/6). */
export function addPlans(a: CostPlan, b: CostPlan): CostPlan {
  const loyalty = (a.loyalty ?? 0) + (b.loyalty ?? 0);
  return {
    mana: [...a.mana, ...b.mana],
    tap: a.tap || b.tap,
    untap: a.untap || b.untap,
    ...(a.loyalty !== undefined || b.loyalty !== undefined ? { loyalty } : {}),
    other: [...a.other, ...b.other],
    ...((a.spend ?? b.spend) ? { spend: (a.spend ?? b.spend)! } : {}),
    ...(a.waterbends || b.waterbends ? { waterbends: (a.waterbends ?? 0) + (b.waterbends ?? 0) } : {}),
  };
}

/** A mana cost as it is written (CR 107.4, 202.1): the generic symbols of a total cost (several costs added, a cost paid X times) as one number first, then the others in order. */
export const manaCostText = (mana: ManaSymbol[]): string => {
  if (mana.length === 0) return '{0}';
  const generic = mana.filter((m) => m.kind === 'generic');
  if (generic.length < 2) return mana.map(formatManaSymbol).join('');
  const total = generic.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : 0), 0);
  return [...(total > 0 ? [`{${total}}`] : []), ...mana.filter((m) => m.kind !== 'generic').map(formatManaSymbol)].join('') || '{0}';
};

/**
 * CMDF (cosmetic): a total cost in the order a mana cost is written (CR 107.4, 202.1): the variable symbols ({X}), then one generic symbol for all the generic
 * mana, then every other symbol in its order. A total cost is built by appending (an additional cost such as the commander tax, CR 903.8, 601.2f), so before
 * this the payment read "{W}{2}". The same mana: rules/pay.ts reorders the symbols before it asks, so the prompt, the client's symbol indices (Phyrexian
 * symbols paid with life) and the solver agree. A total of {0} generic adds no symbol.
 */
export function canonicalManaSymbols(mana: readonly ManaSymbol[]): ManaSymbol[] {
  const generic = mana.reduce((n, s) => n + (s.kind === 'generic' && s.xDistinct !== true ? s.amount : 0), 0);
  const variable = mana.filter((s) => s.kind === 'variable');
  const rest = mana.filter((s) => s.kind !== 'variable' && !(s.kind === 'generic' && s.xDistinct !== true));
  return [...variable, ...(generic > 0 ? [{ kind: 'generic', amount: generic } as const] : []), ...rest]; // edh-j-407: the X mana that only different colors pay stays its own symbol
}

export function costText(plan: CostPlan): string {
  const parts: string[] = [];
  // FAST5X E10: the generic mana of a waterbend cost is in `mana` (planFromCostDef): it is written once, as "Waterbend {N}"
  const mana = hasWaterbend(plan) ? waterbendWith({ ...plan, other: plan.other.filter((p) => p.kind === 'waterbend') }, waterbendCap(plan)).mana : plan.mana;
  if (mana.length) parts.push(manaCostText(mana));
  for (const p of plan.other) if (p.kind === 'waterbend') parts.push(partText(p));
  if (plan.tap) parts.push('{T}');
  if (plan.untap) parts.push('{Q}');
  if (plan.loyalty !== undefined) parts.push(plan.loyalty > 0 ? `+${plan.loyalty}` : `${plan.loyalty}`);
  for (const p of plan.other) if (p.kind !== 'waterbend') parts.push(partText(p));
  return parts.length ? parts.join(', ') : '{0}';
}

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * The kind of object a cost's filter names, as a noun phrase ("land", "creatures", "Goblins", "Goblin creatures") for `n` of them: the supertypes, one subtype
 * and one card type of a filter with nothing else in it but its controller and zone. Null for any other filter (the caller then says "permanents" or "cards").
 */
export function filterNoun(f: ObjectFilter | undefined, n: number): string | null {
  if (f === undefined) return null;
  if (f.anyOf !== undefined) return anyOfNoun(f, n);
  const keys = Object.keys(f).filter((k) => (f as Record<string, unknown>)[k] !== undefined && !['controller', 'zone', 'isCard', 'types', 'subtypes', 'supertypes'].includes(k));
  if (keys.length > 0 || (f.types?.length ?? 0) > 1 || (f.subtypes?.length ?? 0) > 1 || (f.types?.length ?? 0) + (f.subtypes?.length ?? 0) === 0) return null;
  const words = [...(f.supertypes ?? []).map((t) => t.toLowerCase()), ...(f.subtypes ?? []), ...(f.types ?? []).map((t) => t.toLowerCase())];
  const last = words.pop()!;
  const irregular: Readonly<Record<string, string>> = { Elf: 'Elves', Dwarf: 'Dwarves', Wolf: 'Wolves', Werewolf: 'Werewolves', Ox: 'Oxen', Sheep: 'Sheep', Fungus: 'Fungi', Plains: 'Plains', Mouse: 'Mice' };
  const many = n === 1 ? last : irregular[last] ?? (/[^aeiou]y$/.test(last) ? `${last.slice(0, -1)}ies` : /(s|x|ch|sh)$/.test(last) ? `${last}es` : `${last}s`);
  const zones = f.zone === undefined ? [] : ([] as string[]).concat(f.zone as string | string[]);
  const cards = zones.length > 0 && zones.every((z) => z !== 'battlefield' && z !== 'any'); // a card in a hand, library or graveyard: "creature cards"
  return cards ? [...words, last, n === 1 ? 'card' : 'cards'].join(' ') : [...words, many].join(' ');
}

/**
 * A choice among plain kinds of permanent (bargain, CR 702.166a: "artifact, enchantment, or token"; "artifacts or tokens" for two of them): each choice is only
 * card types or only "token". Null for any other filter.
 */
function anyOfNoun(f: ObjectFilter, n: number): string | null {
  const set = (o: object): string[] => Object.keys(o).filter((k) => (o as Record<string, unknown>)[k] !== undefined);
  if (set(f).some((k) => k !== 'anyOf' && k !== 'controller')) return null;
  const words: string[] = [];
  for (const a of f.anyOf ?? []) {
    const keys = set(a);
    if (keys.length === 1 && keys[0] === 'token' && a.token === true) words.push(n === 1 ? 'token' : 'tokens');
    else if (keys.length === 1 && keys[0] === 'types' && (a.types?.length ?? 0) > 0) words.push(...a.types!.map((t) => (n === 1 ? t.toLowerCase() : `${t.toLowerCase()}s`)));
    else if (keys.length === 1 && keys[0] === 'subtypes' && a.subtypes?.length === 1) words.push(filterNoun(a, n)!); // "an artifact or Goblin" (Goblin Barrage's kicker)
    else return null;
  }
  if (words.length < 2) return null;
  const nouns = words;
  return nouns.length === 2 ? `${nouns[0]!} or ${nouns[1]!}` : `${nouns.slice(0, -1).join(', ')}, or ${nouns[nouns.length - 1]!}`;
}

/**
 * Craft's materials (CR 702.167a) as a prompt names them, with their count first: "1 Island", "4 or more red instant and/or sorcery cards", "2 that share a card
 * type"; then where they may come from ("from among permanents you control and/or cards in your graveyard", or only the graveyard for a filter of cards). Null for a
 * filter these words do not cover.
 */
export function craftMaterials(f: ObjectFilter | undefined, count: string, n: number, shareCardType: boolean): string | null {
  const where = f?.isCard === true ? 'from your graveyard' : 'from among permanents you control and/or cards in your graveyard';
  if (shareCardType) return `${count} ${where} that share a card type`;
  const keys = f === undefined ? [] : Object.keys(f).filter((k) => (f as Record<string, unknown>)[k] !== undefined && !['controller', 'zone', 'isCard', 'types', 'subtypes', 'supertypes', 'colors'].includes(k));
  if (keys.length > 0 || (f?.subtypes?.length ?? 0) > 1 || (f?.colors !== undefined && !Array.isArray(f.colors))) return null;
  const irregular: Readonly<Record<string, string>> = { Elf: 'Elves', Dwarf: 'Dwarves', Wolf: 'Wolves', Werewolf: 'Werewolves', Ox: 'Oxen', Sheep: 'Sheep', Fungus: 'Fungi', Plains: 'Plains', Mouse: 'Mice' };
  const many = (w: string): string => (n === 1 ? w : irregular[w] ?? (/[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : /(s|x|ch|sh)$/.test(w) ? `${w}es` : `${w}s`));
  const colors = ((f?.colors ?? []) as string[]).map((c) => COLOR_NAME[c] ?? c.toLowerCase());
  const types = (f?.types ?? []).map((t) => t.toLowerCase());
  const head = [...colors, ...(f?.supertypes ?? []).map((t) => t.toLowerCase())];
  let noun: string;
  if (f?.isCard === true) noun = [...head, ...(f.subtypes ?? []), types.join(' and/or '), n === 1 ? 'card' : 'cards'].filter((w) => w !== '').join(' ');
  else if ((f?.subtypes?.length ?? 0) === 1) noun = [...head, ...(types.length > 0 ? [f!.subtypes![0]!, types.map(many).join(' and/or ')] : [many(f!.subtypes![0]!)])].join(' '); // "Island lands", "Pirates"
  else if (types.length > 0) noun = [...head, types.map(many).join(' and/or ')].join(' ');
  else if (head.length > 0) return null; // (a colour with no kind of object is not worded)
  else return `${count} ${where}`;
  return `${count} ${noun} ${where}`;
}

/**
 * A sacrifice filter that names one kind of object and a least power ("a creature with power 2 or greater", casualty N, CR 702.153a), as "1 creature with
 * power 2 or greater". Null for any other filter.
 */
function sacrificePowerWords(f: ObjectFilter | undefined, n: number): string | null {
  const power = f?.power;
  if (power === undefined || power.op !== '>=' || typeof power.value !== 'number') return null;
  const noun = filterNoun({ ...f, power: undefined }, n);
  return noun === null ? null : `${n} ${noun} with power ${power.value} or greater`;
}

const VERB: Partial<Record<PlanPart['kind'], string>> = { tapUntapped: 'Tap', untapTapped: 'Untap', returnToHand: 'Return to your hand', exileFrom: 'Exile', reveal: 'Reveal', discard: 'Discard', sacrifice: 'Sacrifice' };

/**
 * FAST5 T56: the cards a one-card discard names, for the prompt that asks whether to pay it ("Discard an artifact card", "Discard an instant or sorcery card or a
 * creature card with flying"). Null for a filter this does not word (the generic "Discard 1 card" then stands).
 */
function discardedCards(f: ObjectFilter | undefined): string | null {
  if (f === undefined) return null;
  const one = (g: ObjectFilter): string | null => {
    const keys = Object.keys(g).filter((k) => (g as Record<string, unknown>)[k] !== undefined && k !== 'isCard');
    if (g.types === undefined || g.types.length === 0 || keys.some((k) => k !== 'types' && k !== 'keyword') || (g.keyword !== undefined && typeof g.keyword !== 'string')) return null;
    return `${g.types.map((t) => t.toLowerCase()).join(' or ')} card${g.keyword !== undefined ? ` with ${g.keyword}` : ''}`;
  };
  const parts = f.anyOf !== undefined && Object.keys(f).filter((k) => (f as Record<string, unknown>)[k] !== undefined).length === 1 ? f.anyOf.map(one) : [one(f)];
  if (parts.some((x) => x === null)) return null;
  return parts.map((x) => `${/^[aeiou]/.test(x!) ? 'an' : 'a'} ${x!}`).join(' or ');
}

const COLOR_NAME: Readonly<Record<string, string>> = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' }; // std-cardcopy-7

/** The cards of a filter that names only colors and at most one card type ("blue card", "black or red cards", "green creature cards"); null for any other filter. */
function coloredCards(f: ObjectFilter | undefined, n: number): string | null {
  if (f === undefined || f.colors === undefined || f.colors.length === 0) return null;
  const keys = Object.keys(f).filter((k) => (f as Record<string, unknown>)[k] !== undefined && !['controller', 'zone', 'isCard', 'colors', 'types'].includes(k));
  if (keys.length > 0 || (f.types?.length ?? 0) > 1 || !(f.colors as string[]).every((c) => COLOR_NAME[c] !== undefined)) return null;
  return [(f.colors as string[]).map((c) => COLOR_NAME[c]).join(' or '), ...(f.types ?? []).map((t) => t.toLowerCase()), n === 1 ? 'card' : 'cards'].join(' ');
}

/** The noun of an "another ..." filter with one choice ("another Elf", "another creature"; champion, CR 702.72a); null for any other filter. */
function otherNoun(f: ObjectFilter | undefined): string | null {
  if (f === undefined || f.other !== true) return null;
  const rest = Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== undefined && k !== 'other' && k !== 'controller')) as ObjectFilter;
  const keys = Object.keys(rest);
  const inner = keys.length === 1 && keys[0] === 'anyOf' && rest.anyOf!.length === 1 ? rest.anyOf![0]! : rest;
  return filterNoun(inner, 1);
}

export function partText(p: PlanPart): string {
  if (p.kind === 'exileFrom' && p.symbolTotal !== undefined) return `Exile cards from your graveyard with ${p.symbolTotal.atLeast} or more ${COLOR_NAME[p.symbolTotal.color] ?? p.symbolTotal.color} mana symbols among their mana costs`; // std-cardcopy-7
  if (p.kind === 'exileFrom' && p.mvTotal !== undefined) return `Exile cards from your graveyard with total mana value ${p.mvTotal.atLeast} or greater`; // edh-d-100
  if (p.kind === 'exileFrom' && p.typesAmong !== undefined) return `Exile cards from your graveyard with ${p.typesAmong.atLeast} or more card types among them`; // edh-d-100
  if (p.kind === 'exileFrom' && p.orGraveyard) { // FAST5X E13: craft's materials (CR 702.167a)
    if (p.shareCardType === true) return `Exile ${p.count} from among permanents you control and/or cards in your graveyard that share a card type`; // edh-k-35
    const many = 'any' in p && p.any;
    const count = many ? `${p.atLeast ?? 0} or more` : String(p.count);
    return `Exile ${craftMaterials('filter' in p ? (p.filter as ObjectFilter | undefined) : undefined, count, many ? 2 : p.count, false) ?? `${count} from among permanents you control and/or cards in your graveyard`}`;
  }
  if ('any' in p && p.any) {
    const pf = 'filter' in p ? (p.filter as ObjectFilter | undefined) : undefined;
    const noun = filterNoun(pf, 2);
    if (noun === null) return `${VERB[p.kind] ?? 'Pay'} any number of cards or permanents`;
    const mine = pf?.controller === 'you' && (pf.zone === undefined || pf.zone === 'battlefield') ? ' you control' : '';
    return `${VERB[p.kind] ?? 'Pay'} any number of ${p.kind === 'tapUntapped' ? 'untapped ' : p.kind === 'untapTapped' ? 'tapped ' : ''}${noun}${mine}`;
  }
  switch (p.kind) {
    case 'sacrifice': if (!p.self && p.totalPower === undefined && sacrificePowerWords(p.filter, p.count) !== null) return `Sacrifice ${sacrificePowerWords(p.filter, p.count)!}`; // casualty N (CR 702.153a): "Sacrifice 1 creature with power 2 or greater"
      return p.self ? 'Sacrifice this permanent' : p.totalPower !== undefined ? `Sacrifice any number of creatures with total power ${p.totalPower} or greater` : `Sacrifice ${filterNoun(p.filter, p.count) === null ? plural(p.count, 'permanent') : `${p.count} ${filterNoun(p.filter, p.count)!}`}${p.distinctNames ? ' with different names' : ''}`; // edh-next-147: a threshold part
    case 'payLife': return `Pay ${p.amount} life`;
    case 'rollDie': return `Roll a d${p.sides}`; // edh-d-49
    case 'discard': return p.hand ? 'Discard your hand' : p.self ? 'Discard this card' : p.count === 1 && !p.random && discardedCards(p.filter) !== null ? `Discard ${discardedCards(p.filter)!}` : `Discard ${plural(p.count, 'card')}${p.random ? ' at random' : ''}`;
    case 'exileFrom':
      if (p.zone === 'battlefield' && p.total !== undefined) return `Exile ${p.count} or more permanents you control with total mana value ${p.total}`; // std-costs-1
      if (p.zone === 'battlefield' && !p.self && p.count === 1 && otherNoun(p.filter) !== null) return `Exile another ${otherNoun(p.filter)!} you control`; // champion (CR 702.72a)
      if (p.zone === 'battlefield') return p.self ? 'Exile this permanent' : `Exile ${plural(p.count, 'permanent')} you control`; // FAST5X E13
      if (p.anyGraveyard === true) return `Exile ${plural(p.count, 'card')} from ${p.singleGraveyard === true ? 'a single graveyard' : 'a graveyard'}`; // edh-d-107 (CR 118.3, 404.1)
      if (!p.self && coloredCards(p.filter, p.count) !== null) return `Exile ${p.count} ${coloredCards(p.filter, p.count)!} from your ${p.zone}`; // "Exile 1 blue card from your hand" (Force of Will, CR 118.9)
      return `Exile ${p.self ? 'this card' : plural(p.count, 'card')} from your ${p.zone}`;
    case 'tapUntapped': return `Tap ${plural(p.count, `untapped ${p.other ? 'other ' : ''}permanent`)} you control`;
    case 'untapTapped': return `Untap ${plural(p.count, 'tapped permanent')} ${p.filter.controller === 'opponent' ? 'an opponent controls' : 'you control'}`; // p2-cost-parts-1
    case 'gainControl': return `Gain control of ${plural(p.count, 'permanent')}`; // edh-k-14
    case 'tapPower': return `Tap any number of untapped ${p.other ? 'other ' : ''}creatures you control with total power ${p.power} or more`;
    case 'removeCounters': return `Remove ${plural(p.count, p.counter === 'any' ? 'counter' : `${p.counter} counter`)}${p.among ? ' from among permanents you control' : p.filter ? ` from a ${p.filter.types?.length === 1 ? p.filter.types[0]!.toLowerCase() : 'permanent'} you control` : ''}`; // CLOUD std-ecl: 'any' kind; r3-cost: among
    case 'putCounters': return `Put ${plural(p.count, `${p.counter} counter`)} on ${p.self ? 'this permanent' : `${((t) => `${/^[aeiou]/.test(t) ? 'an' : 'a'} ${t}`)(p.filter?.types?.length === 1 ? p.filter.types[0]!.toLowerCase() : 'permanent')} you control`}`; // blight: a creature (CR 701.68a)
    case 'unattach': return p.self ? 'Unattach this permanent' : 'Unattach the permanent that gave this ability'; // edh-top-15
    case 'returnToHand': return p.self ? 'Return this permanent to its owner\'s hand' : `Return ${filterNoun(p.filter, p.count) === null ? plural(p.count, 'permanent') : `${p.count} ${filterNoun(p.filter, p.count)!}`} to your hand`; // "Return 1 Island to your hand" (Daze)
    case 'moveCards': if (p.singleGraveyard === true) return `Put ${plural(p.count, 'card')} from a single graveyard on the bottom of their owner's library`; /* edh-j-315 */ return p.to === 'graveyard' ? `Put ${plural(p.count, 'card')} from ${p.from === 'exile' ? 'exile' : 'your hand'} into ${p.count === 1 ? 'its' : 'their'} owner's graveyard` : `Put ${plural(p.count, 'card')} from your ${p.from} on ${p.to === 'libraryBottom' ? 'the bottom' : 'top'} of your library`; // edh-d-54, edh-e-37
    case 'reveal': return p.hand === true ? 'Reveal your hand' : p.self ? 'Reveal this card from your hand' : `Reveal ${plural(p.count, 'card')} from your hand${p.shareColor === true ? ' that share a color' : ''}`;
    case 'putIntoLibrary': return p.zone === 'battlefield' ? `Put this permanent on the ${p.position} of its owner's library` : `Put this card from your ${p.zone} on the ${p.position} of your library`; // trek-9, edh-d-34
    case 'mill': return `Mill ${plural(p.count, 'card')}`;
    case 'draw': return `Draw ${plural(p.count, 'card')}`; // edh-c-48
    case 'payEnergy': return `Pay ${p.amount} energy`;
    case 'addMana': return `Add ${p.mana.map((t) => `{${t}}`).join('')}`; // edh-mana-keywords-12
    case 'collectEvidence': return `Collect evidence ${p.amount}`;
    case 'behold': {
      const q = [...(p.filter.supertypes ?? []).map((t) => t.toLowerCase()), ...(p.filter.subtypes ?? []), ...(p.filter.types ?? []).map((t) => t.toLowerCase())].join(' ') || 'card or permanent';
      return `Behold ${p.count === 1 ? (/^[aeiou]/i.test(q) ? `an ${q}` : `a ${q}`) : `${p.count} ${q}`}${p.exile ? ' and exile it' : ''}`;
    }
    case 'chooseObject': return `Choose ${p.count === 1 ? 'an object' : `${p.count} objects`}`; // std-costs-2
    case 'forage': return 'Forage';
    case 'exert': return 'Exert this permanent';
    case 'waterbend': return `Waterbend {${p.amount}}`;
    case 'getCounters': return `Get ${plural(p.amount, `${p.counter} counter`)}`; // FAST5X E27
    case 'opponentGainsLife': return `Have an opponent gain ${p.amount} life`; // edh-cast-14
    case 'opponentCreatesToken': return `Have an opponent create ${p.token.name ?? 'a token'}`; // edh-g-11
    case 'eachOtherGainsLife': return `Have each other player gain ${p.amount} life`; // edh-e-16
    case 'exileTop': return `Exile the top ${p.count === 1 ? 'card' : `${p.count} cards`} of your library`; // edh-d-74
    case 'flipCoin': return 'Flip a coin'; // edh-d-74
    case 'revealChosen': return p.what === 'player' ? 'Reveal the player you chose' : 'Reveal the creature type you chose'; // std-combat-5; edh-next-135
    case 'chooseOption': return `Choose ${p.options.length <= 2 ? p.options.join(' or ') : `${p.options.slice(0, -1).join(', ')}, or ${p.options[p.options.length - 1]!}`}`; // edh-k-1103
    case 'oneOf': return p.options.map((o) => costText(o)).join(' or '); // FAST5X E27
    case 'confirm': case 'manual': return p.text;
  }
}

/** Whether the non-mana parts of a plan can be paid (CR 118.3: you can't pay without the resources). */
export function partsDenial(s: GameState, player: PlayerId, sourceId: ObjectId | null, plan: CostPlan): Denial | null {
  if (hasOneOf(plan)) return firstPayable(plan, (o) => partsDenial(s, player, sourceId, o)); // FAST5X E27: some option's parts can be paid
  const p = s.players.find((x) => x.id === player)!;
  const src = sourceId ? s.objects[sourceId] : undefined;
  if (plan.tap && (!src || src.tapped)) return deny('The permanent is already tapped, so its {T} cost can\'t be paid.', 'CR 118.3', 'CR 602.1a');
  if (plan.untap && (!src || !src.tapped)) return deny('The permanent is untapped, so its {Q} cost can\'t be paid.', 'CR 118.3');
  // edh-players-22 (CR 122.1d, 614.17; Fear of Sleep Paralysis ruling 2024-09-20): a tapped permanent with a stun counter that can't be removed can't be untapped to pay {Q}
  if (plan.untap && src && (src.counters['stun'] ?? 0) > 0 && stunRemovalDenial(s, src.id)) return deny('A stun counter can\'t be removed from the permanent, so it can\'t untap and its {Q} cost can\'t be paid.', 'CR 122.1d', 'CR 614.17', 'CR 118.3');
  const cantUntap = plan.untap && src ? cantDo(s, 'untap', src.id) : null; // WP31: CR 107.6, 614.17b
  if (cantUntap) return deny(`The permanent can't untap, so its {Q} cost can't be paid. ${cantUntap.message}`, 'CR 107.6', 'CR 614.17b');
  if (plan.loyalty !== undefined && plan.loyalty < 0 && (!src || (src.counters.loyalty ?? 0) < -plan.loyalty)) {
    return deny('The planeswalker doesn\'t have enough loyalty counters.', 'CR 606.4', 'CR 118.3');
  }
  // WP31 review: a +N loyalty cost puts loyalty counters on the permanent (CR 606.4), so it can't be paid when counters can't be put on it (CR 614.17b).
  const cantPut = plan.loyalty !== undefined && plan.loyalty > 0 && src ? costUseDenial(s, player, src.id, 'putCounters', 'loyalty') : null;
  if (cantPut) return deny(`Loyalty counters can't be put on this permanent, so its +${plan.loyalty} cost can't be paid. ${cantPut.message}`, 'CR 606.4', 'CR 614.17b');
  const forCast = costKindOf(plan.spend); // edh-next-18 (CR 118.3): the cost of a spell or ability (restriction `forCosts`)
  let life = lifeBudget(s, player, forCast);
  const lifeStart = life;
  const lifeTotal = plan.other.reduce((n, part) => n + (part.kind === 'payLife' ? part.amount : 0), 0);
  let energy = p.counters.energy ?? 0;
  for (const part of plan.other) {
    switch (part.kind) {
      case 'payLife':
        if (part.amount > 0 && playerRestricted(s, player, 'cantLoseLife')) return deny(`You can't pay ${part.amount} life: you can't lose life.`, 'CR 119.8', 'CR 119.4', 'CR 118.3');
        if (part.amount > 0 && cantDo(s, 'payLife', player, undefined, undefined, forCast)) return deny(`You can't pay ${part.amount} life: a "can't pay life" effect forbids it.`, 'CR 119.4', 'CR 614.17b', 'CR 118.3'); // WP31
        // the whole life the cost asks against the player's life (a cost paid several times, cumulative upkeep, is several parts)
        if (part.amount > 0 && life < part.amount) return deny(`You can't pay ${lifeTotal} life with only ${lifeStart} life.`, 'CR 119.4', 'CR 118.3');
        life -= part.amount;
        break;
      case 'payEnergy':
        if (energy < part.amount) return deny(`You can't pay ${part.amount} energy with only ${energy}.`, 'CR 107.14', 'CR 118.3');
        energy -= part.amount;
        break;
      case 'removeCounters':
        if (!part.filter && (!src || removableCounters(s, src.id, src.counters, part.counter) < part.count)) return deny(`Not enough ${part.counter === 'any' ? '' : `${part.counter} `}counters to remove.`, 'CR 118.3');
        // r3-cost (CR 118.3): "from among <permanents>": that many in all on the permanents it describes
        if (part.among && countersAmong(s, player, sourceId, part) < part.count) return deny(`Not enough ${part.counter === 'any' ? '' : `${part.counter} `}counters among those permanents to remove.`, 'CR 118.3', 'CR 122.1');
        break;
      case 'putCounters':
        if (part.self && (!src || src.zone !== 'battlefield')) return deny('There is nothing to put counters on.', 'CR 118.3');
        if (part.self && src && costUseDenial(s, player, src.id, 'putCounters', part.counter)) return deny('Counters can\'t be put on this permanent, so this cost can\'t be paid.', 'CR 122.6', 'CR 614.17b'); // WP31
        break;
      case 'draw': { // edh-c-48 (CR 121.2b, 118.3): a cost that draws cards can't be paid when the player can't draw them, or can't draw more than one card each turn and this cost draws several
        const total = plan.other.reduce((n, x) => n + (x.kind === 'draw' ? x.count : 0), 0);
        if (cantDo(s, 'draw', player)) return deny("You can't draw cards, so this cost can't be paid.", 'CR 121.2b', 'CR 118.3');
        if (total > 1) {
          const t = p.turnStats;
          const before = t.cardsDrawn;
          t.cardsDrawn = before + total - 1;
          try { if (cantDo(s, 'draw', player)) return deny("You can't pay a cost that includes drawing multiple cards.", 'CR 121.2b', 'CR 118.3'); } finally { t.cardsDrawn = before; }
        }
        break;
      }
      case 'mill':
        if ((s.zones.library[player]?.length ?? 0) < part.count) return deny(`You can't mill ${part.count} cards: your library has fewer.`, 'CR 701.17b', 'CR 118.3');
        break;
      case 'exert':
        // FAST5X E28, CR 701.43c: an object that isn't on the battlefield can't be exerted (CR 701.43b: an exerted or untapped one can)
        if (!src || src.zone !== 'battlefield') return deny('Only a permanent on the battlefield can be exerted.', 'CR 701.43c', 'CR 118.3');
        break;
      case 'forage': {
        const f = forageOptions(s, player, forCast); // WP31 review: only what a "can't" effect lets the player exile or sacrifice (CR 614.17b)
        if (f.yard.length < 3 && f.food.length === 0) return deny('You can\'t forage: you have neither three cards in your graveyard you can exile nor a Food you can sacrifice.', 'CR 701.61a', 'CR 118.3', 'CR 614.17b');
        break;
      }
      case 'discard': {
        // WP31 review: "discard your hand" can't be paid when a "can't" effect forbids discarding a card of it (CR 701.9, 614.17b). A spell being cast is not
        // in the hand by then (CR 601.2a).
        const spell = plan.spend?.kind === 'spell' ? plan.spend.id : undefined;
        const cant = part.hand ? (s.zones.hand[player] ?? []).filter((id) => id !== spell).map((id) => costUseDenial(s, player, id, 'discard')).find((d) => d !== null) : undefined; // edh-next-136: with the effect's cause, as every discard cost (CR 109.5; Tamiyo, Collector of Tales)
        if (cant) return deny(`You can't discard your hand. ${cant.message}`, 'CR 701.9', 'CR 614.17b');
        break;
      }
      case 'revealChosen': // std-combat-5 (CR 118.3, 608.2d): nothing was chosen (or the source is gone): there is nothing to reveal; edh-next-135: a chosen player too
        // review (ruling 2017-08-25 of Stalking Leonin): a secret choice another player made (a permanent whose control changed) can't be revealed by you either
        if (src?.links?.[part.link]?.secret !== undefined && !src.links[part.link]!.secret!.includes(player)) return deny('You did not make that secret choice, so you can\'t reveal it.', 'CR 118.3', 'CR 607.2d');
        if (!src || (part.what === 'player' ? src.links?.[part.link]?.players ?? [] : src.links?.[part.link]?.values ?? []).length === 0) return deny('Nothing was chosen, so there is nothing to reveal.', 'CR 118.3', 'CR 607.2d');
        break;
      case 'getCounters': {
        // FAST5X E27 (CR 122.1f, 614.17b): a player who can't get counters can't pay "get N poison counters"
        const cant = part.amount > 0 ? cantDo(s, 'haveCountersPut', player) : null;
        if (cant) return deny(`You can't get poison counters, so this cost can't be paid. ${cant.message}`, 'CR 122.1f', 'CR 614.17b', 'CR 118.3');
        break;
      }
      case 'exileTop':
        // edh-d-74 (CR 701.13a, 118.3; Thought Lash ruling 2008-10-01): "If your library has no cards in it, you can't activate the last ability"; the same for several cards
        { // a cost paid several times (a cumulative upkeep with several age counters) needs all its cards at once: the parts are summed
          const total = plan.other.reduce((n, x) => n + (x.kind === 'exileTop' ? x.count : 0), 0);
          if ((s.zones.library[player]?.length ?? 0) < total) return deny(`You can't exile ${total} cards from the top of your library: it has fewer.`, 'CR 701.13a', 'CR 118.3');
        }
        break;
      case 'eachOtherGainsLife':
        // edh-e-16 (CR 119.7, 118.3; Reverent Silence): every other player still in the game must be able to gain life (a cost that has a player gain life can't be paid if that player can't)
        if (s.players.some((p) => p.id !== player && !p.hasLost && playerRestricted(s, p.id, 'cantGainLife'))) return deny('A player who would gain life from this cost can\'t gain life, so this cost can\'t be paid.', 'CR 119.7', 'CR 118.3');
        break;
      case 'opponentCreatesToken':
        // edh-g-11 (CR 118.3, 111.2): the opponent is chosen as the cost is paid; with no opponent in the game there is nobody to create the token
        if (!s.players.some((p) => p.id !== player && !p.hasLost)) return deny('There is no opponent to create the token, so this cost can\'t be paid.', 'CR 118.3', 'CR 111.2');
        break;
      case 'opponentGainsLife':
        // edh-cast-14 (CR 119.7, 118.3; Scryfall ruling 2020-08-07 of Invigorate): an opponent who can't gain life can't be chosen; a replacement of the gain does not stop the payment
        if (!opponentsWhoCanGain(s, player).length) return deny('No opponent can gain life, so this cost can\'t be paid.', 'CR 119.7', 'CR 118.3');
        break;
      case 'confirm':
        break;
      case 'manual':
        return deny(`This cost can't be paid automatically yet: ${part.text}`, 'CR 118.3');
      default:
    }
    if (isPickPart(part) && !pickFeasible(s, player, sourceId, plan, part)) return deny(`You don't have enough permanents or cards to pay: ${partText(part)}.`, 'CR 118.3');
  }
  // Each object can pay only one part (two "Sacrifice a creature" parts need two creatures, CR 118.3).
  if (!findAssignment(s, player, sourceId, plan, [], false)) return deny('Those cost parts need the same permanents or cards, so they can\'t all be paid.', 'CR 118.3');
  return null;
}

/** edh-cast-14 (CR 119.7): the opponents of `player` still in the game who can gain life. */
export function opponentsWhoCanGain(s: GameState, player: PlayerId): PlayerId[] {
  return s.players.filter((p) => p.id !== player && !p.hasLost && !playerRestricted(s, p.id, 'cantGainLife')).map((p) => p.id);
}

/** CR 701.61a: does the player control a Food? */
export function hasFood(s: GameState, player: PlayerId): boolean {
  return foods(s, player).length > 0;
}

/** The Foods a player controls (Artifact — Food, CR 701.61a). */
export function foods(s: GameState, player: PlayerId): ObjectId[] {
  return s.zones.battlefield.filter((id) => {
    const o = s.objects[id];
    return o !== undefined && o.controller === player && !o.phasedOut && charsOfObject(s, o).subtypes.includes('Food');
  });
}

/**
 * CR 701.61a, 614.17b (WP31 review): what can pay a forage: the graveyard cards a "can't" effect lets the player exile and the Foods it lets the player
 * sacrifice ("cards in graveyards can't be exiled", "artifacts can't be sacrificed").
 */
export function forageOptions(s: GameState, player: PlayerId, castOrActivate: boolean | 'mana' = false): { yard: ObjectId[]; food: ObjectId[] } {
  return {
    yard: (s.zones.graveyard[player] ?? []).filter((id) => costUseDenial(s, player, id, 'exile') === null),
    food: foods(s, player).filter((id) => costUseDenial(s, player, id, 'sacrifice', undefined, castOrActivate) === null),
  };
}

let manaUncounted = false;

/**
 * AP1 review: runs a pure read in which every mana payment counts as payable (`manaDenial` answers null; the other cost parts are still checked). For a player
 * who controls a mana ability the engine leaves to them (a painland's colored ability, City of Brass, Ancient Tomb: activated by hand, CR 605.3b), the engine
 * can't tell what mana they could make, so smart auto-pass (core/legal.ts#hasPriorityActions) asks whether an action would be legal if the mana were there,
 * and stops for the player rather than pass for them silently. Synchronous and restored on exit, so nothing outside the read sees it.
 */
export function assumingManaPayable<T>(read: () => T): T {
  const was = manaUncounted;
  manaUncounted = true;
  try {
    return read();
  } finally {
    manaUncounted = was;
  }
}

/**
 * Whether the mana part of a plan could be paid (floating mana plus mana abilities, CR 601.2g-h) given what the other cost
 * parts use up: a permanent that is sacrificed or returned can still be tapped for mana first, one that is tapped for a
 * cost can't (see cost-pick.ts).
 */
export function manaDenial(s: GameState, player: PlayerId, sourceId: ObjectId | null, plan: CostPlan): Denial | null {
  if (plan.mana.length === 0 || manaUncounted) return null;
  if (findAssignment(s, player, sourceId, plan, [], true)) return null;
  // the mana alone could be paid, but only by sacrificing permanents whose counters a "remove counters" part needs
  const counterFree = { ...plan, other: plan.other.filter((p) => p.kind !== 'removeCounters') };
  if (counterFree.other.length < plan.other.length && findAssignment(s, player, sourceId, counterFree, [], true)) {
    return deny(`You can't pay ${manaCostText(plan.mana)} without sacrificing the permanents whose counters this cost removes.`, 'CR 601.2h', 'CR 118.3');
  }
  const why = manaShortfallWords(s, player, plan);
  return deny(`You can't pay ${manaCostText(plan.mana)} with the mana you can produce.${why.text}`, 'CR 601.2h', 'CR 118.3', ...why.rules);
}

/** "A, B and C" */
const andList = (xs: readonly string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/**
 * Why mana the player can make doesn't pay `plan`'s mana, for a denial: the sources whose mana can't be spent on it (CR 106.6, 609.4: Myr Superion takes mana
 * only from creatures; Pillar of the Paruns's mana only casts multicolored spells), and what a {S} or {C} symbol needs (CR 107.4h, 107.4c). Empty when none applies.
 */
export function manaShortfallWords(s: GameState, player: PlayerId, plan: CostPlan): { text: string; rules: string[] } {
  const parts: string[] = [];
  const rules: string[] = [];
  const bad = unusableManaSources(s, player, plan.spend);
  const bySource = bad.filter((b) => b.why === 'source').map((b) => b.name);
  const byRestriction = bad.filter((b) => b.why === 'restriction').map((b) => b.name);
  if (bySource.length > 0) { parts.push(`It takes mana only from some sources, so ${andList(bySource)} can't pay for it.`); rules.push('CR 609.4'); }
  if (byRestriction.length > 0) { parts.push(`The mana of ${andList([...new Set(byRestriction)])} can't be spent on it (a spending restriction).`); rules.push('CR 106.6'); }
  const sickObjs = bad.filter((b) => b.why === 'sick');
  if (sickObjs.length > 0) {
    const when = summoningSickWhenWords(s.turn.number, sickObjs.flatMap((b) => (s.objects[b.objectId] ? [s.objects[b.objectId]!.controlledSinceTurn] : [])));
    parts.push(`${andList(sickObjs.map((b) => b.name))} ${when}, so ${sickObjs.length === 1 ? 'its' : 'their'} {T} mana abilities can't be used yet (summoning sickness).`);
    rules.push('CR 302.6');
  }
  if (plan.mana.some((m) => m.kind === 'snow')) { parts.push('Each {S} must be paid with mana from a snow source.'); rules.push('CR 107.4h'); }
  if (plan.mana.some((m) => m.kind === 'colorless')) { parts.push('Each {C} must be paid with colorless mana.'); rules.push('CR 107.4c'); }
  const short = colorShortfall(s, player, plan);
  if (short.length > 0) { parts.push(...short); rules.push('CR 106.1b'); }
  return { text: parts.map((x) => ` ${x}`).join(''), rules };
}

/**
 * The colors a cost needs more of than the player's untapped sources and floating mana can make (CR 106.1b, 107.4a, 107.4e): "It needs {R}{R}, but you can
 * make only 1 red mana (Steam Vents)."; a hybrid symbol counts mana of either of its colors ("{R/G}{R/G}{R/G} (red or green mana)"). Each source counts once,
 * as many mana of those colors as its best ability adds. Empty when every color is covered.
 */
function colorShortfall(s: GameState, player: PlayerId, plan: CostPlan): string[] {
  const need = new Map<string, { colors: Color[]; n: number; symbols: string }>();
  for (const m of plan.mana) {
    if ((m.kind !== 'colored' && m.kind !== 'hybrid') || m.xOnly === true) continue;
    const colors = m.kind === 'colored' ? [m.color] : [...m.colors];
    const key = colors.join('/');
    const g = need.get(key) ?? { colors, n: 0, symbols: '' };
    g.n += 1; g.symbols += `{${key}}`;
    need.set(key, g);
  }
  if (need.size === 0) return [];
  const sources = manaSources(s, player, undefined, plan.spend);
  const pool = s.players.find((p) => p.id === player)?.manaPool ?? [];
  const out: string[] = [];
  for (const g of need.values()) {
    // a hybrid symbol is also paid by the plain symbols of its colors: those count against the same mana
    const n = g.n + (g.colors.length > 1 ? g.colors.reduce((k, c) => k + (need.get(c)?.n ?? 0), 0) : 0);
    const from: string[] = [];
    const floating = pool.filter((u) => g.colors.includes(u.type as Color) && u.restriction === undefined).length;
    let have = floating;
    if (floating > 0) from.push('your unspent mana');
    for (const src of sources) {
      const most = Math.max(0, ...src.modes.map((m) => m.units.filter((u) => u.some((t) => g.colors.includes(t as Color))).length));
      if (most > 0) { have += most; from.push(src.name); }
    }
    if (have >= n) continue;
    const word = g.colors.map((c) => COLOR_NAMES[c]).join(' or ');
    const what = g.colors.length > 1 ? `${g.symbols} (${word} mana)` : g.symbols;
    out.push(have === 0 ? `It needs ${what}, but none of your untapped mana sources can make ${word} mana.`
      : `It needs ${what}, but you can make only ${have} ${word} mana (${andList([...new Set(from)])}).`);
  }
  return out;
}

// ---- "exile a card from your graveyard and pay its mana cost" (edh-j-311, CR 601.2b, 601.2f, 118.3, 202.1) ------------------------------------------------

/** The part of the plan that exiles a card and pays its mana cost, not yet resolved to a card. */
const payItsManaPart = (plan: CostPlan): Extract<PlanPart, { kind: 'exileFrom' }> | undefined => plan.other.find((p): p is Extract<PlanPart, { kind: 'exileFrom' }> => p.kind === 'exileFrom' && p.payManaCost === true && p.chosen === undefined);
export const hasPayItsManaCost = (plan: CostPlan): boolean => payItsManaPart(plan) !== undefined;

/** The plain pick part (the card to exile) of an unresolved "and pay its mana cost" part. */
export function payItsManaPick(plan: CostPlan): PickPart | undefined {
  const part = payItsManaPart(plan);
  if (part === undefined) return undefined;
  const { payManaCost: _flag, ...pick } = part;
  void _flag;
  return pick as PickPart;
}

/**
 * The plan with the card `id` chosen for its "exile a card and pay its mana cost" part (CR 601.2b): the part exiles that card, and the card's mana cost (as it is in the graveyard: {X} is 0 there,
 * CR 107.3h; a card with no mana cost adds nothing) is mana of the same cost (CR 601.2f, 118.3).
 */
export function payItsManaCostWith(s: GameState, plan: CostPlan, id: ObjectId): CostPlan {
  if (plan.late !== undefined) return plan.late.apply(payItsManaCostWith(s, plan.late.raw, id));
  const at = plan.other.findIndex((p) => p.kind === 'exileFrom' && p.payManaCost === true && p.chosen === undefined);
  if (at < 0) return plan;
  const part = plan.other[at] as Extract<PlanPart, { kind: 'exileFrom' }>;
  const { payManaCost: _flag, ...rest } = part;
  void _flag;
  const obj = s.objects[id];
  const cost = (obj === undefined ? [] : charsOfObject(s, obj).manaCost ?? []).filter((m) => m.kind !== 'variable');
  return { ...plan, mana: [...plan.mana, ...cost], other: plan.other.map((p, i) => (i === at ? ({ ...rest, chosen: [id] } as PlanPart) : p)) };
}

/** CR 601.2b, 118.3: payable when some card the part can exile leaves the whole cost, with that card's mana cost added, payable. */
function payItsManaCostDenial(s: GameState, player: PlayerId, sourceId: ObjectId | null, plan: CostPlan): Denial | null {
  const pick = payItsManaPick(plan);
  if (pick === undefined) return null;
  const taken = new Set(plan.other.flatMap((p) => ('chosen' in p && p.chosen ? p.chosen : [])));
  const options = pickCandidates(s, player, sourceId, plan, pick).filter((id) => !taken.has(id));
  let first: Denial | null = null;
  for (const id of options) {
    const d = planDenial(s, player, sourceId, payItsManaCostWith(s, plan, id));
    if (!d) return null;
    first ??= d;
  }
  return first ?? deny(`You have no card to exile for ${partText(plan.other.find((p) => p.kind === 'exileFrom' && p.payManaCost === true)!)}.`, 'CR 118.3', 'CR 601.2b');
}

export function planDenial(s: GameState, player: PlayerId, sourceId: ObjectId | null, given: CostPlan): Denial | null {
  const plan = effectPlan(given, sourceId);
  if (hasOneOf(plan)) return firstPayable(plan, (o) => planDenial(s, player, sourceId, o)); // FAST5X E27 (CR 601.2b, 118.3)
  if (hasPayItsManaCost(plan)) return payItsManaCostDenial(s, player, sourceId, plan); // edh-j-311 (CR 601.2b, 118.3)
  if (hasWaterbend(plan)) return waterbendDenial(s, player, sourceId, plan);
  return partsDenial(s, player, sourceId, plan) ?? manaDenial(s, player, sourceId, plan);
}

/**
 * FAST5X E10, CR 701.67a, 118.3: a plan with a waterbend cost can be paid when some number of taps (0 to the cap, each paying {1} of the waterbend cost's generic
 * mana) leaves the rest payable. The denial is the one of paying it all with mana. Pure.
 */
function waterbendDenial(s: GameState, player: PlayerId, sourceId: ObjectId | null, plan: CostPlan): Denial | null {
  const tap: PickPart = { kind: 'tapUntapped', filter: WATERBEND_TAPS, count: 1 };
  const cap = Math.min(waterbendCap(plan), pickCandidates(s, player, sourceId, plan, tap).length);
  let first: Denial | null = null;
  for (let k = 0; k <= cap; k++) {
    const d = planDenial(s, player, sourceId, waterbendWith(plan, k));
    if (!d) return null;
    first ??= d;
  }
  return first;
}

/**
 * The largest X the player can afford for a cost built by `makePlan(x)`, or -1 if even X = 0 is unaffordable.
 * Cost grows with X, so the scan stops at the first unaffordable value (capped to keep it cheap).
 */
export function maxAffordableX(s: GameState, player: PlayerId, sourceId: ObjectId | null, makePlan: (x: number) => CostPlan, cap = 60): number {
  const xs = payableXs((x) => planDenial(s, player, sourceId, makePlan(x)) === null, false, cap);
  return xs.length ? xs[xs.length - 1]! : -1;
}

/** The largest X ever offered: a cost that only grows with X is searched up to here beyond the values tried one by one. */
export const X_LIMIT = 1000;

/**
 * The values of X (ascending) for which `payable(x)` holds (CR 107.3a, 601.2h). With `scanAll` (an X in a part's filter, `costFilterHasX`: "an artifact with mana value X" fits
 * only some values; restricted mana that pays only from some X on) every value from 0 to `cap` is tried, and when `cap` is payable the largest payable X up to `limit` is searched
 * beyond it. A cost that only grows with X is payable from 0 up to some largest value, found by doubling and halving (each probe reads the whole battlefield), up to `limit`.
 */
export function payableXs(payable: (x: number) => boolean, scanAll: boolean, cap = 60, limit = X_LIMIT): number[] {
  const out: number[] = [];
  const largest = (from: number): number => {
    let lo = from; // payable
    let hi = limit + 1; // unpayable (or past the limit)
    for (let step = 1; lo + step <= limit; step *= 2) {
      if (payable(lo + step)) lo += step;
      else { hi = lo + step; break; }
    }
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (payable(mid)) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  if (scanAll) {
    for (let x = 0; x <= cap; x++) if (payable(x)) out.push(x);
    if (cap < limit && out[out.length - 1] === cap) for (let x = cap + 1, lo = largest(cap); x <= lo; x++) out.push(x);
    return out;
  }
  if (!payable(0)) return out;
  for (let x = 0, lo = largest(0); x <= lo; x++) out.push(x);
  return out;
}
