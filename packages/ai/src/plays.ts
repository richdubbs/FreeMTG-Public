/**
 * Scoring the priority actions `legalActions` lists (CR 117.1): playing a land (CR 305), casting a spell (CR 601), activating an ability (CR 602, 606).
 * Mana abilities are never chosen here: the engine's auto-payer activates them while paying (CR 605.3b); the one exception is a mana ability that sacrifices
 * a creature about to be lost anyway that leaves something behind when it dies (`manaOutletUseful`).
 */
import { commanderIdentity, commandersOf, faceChars, findAbility, hasKeyword, legalActions, ptNumbers, type AbilityDef, type Condition, type EffectProgram, type Chars, type LegalAction, type ManaSymbol, type ObjectFilter, type ObjectId, type PlayerId, type TargetChoice, type TargetSpec, isSummoningSick, OVERLOAD, overloadProgram, cantSearchLibraries } from '@openmtg/engine';
import { availableMana, battlefield, boardPower, canTapToAttack, castTax, controller, costChange, creatures, gainsNoLife, hand, isMyTurn, isType, kw, LETHAL, lethalDamage, libraryCount, life, LIBRARY_MARGIN, multi, pt, safeToDraw, stackTop, type Ctx } from './context';
import { attackIsLethal, couldBlock, safeAttack, winsBlock } from './attack';
import { fighter, toPlayer } from './fight';
import { asksByHand, auraPolarity, manaAura, modePrograms, ownDraws, possibleDraws, programOf, qty, summarize, usefulSummary, reanimatingAura, type Summary } from './intent';
import { actionLife, affordsLife, burnReach, castPunishment, castTriggerLife, effectLife, modeLife, outOfBurnReach, painPlan, phyrexianLife, punishedCards, survives, lifeIntoAttack } from './life';
import { alreadyGiven, hasGrantedKeywords } from './again';
import { crewPart, scoreCrew } from './crew';
import { isStation, scoreStation } from './station';
import { scoreSelfAnimation, selfAnimation } from './animate';
import { savesLife, diesValue, lifeBackOnly, lostAnyway, regenerateScore, rescueScore, deathDrain, borrowedSpent, leavesAtEndStep } from './rescue';
import { saveScore, teamRegenScore, transformSaveScore, withoutIdleTeamRegen } from './save';
import { bestPick, discardedAnyway, effectScore, exilePermitEndsThisTurn, sizedByPower, type Timing, onlyOppCastLock } from './score';
import { countOf, wardBlocks } from './readings';
import { selfHarm } from './selfharm';
import { combatHits, lethalTo, removesOf, stackBoosts, total } from './stakes';
import { chosenTargets, spellAbilityOf, stackSummary } from './source';
import { holdsNow } from './conditions';
import { chooseFrom, estimatePool, graveyardWorth, legendCopy, matches, wantOf, type Want, attachGives, withGives, pumpGain, stackSaveGain } from './targets';
import { cardValue, neutralized, neverAttacks, utilityLand, value } from './value';
import { delayedSelfLoss, alternativeSacrificeLoss, discardPayoff, drawback, effectWorth, extraCostLoss, hurtsSelf, loansDue, massNet, OWN, sweepReaches, sweepsHitMine, upkeepLoans, extraCostMana, borrowedFeeds, energyUpkeep } from './own';
import { isMain, type Window } from './windows';
import { cardsInsteadOfMana, costlyAlternative, extraScore, lifeInsteadOfMana, lifeLoss } from './choices';
import { emptyVote, graveyardReturns, specialScore, unlocksThisDoor } from './specials';
import { entersTapped, handCosts, manaUnits, manaUnitsBy, payable, payableThen, unitsAtNextUpkeep, type Unit, paidFrom, selfSacrificeUnitsBy } from './mana';
import { largestX, setUpActivation } from './miracle';
import { counterLoopPing, counterLoopSpent, loopActivation, loopLifelinkActivation, returnsWithToken } from './combos';
import { stormScore, toPlayer as stormHit } from './storm';
import { castPayScore } from './castpay';
import { castDecksSelf } from './castdraws';
import { pumpLadderScore } from './pumpladder';
import { cardsToShed, keepValue } from './hand';
import { onlyFillsOwnGraveyard, ownGraveyardSealed, reanimationWaits } from './reanimator';
import { sharedBoostNet } from './tribal';
import { attackLeft, costTapsBlockers, costTapsCreature, helpsDefense } from './guard';
import { proliferateHelps, ownHarmfulCounters } from './proliferate';
import { boostedPlays, helpsOpponentsMore } from './boosters';
import { keepsNight } from './daynight';
import { enterRemovalWaits } from './twoforone';
import { drawsShed } from './handfull';

/** Life at or below which a single burn spell is likely lethal: counter mana is kept open whatever the board. */
const LOW_LIFE_COUNTER = 5;

const PERMANENT = ['Creature', 'Artifact', 'Enchantment', 'Planeswalker', 'Battle'];

type Activated = Extract<AbilityDef, { kind: 'activated' }>;

export function scoreAction(ctx: Ctx, la: LegalAction, w: Window): number {
  const a = la.action;
  if (a.type === 'playLand') {
    if (spellFaceKept(ctx, a.card, a.face ?? 0)) return 0;
    if (w === 'myMain1' && landfallCombatLater(ctx)) return 0;
    if (landfallWaits(ctx, w)) return 0;
    if (impulseBeforeLand(ctx, a.card, w)) return 0;
    const first = Math.max(landfallFirst(ctx, w), bounceAfterCast(ctx, a.card, a.face ?? 0, w));
    // CR 611.2a: a land exiled with a permission to play it (Light Up the Stage, Jeska's Will) before one from the hand, which doesn't run out
    const exiled = ctx.view.objects[a.card]?.zone === 'exile' ? 3 : 0;
    if (first <= 0 && ctx.view.objects[a.card]?.zone === 'hand' && castFromTopFirst(ctx, w)) return 0;
    return first > 0 ? first : 1000 + exiled + landPreference(ctx, a.card, a.face ?? 0) - (spellFace(ctx, a.card, a.face ?? 0) !== undefined ? 3 : 0) + fromLibrary(ctx, a.card);
  }
  // CMP1 (CR 116.2g, 702.139a): put the companion into the hand for {3}: a card more, taken once its other plays are made (the lowest positive score).
  // (not when the {3} would leave too little mana for a counterspell it holds, as for a permanent spell: reserveForCounter)
  // (nor, before combat, when a spell it holds for the second main phase would then be unaffordable; nor when the {3} strands a card it holds for the
  // opponent's turn: as for a sorcery-speed mana sink)
  if (a.type === 'special' && a.kind === 'companion') {
    if (reserveForCounter(ctx, { manaValue: 3 } as Chars)) return 0;
    if (w === 'myMain1' && heldForMain2(ctx, 1)) return 0;
    return isMain(w) && strandsHeldCard(ctx, { cost: COMPANION_COST } as Activated, 1) ? 0 : 1;
  }
  // CR 702.106a: turn its own face-down conspiracy face up, so its abilities work (the lowest positive score: after its other plays)
  if (a.type === 'special' && a.kind === 'turnConspiracyFaceUp') return 1;
  // foretell, suspend, plot and ninjutsu (specials.ts)
  const special = specialScore(ctx, la, w, (id, face, win) => scoreCast(ctx, id, face, win));
  if (special !== undefined && a.type !== 'activate') return special;
  let score = 0;
  let def: Activated | undefined;
  if (a.type === 'cast') {
    if (!isMain(w) && a.method === undefined && flashSacrificesIt(ctx, a.card)) return 0; // Necromancy's own flash: cast off timing it is sacrificed at the next cleanup step (CR 601.3b)
    const cw = isMain(w) && grantedThisTurnOnly(ctx, a) ? 'oppEnd' : w;
    const flashBefore = ctx.flashNow;
    if (!isMain(w)) ctx.flashNow = a.card; // offered outside its main phase: the bot may cast it as though it had flash
    try {
      score = a.method === 'evoke' ? scoreEvoke(ctx, a.card, a.face ?? 0, cw) : scoreCast(ctx, a.card, a.face ?? 0, cw);
    } finally { ctx.flashNow = flashBefore; }
    if (a.method === OVERLOAD) score = scoreOverload(ctx, a.card, a.face ?? 0, cw, score);
    if (score > 0 && a.method === undefined) score = adventureFirst(ctx, a.card, a.face ?? 0, score, cw);
    if (score > 0 && a.method === undefined) score = landfallAhead(ctx, a.card, score, w);
    // CR 702.109a: a creature cast for its dash cost gains haste and returns to its owner's hand at the beginning of the next end step: worth casting only
    // before combat, where it can attack this turn (half the creature's worth: it does not stay); after combat it would only go back to the hand.
    if (a.method === 'dash') score = w === 'myMain1' ? Math.round(scoreCast(ctx, a.card, a.face ?? 0, 'myMain2') / 2) : 0;
    // a card the opponent's discard on the stack would take anyway (Mind Rot at the bot): cast now, as it would be at the end of the opponent's turn
    if (score <= 0 && a.method === undefined && w === 'response' && discardedAnyway(ctx, a.card)) score = scoreCast(ctx, a.card, a.face ?? 0, 'oppEnd');
    if (a.method !== 'evoke' && digsForLand(ctx, a.card, a.face ?? 0, w)) {
      const base = score > 0 ? score : scoreCast(ctx, a.card, a.face ?? 0, 'oppEnd'); // an instant's draw is otherwise kept for the end of the turn
      if (base > 0) score = DIG_FOR_LAND + Math.min(base, 50);
    }
    // a storm spell's chain (storm.ts): the spells before it, then it
    if (a.method === undefined || ctx.view.objects[a.card]?.zone === 'graveyard') score = stormScore(ctx, a.card, w, (id, win) => scoreCast(ctx, id, 0, win), score) ?? score;
    // a spell that pays off the bot's own "whenever you cast" triggers: Guttersnipe's damage, prowess on an unblocked attacker (castpay.ts)
    if (a.method === undefined) score = castPayScore(ctx, a.card, w, (id, win) => scoreCast(ctx, id, 0, win), score) ?? score;
  }
  if (a.type === 'cast' && score > 0 && score < LETHAL && castIntoLock(ctx, a.card, a.face ?? 0, a.method)) score = 0;
  if (a.type === 'cast' && score <= 0 && a.method === undefined) score = lockFirst(ctx, a.card, a.face ?? 0, w) ?? score;
  else if (a.type === 'activate') {
    def = activatedDef(ctx, a.source, a.ability);
    const setUp = def ? setUpActivation(ctx, def, w, activatedThisTurn(ctx, a.source, a.ability)) : undefined; // miracle set-up (miracle.ts)
    score = special ?? setUp ?? (def && !freeRepeat(ctx, a.source, a.ability, def) && !sameEffectAgain(ctx, a.source, a.ability, def) && !combatKeywordTooLate(ctx, def) && !emptyLinkedOnly(ctx, a.source, def) && !combatPreventionWasted(ctx, a.source, a.ability, def) ? scoreActivate(ctx, a.source, def, w) : 0);
    // a pass of the bot's own untap loop (combos.ts): one more hasty copy, before combat, rather than attacking with the source
    if (def && score < LOOP_PASS && loopActivation(ctx, a.source, def)) score = LOOP_PASS;
    // a pass of its counter loop: lifelink for the damage piece, then each "remove a counter: 1 damage" (Heliod, Sun-Crowned with Walking Ballista)
    if (def && score < LOOP_PASS && (loopLifelinkActivation(ctx, def) || counterLoopPing(ctx, a.source, def))) score = LOOP_PASS;
    if (def && counterLoopSpent(ctx, a.source, def)) score = 0; // the loop's passes for this turn are spent (combos.ts LOOP_PASSES)
  }
  // a planeswalker's "exile the top card of your library, you may cast it" goes first: cast from the hand afterwards, with the mana it leaves (impulseWalkerFirst)
  if (score > 0 && score < LETHAL && a.type === 'cast' && a.method === undefined && ctx.view.objects[a.card]?.zone === 'hand' && impulseWalkerFirst(ctx, w)) return 0;
  // a self-sacrificing turn-control ability, a face-down permanent turned face up; an alternative cost of cards while the mana cost is payable (choices.ts)
  if (score <= 0) score = extraScore(ctx, la, w) ?? score;
  if (score > 1 && costlyAlternative(ctx, la)) score -= 1;
  // CR 118.9: the permanents an alternative cost sacrifices are part of the price (Fireblast's two Mountains): short of a lethal play, worth only an effect
  // that outweighs them (own.ts#alternativeSacrificeLoss), as for an additional cost (scoreCastOf)
  if (score > 0 && score < LETHAL && a.type === 'cast' && a.method !== undefined) {
    const lost = alternativeSacrificeLoss(ctx, la);
    const ab = lost > 0 ? spellAbilityOf(ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''], a.face ?? 0) : undefined;
    const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
    if (lost === Infinity || (program && programWorth(ctx, program, 0) <= lost * OWN)) return 0;
  }
  // a spell that only gains the bot life (Healing Salve), short of one that saves it, waits for its own main phase while a "whenever you gain life" permanent
  // waits in hand (Ajani's Pridemate): cast after it there (`triggerFirst`), its gain also sets that permanent off (CR 603.2)
  if (score > 0 && score < 50 && a.type === 'cast' && !(isMain(w) && isMyTurn(ctx)) && gainWaitsForPayoff(ctx, a.card, a.face ?? 0)) return 0;
  // likewise a cheap instant short of an answer (Opt at the end of the opponent's turn) while a "whenever you cast an instant or sorcery spell" creature
  // the bot can cast next turn waits in hand (Talrand, Young Pyromancer, Archmage Emeritus): cast after it, the spell also sets it off (CR 603.2)
  if (score > 0 && score < 50 && a.type === 'cast' && !(isMain(w) && isMyTurn(ctx)) && spellWaitsForPayoff(ctx, a.card)) return 0;
  // CR 500.8: an added combat phase no creature of the bot's could attack in, or one taken before the regular combat (addedCombatMisplayed)
  if (score > 0 && score < LETHAL && (a.type === 'cast' || a.type === 'activate') && addedCombatMisplayed(ctx, a.type === 'cast' ? programOf(spellAbilityOf(ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''], a.face ?? 0)) : programOf(def), w)) return 0;
  // a sorcery-speed mana sink (level up, a Class level) in the precombat main phase waits for the second main phase when a spell held for it is worth more
  if (score > 0 && score < LETHAL && a.type === 'activate' && def?.sorcerySpeed === true && w === 'myMain1' && heldForMain2(ctx, score, def.cost.mana ?? []) && !landsBackOnHit(ctx, a.source)) return 0;
  // a spell that does nothing to the opponents' permanents (ramp, card draw, burn at a player), in the precombat main phase, waits for the second main phase
  // when its mana would leave too little for a creature held for that phase that is worth more (seven lands, Explosive Vegetation and Primeval Titan)
  if (score > 0 && score < LETHAL && a.type === 'cast' && w === 'myMain1' && castWaitsForMain2(ctx, a.card, a.face ?? 0, score)) return 0;
  // likewise a creature cast before combat for its haste (Monastery Swiftspear) whose mana a better spell held for the second main phase needs (Talrand,
  // Sky Summoner): it waits, and the mana goes to that spell after combat (CR 505.1, 702.10b)
  const hasty = a.type === 'cast' && w === 'myMain1' && ctx.chars(a.card)?.types.includes('Creature') === true && (hasKeyword(ctx.chars(a.card)!, 'haste') || boardGivesHaste(ctx, a.card));
  if (score > 0 && score < LETHAL && hasty && !weighingMain2) {
    weighingMain2 = true;
    try { if (heldForMain2(ctx, score, ctx.chars(a.card)?.manaCost ?? [])) return 0; } finally { weighingMain2 = false; }
  }
  // CR 711.2, 702.87a: level up once the highest LEVEL bracket is reached gives nothing more (Kargan Dragonlord at 8 pumps its power with the mana instead)
  if (score > 0 && a.type === 'activate' && def && pastTopLevel(ctx, a.source, def)) return 0;
  // CR 732.2b: at night, a second spell of its own turn that would turn its own werewolves back by day waits for a later turn (daynight.ts)
  if (score > 0 && score < 500 && a.type === 'cast' && keepsNight(ctx)) return 0;
  // CR 207.2c, 305.1: an instant or sorcery whose landfall branch is stronger ("If you had a land enter the battlefield under your control this turn, ~
  // deals 3 damage ... instead", Searing Blaze) waits for a turn with the bot's own land drop, short of a lethal play
  if (score > 0 && score < LETHAL && a.type === 'cast' && landfallBranchMissed(ctx, a.card, a.face ?? 0)) return 0;
  // CR 119.4: life paid instead of the mana cost (Snuff Out) is not paid for a target worth less than that life (choices.ts#lifeLoss).
  if (score > 0 && score < LETHAL && !lifeWorthPaying(ctx, la)) return 0;
  // CR 107.4f, 119.4: nor one whose Phyrexian symbols its sources can't pay, for 2 life each, when that life is worth more than what the play does (a cantrip or
  // 1 damage to a player while its own life is low)
  if (score > 0 && score < LETHAL && !phyrexianLifeWorthPaying(ctx, la, score)) return 0;
  // CR 118.9: a counterspell cast by exiling or discarding another card (Force of Will) is two cards for one: kept for a spell worth that much.
  if (score > 0 && score < LETHAL && !pitchWorthPaying(ctx, la)) return 0;
  // An ability paid for with life is not activated again in the same turn unless it wins the game (CR 107.4f, 119.4).
  if (score > 0 && score < LETHAL && a.type === 'activate' && def && actionLife(ctx, a, def.cost) > 0 && activatedThisTurn(ctx, a.source, a.ability)) return 0;
  // a sorcery-speed mana sink (level up, equip) in its own main phase leaves the mana a card held for the opponent's turn needs, when that card is worth more
  if (score > 0 && score < LETHAL && a.type === 'activate' && def?.sorcerySpeed === true && isMain(w) && strandsHeldCard(ctx, def, score)) return 0;
  // CR 119.4, 107.4f: a play whose life payment the bot can't spare is not made (at 0 life it would lose before the spell resolved, CR 104.3b).
  if (score > 0 && !affordsLife(ctx, actionLife(ctx, a, def?.cost), score)) return 0;
  // CR 104.3b, 704.5a: nor one whose own effect, or the mana sources that would pay for it, take the bot's last life (Night's Whisper, Ancient Tomb).
  // the triggers its cast sets off count too: "whenever a player casts a spell ..., ~ deals 2 damage to that player" (Eidolon of the Great Revel, CR 603.2),
  // counted once: `playSelfLife` already holds `castTriggerLife`, so `castPunishment` adds only what that one does not read
  const punish = a.type === 'cast' ? Math.max(0, castPunishment(ctx, a.card) - castTriggerLife(ctx, a.card)) : 0;
  if (score > 0 && (a.type === 'cast' || a.type === 'activate') && !survives(ctx, actionLife(ctx, a, def?.cost) + playSelfLife(ctx, a, def) + punish)) return 0;
  // CR 302.6, 509.1a: nor, in its own main phase, one that taps the mana creature it needs as a blocker to live through the next attack
  if (score > 0 && score < LETHAL && a.type === 'cast' && tapsNeededBlocker(ctx, a.card, a.face ?? 0, w)) return 0;
  // CR 119.3, 120.3a: nor, short of a win or a play that keeps it in the game, one that pays its life down into reach of the burn an opponent has shown
  if (score > 0 && score < 500 && (a.type === 'cast' || a.type === 'activate')) {
    const paid = actionLife(ctx, a, def?.cost) + playSelfLife(ctx, a, def) + punish;
    if (paid > 0 && life(ctx, ctx.me) - paid <= burnReach(ctx)) return 0;
  }
  // CR 502.3, 509.1a: nor, in its own turn and short of a win, a spell whose mana comes from a creature it needs untapped to block the opponent's
  // next attack, when the spell does nothing for its defense (guard.ts)
  if (score > 0 && score < LETHAL && a.type === 'cast' && castTapsBlockers(ctx, a)) return 0;
  // CR 119.3, 506.4: nor one whose own effect pays its life down into reach of the opponent's next attack (Thoughtseize at 3 life facing a 2/2), short
  // of a win, a play that saves it, or one that meets that attack (a creature, removal, a sweep, an edict, tokens, life gain)
  if (score > 0 && score < 500 && (a.type === 'cast' || a.type === 'activate')) {
    const self = playSelfLife(ctx, a, def);
    if (self > 0 && lifeIntoAttack(ctx, actionLife(ctx, a, def?.cost) + self) && !meetsAttack(ctx, a, def)) return 0;
  }
  // CR 506.4, 510.1: nor, while an opponent's attack on it is under way, one whose life payment leaves no more life than the attackers it does not
  // remove deal (Ancient Tomb paying for a Bolt at 3 life against two 1-power attackers)
  if (score > 0 && score < LETHAL && (a.type === 'cast' || a.type === 'activate')) {
    const paid = actionLife(ctx, a, def?.cost) + playSelfLife(ctx, a, def);
    if (paid > 0 && diesToThisAttack(ctx, a, def, paid)) return 0;
  }
  // CR 603.2, 121.1, 701.9a: nor, short of a win or a play that saves it, one whose own draws and discards set off an opponent's "whenever an opponent
  // draws / discards a card" damage (Underworld Dreams, Megrim) for more life than the cards it gains (Faithless Looting into a Megrim: 4 life, no card)
  if (score > 0 && score < 500 && (a.type === 'cast' || a.type === 'activate')) {
    const p = playPunished(ctx, a, def);
    if (p.life > 0 && p.life > p.net) return 0;
  }
  // CR 701.23a, 724.2: nor, short of a win, a spell or an ability that searches the bot's own library while an opponent's permanent turns that search
  // against it: Opposition Agent (the opponent picks the cards and may play them) or Ob Nixilis, Unshackled (a creature and 10 life)
  if (score > 0 && score < LETHAL && (a.type === 'cast' || a.type === 'activate') && searchesOwnLibrary(playProgram(ctx, a, def)) && searchPunisher(ctx)) return 0;
  // CR 701.9a, 608.2d: nor "target opponent reveals their hand; you choose a [kind of] card from it; that player discards it" (Duress) at an opponent whose
  // whole hand it has seen, with no card of that kind there: the spell would take nothing
  if (score > 0 && score < LETHAL && a.type === 'cast' && handPickFindsNothing(ctx, a.card, a.face ?? 0)) return 0;
  // CR 121.4, 704.5b: nor, short of a win, a spell whose own draws and the bot's "whenever you cast or copy" draw triggers (Archmage Emeritus) would draw
  // its library down to nothing (castdraws.ts)
  if (score > 0 && score < LETHAL && a.type === 'cast' && castDecksSelf(ctx, a.card, a.face ?? 0)) return 0;
  if (score > 0 && a.type === 'cast') score += fromLibrary(ctx, a.card);
  return score;
}

/**
 * Whether a spell that reveals a target player's hand and has the bot choose a card of some kind from it (Duress, Thoughtseize) would find nothing, two
 * players: the opponent holds cards, the bot's view shows every one of them (seen earlier, CR 402.3), and none is of that kind.
 */
function handPickFindsNothing(ctx: Ctx, card: ObjectId, face: number): boolean {
  if (multi(ctx)) return false;
  const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[card]?.defId ?? ''], face);
  if (!ab || ab.kind === 'manual') return false;
  const steps = programOf(ab)?.steps ?? [];
  const revealed = new Set<string>();
  for (const st of steps) {
    const o = st as unknown as Record<string, unknown>;
    const what = o['what'] as { ref?: string; filter?: { zone?: unknown } } | undefined;
    if (st.op === 'reveal' && typeof o['as'] === 'string' && what?.ref === 'each' && what.filter?.zone === 'hand') revealed.add(o['as'] as string);
    if (st.op !== 'chooseObjects') continue;
    const from = o['from'] as { ref?: string; filter?: ObjectFilter & { is?: { ref?: string; name?: string } } } | undefined;
    const f = from?.filter;
    if (from?.ref !== 'each' || f?.is?.ref !== 'bound' || !revealed.has(f.is.name ?? '')) return false;
    const held = hand(ctx, ctx.opp);
    if (held.length === 0 || held.some((id) => !ctx.chars(id))) return false;
    const kind: ObjectFilter = { ...(f.anyOf ? { anyOf: f.anyOf } : {}), ...(f.types ? { types: f.types } : {}), ...(f.notTypes ? { notTypes: f.notTypes } : {}) };
    return !held.some((id) => matches(ctx, id, kind));
  }
  return false;
}

/** `punishedCards` of the effect a cast (an instant or sorcery) or an activation would have. */
function playPunished(ctx: Ctx, a: LegalAction['action'], def: Activated | undefined): { life: number; net: number } {
  if (a.type === 'activate') return punishedCards(ctx, def?.effect);
  if (a.type !== 'cast') return { life: 0, net: 0 };
  const d = ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''];
  if (!d?.faces[a.face ?? 0] || faceChars(d, a.face ?? 0).types.some((t) => PERMANENT.includes(t))) return { life: 0, net: 0 };
  const ab = spellAbilityOf(d, a.face ?? 0);
  return punishedCards(ctx, ab && ab.kind !== 'manual' ? programOf(ab) : undefined);
}

/** The effect of an instant or sorcery cast, or of an activation (a permanent spell's own effect is not read: Wood Elves still makes a creature). */
function playProgram(ctx: Ctx, a: LegalAction['action'], def: Activated | undefined): EffectProgram | undefined {
  if (a.type === 'activate') return def?.effect;
  if (a.type !== 'cast') return undefined;
  const d = ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''];
  if (!d?.faces[a.face ?? 0] || faceChars(d, a.face ?? 0).types.some((t) => PERMANENT.includes(t))) return undefined;
  const ab = spellAbilityOf(d, a.face ?? 0);
  return ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
}

/** Whether an effect searches its controller's own library (CR 701.23a): a `search` step of a library that names no other player's (Bribery searches the opponent's). */
export function searchesOwnLibrary(program: EffectProgram | undefined): boolean {
  const walk = (steps: readonly unknown[]): boolean => steps.some((st) => {
    const o = st as Record<string, unknown>;
    const owner = o['owner'] as { ref?: string } | undefined;
    if (o['op'] === 'search' && o['zone'] === 'library' && (o['who'] as { ref?: string } | undefined)?.ref === 'you' && (owner === undefined || owner.ref === 'you')) return true;
    return ['then', 'else', 'do', 'otherwise'].some((k) => Array.isArray(o[k]) && walk(o[k] as unknown[]));
  });
  return program !== undefined && walk(program.steps);
}

/**
 * Whether an opponent's permanent turns a search of the bot's own library against it (CR 724.2, 603.2): "You control your opponents while they're searching
 * their libraries" or "they exile each card they find" (Opposition Agent), or "Whenever an opponent searches their library, that player sacrifices a creature
 * ... and loses 10 life" (Ob Nixilis, Unshackled). A trigger that only helps its controller (Archivist of Oghma's life and card) is not counted.
 */
export function searchPunisher(ctx: Ctx): boolean {
  for (const p of ctx.opps) {
    for (const id of battlefield(ctx, p)) {
      for (const ab of ctx.chars(id)?.abilities ?? []) {
        const d = ab.def;
        if (d.kind === 'static' && d.effects.some((e) => e.s === 'rule' && (e.rule === 'controlSearching' || e.rule === 'searchFoundExiled'))) return true;
        if (d.kind !== 'triggered') continue;
        const onSearch = d.trigger.on.some((e) => { const r = e as unknown as Record<string, unknown>; return r['ev'] === 'action' && r['verb'] === 'search' && r['actor'] === 'opponent'; });
        if (onSearch && d.effect.steps.some((st) => st.op === 'loseLife' || st.op === 'sacrificeChoice')) return true;
      }
    }
  }
  return false;
}

/** Whether a play changes the opponent's next attack: a creature spell or a creature card returned to the battlefield (a blocker), or an effect that harms an object, sweeps, makes a player sacrifice, makes tokens or gains life. */
function meetsAttack(ctx: Ctx, a: LegalAction['action'], def: Activated | undefined): boolean {
  let program: ReturnType<typeof programOf>;
  if (a.type === 'cast') {
    const d = ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''];
    if (!d || !d.faces[a.face ?? 0]) return true;
    if (faceChars(d, a.face ?? 0).types.includes('Creature')) return true;
    const ab = spellAbilityOf(d, a.face ?? 0);
    if (!ab || ab.kind === 'manual') return true; // an effect the bot can't read is not judged
    program = programOf(ab);
  } else if (a.type === 'activate' && def) program = def.effect;
  else return true;
  const sum = summarize(program);
  return sum.uses.some((u) => (u.polarity === 'harm' && u.spec.kind !== 'player') || u.kind === 'reanimate') || sum.sweeps.length > 0 || sum.losses.length > 0 || sum.tokens > 0 || sum.lifeGain > 0;
}

/**
 * Whether paying `paid` life for this play during an opponent's attack on the bot (before combat damage) leaves it no more life than the unblocked
 * attackers the play does not remove deal, when it would survive that attack without the play (CR 506.4, 510.1, 120.3a). Before blockers are declared
 * this is judged only when the bot has no untapped creature to block with. The attackers removed are the creatures the play would harm as targets.
 */
function diesToThisAttack(ctx: Ctx, a: LegalAction['action'], def: Activated | undefined, paid: number): boolean {
  const combat = ctx.view.combat;
  if (!combat || (combat.damageSteps ?? 0) > 0 || ctx.view.turn.activePlayer === ctx.me) return false;
  const blocksLeft = ctx.view.turn.step === 'declareAttackers' && creatures(ctx, ctx.me).some((id) => !ctx.view.objects[id]?.tapped);
  if (blocksLeft) return false;
  const coming = combat.attackers.filter((x) => x.defender === ctx.me && x.blockedBy.length === 0 && (x as { blocked?: boolean }).blocked !== true);
  if (coming.length === 0) return false;
  const power = (ids: readonly ObjectId[]): number => ids.reduce((n, id) => n + Math.max(0, pt(ctx, id).power), 0);
  const now = life(ctx, ctx.me);
  if (now <= power(coming.map((x) => x.id))) return false; // the attack kills it anyway: holding back saves nothing
  const removed = new Set<ObjectId>();
  for (const u of summarize(actionProgram(ctx, a, def)).uses) {
    if (u.polarity !== 'harm') continue;
    for (const t of bestPick(ctx, u, null)?.targets ?? []) if (t.kind === 'object') removed.add(t.id);
  }
  return now - paid <= power(coming.map((x) => x.id).filter((id) => !removed.has(id)));
}

/** The effect of a cast spell (its spell ability) or of an activated ability; undefined for a permanent spell or an effect the bot can't read. */
function actionProgram(ctx: Ctx, a: LegalAction['action'], def: Activated | undefined): ReturnType<typeof programOf> {
  if (a.type === 'activate') return def?.effect;
  if (a.type !== 'cast') return undefined;
  const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''], a.face ?? 0);
  return ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
}

/**
 * A land played or a spell cast from the top of a library (Future Sight, Courser of Kruphix, Vizier of the Menagerie: CR 305.1, 601.2) is a card the
 * hand keeps: between two plays otherwise as good (a copy in hand and one on top), the one from the top. Less than any reason that separates two cards.
 */
const FROM_LIBRARY = 0.5;
function fromLibrary(ctx: Ctx, id: ObjectId): number {
  return ctx.view.objects[id]?.zone === 'library' ? FROM_LIBRARY : 0;
}

/**
 * A spell on top of the bot's library it can cast now without another land (Future Sight, Bolas's Citadel: CR 601.2) and wants to cast: cast first, the
 * land in hand waits, so a land revealed under the spell can be the land play instead (CR 305.2) and the hand keeps its land.
 */
function castFromTopFirst(ctx: Ctx, w: Window): boolean {
  return legalActions(ctx.state, ctx.me).some((la) => la.action.type === 'cast' && ctx.view.objects[la.action.card]?.zone === 'library' && scoreAction(ctx, la, w) > 0);
}

let weighingMain2 = false;
/**
 * Steps that exile the top card of the controller's library and then cast it while the effect resolves (Chandra, Torch of Defiance's +1, CR 608.2g). */
function castsExiledTop(steps: readonly { op: string }[]): boolean {
  return steps.some((st) => { const r = st as { op: string; what?: { ref?: string; player?: { ref?: string } }; to?: { zone?: string } }; return r.op === 'move' && r.what?.ref === 'topCards' && r.what.player?.ref === 'you' && r.to?.zone === 'exile'; })
    && steps.some((st) => st.op === 'cast');
}

let impulseCheck = false;
/**
 * In its own main phase the bot holds a planeswalker whose best loyalty ability now exiles the top card of its library and lets it cast that card (Chandra,
 * Torch of Defiance's +1): the ability goes before spells from the hand, so the mana is still there for the exiled card (CR 606.3, 608.2g). Cast after it,
 * the card in hand stays; cast before it, the exiled card can't be paid for and is lost.
 */
function impulseWalkerFirst(ctx: Ctx, w: Window): boolean {
  if (impulseCheck || !isMain(w) || !isMyTurn(ctx) || availableMana(ctx, ctx.me) <= 0) return false;
  impulseCheck = true;
  try {
    const acts = legalActions(ctx.state, ctx.me).filter((la) => la.action.type === 'activate');
    for (const la of acts) {
      const a = la.action as Extract<LegalAction['action'], { type: 'activate' }>;
      const def = activatedDef(ctx, a.source, a.ability);
      if (!def || !(def.isLoyalty || def.cost.loyalty !== undefined) || !castsExiledTop(def.effect?.steps ?? [])) continue;
      const mine = scoreAction(ctx, la, w);
      if (mine <= 0) continue;
      const others = acts.filter((o) => o !== la && (o.action as typeof a).source === a.source);
      if (others.every((o) => scoreAction(ctx, o, w) <= mine)) return true;
    }
    return false;
  } finally { impulseCheck = false; }
}

/** A spell the bot can cast now that it holds for its second main phase (a creature without haste, CR 505) and that is worth more there than `score`. An X
 * spell held (Hydroid Krasis) counts at the X its mana pays now (CR 107.3a): a play that leaves it a smaller X holds it back too.
 */
function heldForMain2(ctx: Ctx, score: number, cost: ManaSymbol[] = []): boolean {
  const units = manaUnits(ctx);
  const full = (id: ObjectId): ManaSymbol[] => {
    const c = ctx.chars(id);
    const xs = (c?.manaCost ?? []).filter((m) => m.kind === 'variable').length;
    const x = c && xs > 0 ? xFor(ctx, c) : 0;
    return [...castManaNow(ctx, id), ...(x * xs > 0 ? [{ kind: 'generic' as const, amount: x * xs }] : [])];
  };
  return legalActions(ctx.state, ctx.me).some((la) => la.action.type === 'cast' && scoreAction(ctx, la, 'myMain1') <= 0 && scoreAction(ctx, la, 'myMain2') > score
    && !(cost.length > 0 && payableThen(units, cost, [], full(la.action.card)))); // the mana pays both: nothing is held back
}

let mainTwoWeighing = false;

/**
 * A spell from hand cast in the precombat main phase that harms none of the opponents' permanents (ramp, card draw, damage to a player only; CR 505.1:
 * the second main phase comes after combat) while `heldForMain2` finds a spell worth more than `score` that its mana pays now but would no longer pay
 * after this one (CR 601.2g-h). An X spell counts at the X its mana pays (CR 107.3a).
 */
function castWaitsForMain2(ctx: Ctx, id: ObjectId, face: number, score: number): boolean {
  if (mainTwoWeighing || ctx.view.objects[id]?.zone !== 'hand') return false;
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  if (!def) return false;
  const c = faceChars(def, face);
  const printed = c.manaCost ?? [];
  if (printed.length === 0) return false;
  // a permanent that makes the attack bigger, gives haste or cheapens the spells held (Fervor, Goblin Electromancer, Benalish Marshal) goes down first
  if (c.types.some((t) => PERMANENT.includes(t)) && (helpsBeforeCombat(ctx, c, def.faces[face]?.abilities ?? [], id) || givesHandHaste(ctx, def.faces[face]?.abilities ?? [], id))) return false;
  // an X spell is cast for the largest X its mana pays (xFor): that much mana is spent
  const xs = printed.filter((m) => m.kind === 'variable').length;
  const x = xs > 0 ? xFor(ctx, c) : 0;
  const cost: ManaSymbol[] = [...printed.filter((m) => m.kind !== 'variable'), ...(x * xs > 0 ? [{ kind: 'generic' as const, amount: x * xs }] : [])];
  const ab = spellAbilityOf(def, face);
  if (ab && ab.kind !== 'manual') {
    const s = summarize(programOf(ab), x);
    // removal or a sweep may clear the way for the attack: cast before combat as before (damage to a player only does not)
    if (s.sweeps.length > 0 || s.sweepDamage > 0) return false;
    if (s.uses.some((u) => u.polarity === 'harm' && (bestPick(ctx, u, id)?.targets ?? [{ kind: 'object' }]).some((t) => t.kind !== 'player'))) return false;
  }
  mainTwoWeighing = true;
  try { return heldForMain2(ctx, score, cost); } finally { mainTwoWeighing = false; }
}

/**
 * The mana a card in hand costs to cast now (CR 601.2f): its printed cost with the generic part changed by the cost changes in play and its own (affinity
 * for artifacts, CR 702.41a: Myr Enforcer with seven artifacts costs {0}), plus the commander tax (CR 903.8). A reduction never takes colored mana.
 */
function castManaNow(ctx: Ctx, id: ObjectId, face = 0): ManaSymbol[] {
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  const printed = (def ? faceChars(def, face).manaCost ?? [] : ctx.chars(id)?.manaCost ?? []).filter((m) => m.kind !== 'variable');
  const change = costChange(ctx, id, face) + castTax(ctx, id);
  if (change === 0) return printed;
  const generic = printed.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : 0), 0) + change;
  const rest = printed.filter((m) => m.kind !== 'generic');
  return generic > 0 ? [...rest, { kind: 'generic', amount: generic } as ManaSymbol] : rest;
}

/**
 * Equipment whose equipped creature untaps its controller's lands when it deals combat damage to a player (Sword of Feast and Famine, CR 510.2,
 * 603.2), while no creature of the opponent's could block (CR 509.1a): equipped before combat, the hit gives back the mana for the second main phase.
 */
function landsBackOnHit(ctx: Ctx, source: ObjectId): boolean {
  if (!ctx.chars(source)?.subtypes.includes('Equipment' as never)) return false;
  const back = (ctx.chars(source)?.abilities ?? []).some(({ def: d }) => d.kind === 'triggered'
    && d.trigger.on.some((e) => e.ev === 'damage' && e.combat === true && (e.source as { attachedToSource?: boolean } | undefined)?.attachedToSource === true && e.recipient !== undefined && 'player' in e.recipient)
    && d.effect.steps.some((st) => st.op === 'untap' && st.what.ref === 'each' && (st.what.filter?.types ?? []).includes('Land')));
  if (!back || !creatures(ctx, ctx.me).some((id) => canTapToAttack(ctx, id))) return false;
  return !ctx.opps.some((p) => creatures(ctx, p).some((id) => !ctx.view.objects[id]?.tapped));
}

/** A level up ability (CR 702.87a) of a leveler whose level counters already reach its highest bracket (CR 711.2: "N+", no upper bound). */
function pastTopLevel(ctx: Ctx, source: ObjectId, def: Activated): boolean {
  if (!/^Level up\b/.test((def as { text?: string }).text ?? '')) return false;
  const o = ctx.view.objects[source];
  const abilities = ctx.view.defs[o?.defId ?? '']?.faces[o?.face ?? 0]?.abilities ?? [];
  const tops = abilities.flatMap((ab) => (ab.kind === 'levelBracket' && ab.max === null ? [ab.min] : []));
  return o !== undefined && tops.length > 0 && (o.counters['level'] ?? 0) >= Math.max(...tops);
}

/** The companion special action's cost (CR 702.139a). */
const COMPANION_COST = { mana: [{ kind: 'generic', amount: 3 }] } as unknown as Activated['cost'];

/** Above any creature or other permanent the bot would cast, below a play that saves it (500). */
const DIG_FOR_LAND = 300;

/** Whether paying for the spell taps a creature the bot keeps to block (guard.ts), and the spell is not one that can help it block or survive. */
function castTapsBlockers(ctx: Ctx, a: Extract<LegalAction['action'], { type: 'cast' }>): boolean {
  if (!isMyTurn(ctx)) return false;
  const d = ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''];
  if (!d) return false;
  const c = faceChars(d, a.face ?? 0);
  if (helpsDefense(c, spellAbilityOf(d, a.face ?? 0))) return false;
  const tax = castTax(ctx, a.card);
  return costTapsBlockers(ctx, [...(c.manaCost ?? []).filter((m) => m.kind !== 'variable'), ...(tax > 0 ? [{ kind: 'generic' as const, amount: tax }] : [])]);
}

/**
 * A cheap spell that draws (Opt, Preordain) in the bot's main phase while it has no land in hand and its land drop is unused (CR 305.2): cast first, so a
 * land it draws can still be played this turn, with mana left over to use it. Spent on a creature first, the spell waits and the land drop is lost. Not
 * when the bot faces a lethal attack and the dig would leave it without the mana for a spell in hand it would cast now.
 */
function digsForLand(ctx: Ctx, card: ObjectId, face: number, w: Window): boolean {
  if (!isMain(w) || !isMyTurn(ctx) || ctx.view.objects[card]?.zone !== 'hand') return false;
  if ((ctx.state.players.find((p) => p.id === ctx.me)?.landsPlayedThisTurn ?? 1) > 0) return false;
  if (hand(ctx, ctx.me).some((id) => id !== card && ctx.chars(id)?.types.includes('Land'))) return false;
  const def = ctx.view.defs[ctx.view.objects[card]?.defId ?? ''];
  if (!def) return false;
  const c = faceChars(def, face);
  // mana left over to use a land it finds; with its own "whenever you cast" permanent out (Young Pyromancer), the spell pays off now as well as at the
  // end of the opponent's turn, so the land drop alone is reason enough
  const payoffOut = battlefield(ctx, ctx.me).some((id) => { const p = ctx.chars(id); return !!p && paysOffSpell(p, c); });
  if (c.types.some((t) => PERMANENT.includes(t) || t === 'Land') || c.manaValue > 2 || availableMana(ctx, ctx.me) < c.manaValue + castTax(ctx, card) + (payoffOut ? 0 : 1)) return false;
  // facing an attack that kills it (CR 704.5a), the bot spends its mana on the answer in hand the dig would leave it unable to pay for (Murder at 12 life
  // against 12 power): the dig waits
  const left = availableMana(ctx, ctx.me) - c.manaValue - castTax(ctx, card);
  if ((multi(ctx) ? ctx.opps : [ctx.opp]).some((p) => boardPower(ctx, p) >= life(ctx, ctx.me))
    && hand(ctx, ctx.me).some((id) => { const o = ctx.chars(id); return id !== card && o != null && !o.types.includes('Land') && o.manaValue > left && o.manaValue <= availableMana(ctx, ctx.me) && scoreCast(ctx, id, 0, w) > 0; })) return false;
  const ab = spellAbilityOf(def, face);
  // a "whenever you cast" creature it can cast first and still pay for the spell goes first: the land drop still waits for the spell
  return ab !== undefined && ab.kind !== 'manual' && summarize(programOf(ab)).draws > 0 && !payoffCastFirst(ctx, card, c, w);
}

/**
 * CR 305.2, 611.2a: an "exile the top cards of your library, you may play them" spell in hand (Act on Impulse, Light Up the Stage, Reckless Impulse) that
 * the bot would cast now and can pay for without the land it is about to play: the land waits, so a land the spell exiles can use the land drop; the land
 * in hand is played afterwards when none is exiled, with the same mana either way.
 */
function impulseBeforeLand(ctx: Ctx, land: ObjectId, w: Window): boolean {
  if (!isMain(w) || !isMyTurn(ctx) || ctx.view.objects[land]?.zone !== 'hand') return false;
  if ((ctx.state.players.find((p) => p.id === ctx.me)?.landsPlayedThisTurn ?? 1) > 0) return false;
  const units = manaUnits(ctx);
  return hand(ctx, ctx.me).some((h) => {
    if (h === land) return false;
    const def = ctx.view.defs[ctx.view.objects[h]?.defId ?? ''];
    if (!def) return false;
    const c = faceChars(def, 0);
    if (c.types.includes('Land') || !c.manaCost || castTax(ctx, h) > 0 || !payable(units, c.manaCost)) return false;
    const ab = spellAbilityOf(def, 0);
    const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
    // a modal spell's mode counts too (Jeska's Will's "Exile the top three cards of your library. You may play them this turn.")
    return [program, ...modePrograms(program)].some((p) => impulseProgram(p?.steps ?? [])) && scoreCast(ctx, h, 0, w) > 0;
  });
}

/** Steps that exile the top cards of the controller's library and let it play them (CR 611.2a). */
function impulseProgram(steps: readonly { op: string }[]): boolean {
  const exiles = steps.some((st) => {
    const r = st as { op: string; what?: { ref?: string; player?: { ref?: string } }; to?: { zone?: string } };
    return r.op === 'move' && r.what?.ref === 'topCards' && r.what.player?.ref === 'you' && r.to?.zone === 'exile';
  });
  const plays = steps.some((st) => st.op === 'effect' && (st as { effects?: { s?: string; action?: string }[] }).effects?.some((e) => e.s === 'permit' && e.action === 'play'));
  return exiles && plays;
}

/**
 * CR 716.3, 716.4: an Adventure cast from the hand exiles the card, which can then be cast as the creature. When the mana now pays the Adventure and
 * then the creature, and the creature can be cast in this window (a main phase, or it has flash), the Adventure is worth at least the creature
 * itself (Lovestruck Beast: the 1/1 first, then the 5/5 from exile; Brazen Borrower: Petty Theft first, then the flyer).
 */
function adventureFirst(ctx: Ctx, id: ObjectId, face: number, score: number, w: Window): number {
  const o = ctx.view.objects[id];
  const d = o ? ctx.view.defs[o.defId] : undefined;
  if (!o || !d || o.zone !== 'hand' || d.layout !== 'adventure' || face === 0) return score;
  const adventure = faceChars(d, face);
  const creature = faceChars(d, 0);
  if (!adventure.subtypes.includes('Adventure' as never)) return score;
  if (!isMain(w) && !hasKeyword(creature, 'flash')) return score;
  if (!payableThen(manaUnits(ctx), adventure.manaCost ?? [], [], creature.manaCost ?? [])) return score;
  const other = scoreCast(ctx, id, 0, w);
  return other > score ? other + 0.1 : score;
}

let lockDepth = 0;
/**
 * "Your opponents can't cast spells this turn" (Silence, CR 101.2): on the bot's own main phase, while an opponent holds cards and untapped mana, just ahead
 * of the best other spell it can still pay for afterwards (so that spell can't be answered); at any other moment it does nothing worth its card.
 */
function lockFirst(ctx: Ctx, id: ObjectId, face: number, w: Window): number | undefined {
  if (lockDepth > 0 || !isMyTurn(ctx) || !isMain(w)) return undefined;
  const ab = ctx.view.objects[id]?.zone === 'hand' ? spellAbilityOf(ctx.view.defs[ctx.view.objects[id]!.defId]!, face) : undefined;
  const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
  if (!program || !onlyOppCastLock(summarize(program, 0))) return undefined;
  if (!ctx.opps.some((p) => hand(ctx, p).length > 0 && availableMana(ctx, p) > 0)) return undefined;
  const lock = ctx.chars(id)?.manaCost ?? [];
  const units = manaUnits(ctx);
  lockDepth++;
  try {
    let best = 0;
    for (const la of legalActions(ctx.state, ctx.me)) {
      const b = la.action;
      if (b.type !== 'cast' || b.card === id || ctx.view.objects[b.card]?.zone !== 'hand') continue;
      if (!payableThen(units, lock, [], ctx.chars(b.card)?.manaCost ?? [])) continue;
      best = Math.max(best, scoreAction(ctx, la, w));
    }
    return best > 0 && best < LETHAL ? best + 1 : undefined;
  } finally { lockDepth--; }
}

/**
 * A card in hand the bot holds in its own main phase for the opponent's turn (a flash creature, an instant: scored 0 now, more than `score` at their end
 * step, CR 702.8a) that its mana pays now but would no longer pay once the activation's mana cost is paid (CR 601.2g-h).
 */
function strandsHeldCard(ctx: Ctx, def: Activated, score: number): boolean {
  const units = manaUnits(ctx);
  const cost = def.cost.mana ?? [];
  if (cost.length === 0) return false;
  return legalActions(ctx.state, ctx.me).some((la) => {
    if (la.action.type !== 'cast' || ctx.view.objects[la.action.card]?.zone !== 'hand') return false;
    const mana = castManaNow(ctx, la.action.card, la.action.face ?? 0);
    if (!payable(units, mana) || payableThen(units, cost, [], mana)) return false;
    return scoreAction(ctx, la, 'myMain2') <= 0 && scoreAction(ctx, la, 'oppEnd') > score;
  });
}

/**
 * A landfall trigger of the bot's that adds a combat phase after the current phase ("there's an additional combat phase after this phase", Moraug, Fury
 * of Akoum; CR 500.8) while a creature of the bot's can attack: the land waits for the postcombat main phase, so the added combat follows the regular
 * one and its creatures attack twice (played now, the added combat comes first and the regular one finds them tapped).
 */
function landfallCombatLater(ctx: Ctx): boolean {
  if (!creatures(ctx, ctx.me).some((id) => canTapToAttack(ctx, id))) return false;
  return battlefield(ctx, ctx.me).some((id) => (ctx.chars(id)?.abilities ?? []).some(({ def: d }) => d.kind === 'triggered'
    && d.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && (e.subject as { types?: string[] } | undefined)?.types?.includes('Land') === true)
    && d.effect.steps.some((st) => st.op === 'extraPhase' && st.phase === 'combat' && st.after === undefined)));
}

/**
 * A spell paid for by tapping an untapped mana creature of the bot's (CR 106.4, 605.3a), cast in its own main phase, that does nothing about the
 * opponent's attack (no creature, token, life gain or harm to their permanents), when the opponent's creatures would deal lethal damage on their next
 * attack (CR 506.1, 510.1a) with that creature tapped but not with it untapped to block (CR 509.1a; it untaps only in the bot's next untap step, CR 502.3).
 */
function tapsNeededBlocker(ctx: Ctx, card: ObjectId, face: number, w: Window): boolean {
  if (!isMain(w) || !isMyTurn(ctx)) return false;
  const c = ctx.chars(card);
  const cost = (c?.manaCost ?? []).filter((m) => m.kind !== 'variable');
  if (!c || c.types.includes('Creature') || cost.length === 0) return false;
  const mine = creatures(ctx, ctx.me).filter((id) => !ctx.view.objects[id]?.tapped);
  const sources = new Set(manaUnitsBy(ctx).map((x) => x.id));
  const dorks = mine.filter((id) => sources.has(id));
  if (dorks.length === 0 || payable(manaUnits(ctx, new Set(dorks)), cost)) return false;
  // the fewest of its mana creatures the payment taps
  const order = [...dorks].sort((x, y) => value(ctx, y) - value(ctx, x));
  let tapped = 0;
  while (tapped < order.length && !payable(manaUnits(ctx, new Set(order.slice(tapped + 1))), cost)) tapped++;
  const used = new Set(order.slice(0, tapped + 1));
  const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[card]?.defId ?? ''], face);
  const sum = summarize(programOf(ab));
  if (sum.manual || sum.tokens > 0 || sum.lifeGain > 0 || sum.sweeps.length > 0 || sum.uses.some((u) => u.polarity === 'harm')) return false;
  const left = life(ctx, ctx.me);
  const unblocked = (blockers: readonly ObjectId[]): number =>
    Math.max(...(multi(ctx) ? ctx.opps : [ctx.opp]).map((p) => {
      const free = new Set(blockers);
      let dmg = 0;
      for (const at of [...creatures(ctx, p)].sort((x, y) => pt(ctx, y).power - pt(ctx, x).power)) {
        const b = [...free].find((id) => couldBlock(ctx, id, at));
        if (b !== undefined && !kw(ctx, at, 'trample')) free.delete(b);
        else dmg += Math.max(0, pt(ctx, at).power);
      }
      return dmg;
    }));
  return unblocked(mine) < left && unblocked(mine.filter((id) => !used.has(id))) >= left;
}

/**
 * A spell or ability in the bot's main phase that adds a combat phase (Relentless Assault, Aggravated Assault, Seize the Day; CR 500.8). Wasted when no
 * creature of the bot's could attack in it (none, or all summoning sick, or tapped with nothing to untap them, CR 302.6, 508.1a). Taken in the precombat
 * main phase while a creature can attack in the regular combat, its untap comes before any attack and the added combat comes first, so the regular
 * combat finds the attackers tapped: it waits for the postcombat main phase, where the untap readies them to attack a second time.
 */
function addedCombatMisplayed(ctx: Ctx, program: ReturnType<typeof programOf>, w: Window): boolean {
  if (!program || !isMain(w) || !isMyTurn(ctx)) return false;
  if (!program.steps.some((st) => st.op === 'extraPhase' && st.phase === 'combat')) return false;
  const untaps = program.steps.some((st) => st.op === 'untap');
  const awake = (id: ObjectId): boolean => {
    const o = ctx.view.objects[id];
    const c = ctx.chars(id);
    if (!o || !c || (o.tapped && !untaps)) return false;
    try { return !isSummoningSick(ctx.state, o, c); } catch { return false; }
  };
  const mine = creatures(ctx, ctx.me);
  if (!mine.some(awake)) return true;
  // one added combat is already waiting after this phase: a second untap now readies nobody for it; taken in the added main phase, it is a third attack
  if (untaps && (ctx.state.turn.extraPhases ?? []).some((x) => x.phase === 'combat')) return true;
  return w === 'myMain1' && untaps && (ctx.state.turn.combats ?? 0) === 0 && mine.some((id) => canTapToAttack(ctx, id));
}

/**
 * A cast from the graveyard with a flashback the card does not print (Snapcaster Mage: "gains flashback until end of turn", CR 702.34a, 611.2a), or from
 * exile with a permission that ends this turn (`exilePermitEndsThisTurn`), during the bot's own turn: in its main phase it can't be held for the
 * opponent's turn, so it is weighed as at the last moment to cast it (the window for held instants); in response and in combat the real window is kept.
 */
function grantedThisTurnOnly(ctx: Ctx, a: Extract<LegalAction['action'], { type: 'cast' }>): boolean {
  if (!isMyTurn(ctx)) return false;
  const d = ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''];
  if (!d?.faces[a.face ?? 0]?.types?.includes('Instant' as never)) return false; // a sorcery is cast in the main phase anyway
  if (ctx.view.objects[a.card]?.zone === 'exile') return exilePermitEndsThisTurn(ctx, a.card);
  if (a.method !== 'flashback' || ctx.view.objects[a.card]?.zone !== 'graveyard') return false;
  return !(d?.faces[a.face ?? 0]?.abilities ?? []).some((ab) => ab.kind === 'keyword' && ab.keyword === 'flashback');
}

/**
 * A cast for an alternative cost of life instead of mana (CR 118.9, 119.4): the best target its harmful effect would take (`bestPick`) is worth that
 * life as the bot's life stands (`lifeLoss`: more as life runs low). True for any other cast, and for a spell with no such target.
 */
function lifeWorthPaying(ctx: Ctx, la: LegalAction): boolean {
  const n = lifeInsteadOfMana(ctx, la);
  if (n <= 0 || la.action.type !== 'cast') return true;
  const a = la.action;
  const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''], a.face ?? 0);
  const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
  const gains = summarize(program).uses.filter((u) => u.polarity === 'harm').map((u) => bestPick(ctx, u, null)?.score ?? 0);
  return gains.length === 0 || Math.max(...gains) >= lifeLoss(ctx, n);
}

/** How many times the life it pays a play must be worth (`lifeLoss`) when its Phyrexian symbols are paid with life (`phyrexianLifeWorthPaying`). */
const PHYREXIAN_LIFE_MARGIN = 3;

/**
 * A spell cast for its mana cost whose Phyrexian symbols the bot's sources can't pay (`phyrexianLife`, 2 life each, CR 107.4f): worth that life only when it
 * scores more than `PHYREXIAN_LIFE_MARGIN` times what the life is worth to the bot (`lifeLoss`, which grows as its life runs low). True for any other play.
 */
function phyrexianLifeWorthPaying(ctx: Ctx, la: LegalAction, score: number): boolean {
  const a = la.action;
  if (a.type !== 'cast' || a.method !== undefined) return true;
  const face = ctx.view.defs[ctx.view.objects[a.card]?.defId ?? '']?.faces[a.face ?? 0];
  const n = phyrexianLife(ctx, (face?.manaCost ?? []).filter((m) => m.kind !== 'variable'));
  return n <= 0 || score > lifeLoss(ctx, n) * PHYREXIAN_LIFE_MARGIN;
}

/** A spell on the stack worth a counterspell that costs a second card (`pitchWorthPaying`): a five-mana flyer, a six-mana creature (targets.ts#stackThreat). */
const PITCH_WORTH = 20;

/**
 * A counterspell cast for an alternative cost that takes cards from the hand (Force of Will: exile a blue card; CR 118.9): the spell it would counter
 * (`bestPick`) is worth the extra card, `PITCH_WORTH`. True for any other cast.
 */
function pitchWorthPaying(ctx: Ctx, la: LegalAction): boolean {
  if (la.action.type !== 'cast' || cardsInsteadOfMana(ctx, la) <= 0) return true;
  const a = la.action;
  const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''], a.face ?? 0);
  const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
  const counters = summarize(program).uses.filter((u) => u.kind === 'counter').map((u) => bestPick(ctx, u, null)?.score ?? 0);
  return counters.length === 0 || Math.max(...counters) >= PITCH_WORTH;
}

/**
 * Life a cast or an activation takes from the bot besides its cost's own life (`actionLife`): what its effect makes the bot lose with the targets the
 * bot would choose (`effectLife`; a target it would not survive is replaced by one it would, as `chooseTargets` does), the least a modal effect's modes
 * must (CR 700.2), a permanent's own "When ~ enters" abilities (CR 603.6a), the cast triggers that hurt the caster (Eidolon of the Great Revel, `castTriggerLife`), and the damage of the mana sources that would pay it, Phyrexian symbols
 * included (`painPlan`; the commander tax too, CR 903.8).
 */
function playSelfLife(ctx: Ctx, a: LegalAction['action'], def: Activated | undefined): number {
  let program: ReturnType<typeof programOf>;
  let mana: readonly ManaSymbol[] = [];
  let extra = 0;
  let x = 0;
  let enters = 0;
  if (a.type === 'cast') {
    const d = ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''];
    const face = d?.faces[a.face ?? 0];
    if (!d || !face) return 0;
    const c = faceChars(d, a.face ?? 0);
    const alt = a.method ? face.abilities.find((ab) => ab.kind === 'keyword' && ab.keyword === a.method) : undefined;
    mana = alt?.kind === 'keyword' && alt.cost ? alt.cost.mana ?? [] : face.manaCost ?? [];
    // the generic mana a cost increase in play adds (Trinisphere, Thalia, Sphere of Resistance; CR 601.2f) is paid by the same sources
    extra = castTax(ctx, a.card) + Math.max(0, costChange(ctx, a.card, a.face ?? 0));
    if (!c.types.some((t) => PERMANENT.includes(t))) {
      const ab = spellAbilityOf(d, a.face ?? 0);
      program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
      x = eachPlayerXCap(ctx, program, Math.min(xFor(ctx, c, extra), drawXCap(ctx, program, xFor(ctx, c, extra))));
    } else {
      for (const ab of face.abilities) if (ab.kind === 'triggered' && entersSelf(ab)) enters += effectLife(ctx, ab.effect);
    }
  } else if (a.type === 'activate' && def) {
    program = def.effect;
    mana = def.cost.mana ?? [];
  }
  const picks = new Map<string, TargetChoice[]>();
  for (const u of summarize(program, x).uses) picks.set(u.spec.id, bestPick(ctx, u, null)?.targets ?? []);
  const lifeWith = (p: ReadonlyMap<string, readonly TargetChoice[]>): number => {
    const targetsOf = (id: string): readonly TargetChoice[] | undefined => p.get(id);
    let n = effectLife(ctx, program, x, targetsOf);
    if (program?.modes) {
      // CR 700.2a, 601.2c: a mode with no legal target can't be chosen, so its life (none) is no way out of the others' (Abzan Charm at 2 life)
      const all = modeLife(ctx, program, x, targetsOf);
      const open = all.filter((_, i) => modeTargetable(ctx, modePrograms(program)[i], x));
      const pool = open.length >= qty(program.modes.min) ? open : all;
      n += pool.sort((l, m) => l - m).slice(0, qty(program.modes.min)).reduce((m, l) => m + l, 0);
    }
    return n;
  };
  // an object target the bot would not survive (Reanimate's card with too high a mana value): the best one it would
  for (const u of summarize(program, x).uses) {
    if (survives(ctx, lifeWith(picks)) || u.spec.kind !== 'object') continue;
    const pool = estimatePool(ctx, u.spec, null);
    const safe = pool.objects.filter((id) => survives(ctx, lifeWith(new Map([...picks, [u.spec.id, [{ kind: 'object', id }]]]))));
    const pick = chooseFrom(ctx, wantOf(u), { objects: safe, players: [] }, qty(u.spec.min), u.spec.max === 'any' ? 99 : qty(u.spec.max));
    if (pick.targets.length >= qty(u.spec.min)) picks.set(u.spec.id, pick.targets);
  }
  const symbols = mana.filter((m) => m.kind !== 'variable');
  const castLife = a.type === 'cast' ? castTriggerLife(ctx, a.card) : 0;
  return lifeWith(picks) + enters + painPlan(ctx, symbols, extra).life - phyrexianLife(ctx, symbols) + punishedCards(ctx, program, x).life + castLife;
}

/** A mode whose every target the bot can find (CR 601.2c): a mode with a target nothing fits can't be chosen (CR 700.2a). */
function modeTargetable(ctx: Ctx, mode: ReturnType<typeof programOf>, x: number): boolean {
  return summarize(mode, x).uses.every((u) => qty(u.spec.min) === 0 || bestPick(ctx, u, null) !== null);
}

/** "When ~ enters" (CR 603.6a): a triggered ability of the permanent itself entering the battlefield. */
function entersSelf(ab: Extract<AbilityDef, { kind: 'triggered' }>): boolean {
  return ab.trigger.on.some((e) => { const r = e as unknown as Record<string, unknown>; return r['ev'] === 'zoneChange' && r['to'] === 'battlefield' && (r['subject'] as Record<string, unknown> | undefined)?.['self'] === true; });
}

// ---- lands ----------------------------------------------------------------------------------------------------------------------

const BASIC_COLOR: Record<string, string> = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' };

export function colorsMade(c: Chars): string[] {
  const out = new Set<string>();
  for (const st of c.subtypes) if (BASIC_COLOR[st]) out.add(BASIC_COLOR[st]!);
  for (const ab of c.abilities) {
    const d = ab.def;
    if (d.kind !== 'activated' || !d.isMana) continue;
    for (const s of d.effect.steps) if (s.op === 'addMana') for (const u of s.units ?? [['C']]) for (const t of u) out.add(t);
  }
  return [...out];
}

/** The colors a land makes without dealing damage to its controller or costing life (CR 120.3, 119.4): its basic land types and its painless mana abilities. */
export function painlessColorsMade(c: Chars): string[] {
  const out = new Set<string>();
  for (const st of c.subtypes) if (BASIC_COLOR[st]) out.add(BASIC_COLOR[st]!);
  for (const ab of c.abilities) {
    const d = ab.def;
    if (d.kind !== 'activated' || !d.isMana) continue;
    if ((d.cost.other ?? []).some((p) => p.kind === 'payLife') || d.effect.steps.some((st) => st.op === 'damage' || st.op === 'loseLife')) continue;
    for (const s of d.effect.steps) if (s.op === 'addMana') for (const u of s.units ?? [['C']]) for (const t of u) out.add(t);
  }
  return [...out];
}

/**
 * Domain (CR 207.2c, "the number of basic land types among lands you control"; Tribal Flames, Territorial Kavu, Leyline Binding): whether a card in the
 * bot's hand or on its battlefield counts the basic land types among its lands and this land has a basic land type none of its lands has. A land
 * searched for (Prismatic Vista, Evolving Wilds) of a new type then makes that card bigger or cheaper; one of a type it has already adds nothing.
 */
export function addsDomain(ctx: Ctx, c: Chars): boolean {
  if (!c.types.includes('Land')) return false;
  const counts = (id: ObjectId): boolean => /basic land types? among lands you control/i.test(ctx.view.defs[ctx.view.objects[id]?.defId ?? '']?.faces.map((f) => f.oracleText ?? '').join('\n') ?? '');
  if (![...hand(ctx, ctx.me), ...battlefield(ctx, ctx.me)].some(counts)) return false;
  const have = new Set(battlefield(ctx, ctx.me, 'Land').flatMap((l) => ctx.chars(l)?.subtypes ?? []));
  return c.subtypes.some((st) => BASIC_COLOR[st] !== undefined && !have.has(st));
}

/**
 * Colors the cards in the bot's hand need more lands of: for each color, the most symbols of it on one card in hand against the bot's lands that make it
 * (CR 106.1, 202.1). A land searched for (Rampant Growth, Evolving Wilds, the fetch lands: CR 701.23a) that makes one of them is the one to take; 0 for
 * a land making none of them or for anything else. `keeping`: the land is one of the bot's own, about to be lost (Smallpox, Pox: CR 701.21a): a color a
 * card in hand needs counts, and counts again while the bot's lands make no more of it than that card needs (losing the land leaves the card short).
 */
export function colorsWanted(ctx: Ctx, c: Chars, keeping = false): number {
  if (!c.types.includes('Land')) return 0;
  const made = colorsMade(c);
  if (made.length === 0) return 0;
  const have: Record<string, number> = {};
  // a land searched for counts the colors the bot's lands make without damage (a pain land's {R} or {W} hurts each time, CR 120.3): Battlefield Forge
  // as the only white source leaves a Plains wanted; a land about to be lost counts every color it makes
  for (const l of battlefield(ctx, ctx.me, 'Land')) { const lc = ctx.chars(l); for (const col of lc ? (keeping ? colorsMade(lc) : painlessColorsMade(lc)) : []) have[col] = (have[col] ?? 0) + 1; }
  const need: Record<string, number> = {};
  for (const h of hand(ctx, ctx.me)) {
    const hc = ctx.chars(h);
    if (!hc || hc.types.includes('Land')) continue;
    const n: Record<string, number> = {};
    for (const sym of hc.manaCost ?? []) if (sym.kind === 'colored') n[sym.color] = (n[sym.color] ?? 0) + 1;
    for (const [col, k] of Object.entries(n)) need[col] = Math.max(need[col] ?? 0, k);
  }
  if (keeping) return made.filter((col) => (need[col] ?? 0) > 0).length + made.filter((col) => (need[col] ?? 0) >= (have[col] ?? 0)).length;
  return made.filter((col) => (need[col] ?? 0) > (have[col] ?? 0)).length;
}

/**
 * Colored mana symbols of the cards in hand that the bot's lands can't make yet: a land that makes them is played first. A card's second symbol of a
 * color counts while the bot has fewer than two lands that make it (Counterspell's {U}{U} with one Island: the second Island before a Mountain).
 */
function landPreference(ctx: Ctx, id: ObjectId, face: number): number {
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  if (!def) return 0;
  const made = colorsMade(faceChars(def, face));
  const have = new Map<string, number>();
  for (const l of battlefield(ctx, ctx.me, 'Land')) { const c = ctx.chars(l); for (const col of c ? colorsMade(c) : []) have.set(col, (have.get(col) ?? 0) + 1); }
  let score = 0;
  // a card the bot can cast by its next turn (its mana value within two more land drops) counts in full; a costlier one counts a quarter, so the
  // colors of a cheap spell in hand (Counterspell's {U}{U}) come before those of a card that waits for turns anyway (Wrath of God's {2}{W}{W})
  const lands = battlefield(ctx, ctx.me, 'Land').length;
  for (const h of hand(ctx, ctx.me)) {
    const c = ctx.chars(h);
    if (!c || c.types.includes('Land')) continue;
    const weight = c.manaValue <= lands + 2 ? 1 : 0.25;
    const seen = new Map<string, number>();
    for (const sym of c.manaCost ?? []) {
      const colors = sym.kind === 'colored' ? [sym.color] : sym.kind === 'hybrid' ? sym.colors : [];
      for (const col of colors) seen.set(col, (seen.get(col) ?? 0) + 1);
      if (colors.some((col) => made.includes(col) && (have.get(col) ?? 0) < seen.get(col)!)) score += weight;
    }
  }
  // a land of a basic land type the bot's lands lack while a domain card waits (Tribal Flames): over one of a type it has (`addsDomain`)
  return score + made.length * 0.1 + (addsDomain(ctx, faceChars(def, face)) ? 0.3 : 0) + landEnters(ctx, id, faceChars(def, face)) - (tappedForNothing(ctx, id, faceChars(def, face)) ? 5 : 0) - (returnsItself(ctx, faceChars(def, face)) ? 20 : 0) - castsFewer(ctx, id) * 2;
}

/**
 * How many fewer cards in hand the bot could pay for this turn with this land played than with the best other untapped land in hand, counting the mana
 * each really makes (CR 106.1, 605.1a): a filter land (Capital City: "{1}, {T}: Add one mana of any color") turns a mana into a color but adds none, so
 * a dual land (Overgrown Tomb) is played over it when a three-mana card needs it. 0 when no card's payment depends on the choice.
 */
function castsFewer(ctx: Ctx, id: ObjectId): number {
  const costs = handCosts(ctx);
  if (costs.length === 0 || !isMyTurn(ctx) || ctx.view.zones.stack.length > 0) return 0;
  const count = (land: ObjectId): number => { const units = unitsWithLand(ctx, land); return costs.filter((c) => payable(units, c)).length; };
  const others = hand(ctx, ctx.me).filter((h) => h !== id && ctx.chars(h)?.types.includes('Land') && !entersTapped(ctx.chars(h)!));
  if (others.length === 0) return 0;
  const best = Math.max(...others.map(count));
  return Math.max(0, best - count(id));
}

/** The units of mana the bot could make this turn with the land `id` from its hand on the battlefield untapped (or without it, when it enters tapped). */
function unitsWithLand(ctx: Ctx, id: ObjectId): ReturnType<typeof manaUnits> {
  const o = ctx.state.objects[id];
  const c = ctx.chars(id);
  if (!o || !c || entersTapped(c)) return manaUnits(ctx);
  const objects = { ...ctx.state.objects, [id]: { ...o, zone: 'battlefield', controller: ctx.me, tapped: false } };
  const next = { ...ctx.state, objects, zones: { ...ctx.state.zones, battlefield: [...ctx.state.zones.battlefield, id] } } as typeof ctx.state;
  const pool = (ctx.view.players.find((p) => p.id === ctx.me)?.manaPool ?? []).map((u) => [u.type]);
  return [...pool, ...manaUnitsBy(ctx, next).flatMap((x) => x.units)];
}

/**
 * A land's "When this land enters, ..." (CR 603.6a; Bojuka Bog: "exile target player's graveyard"): a trigger with a target worth it now is a reason to
 * play this land rather than another, up to 3 (less than an untapped land a spell needs this turn, `tappedForNothing`); one whose only targets would hurt
 * the bot (no opponent's graveyard worth exiling) is a reason to keep it for later.
 */
function landEnters(ctx: Ctx, id: ObjectId, c: Chars): number {
  if (!c.abilities.some(({ def: a }) => a.kind === 'triggered')) return 0;
  const n = etbScore(ctx, c, c.abilities.map((a) => a.def), id);
  return n === null ? -1 : Math.min(3, n);
}

/**
 * A permanent card in hand with a landfall ability ("Whenever a land you control enters", CR 603.2) that the bot can cast now, in its own main phase with
 * an empty stack, with the mana it has before the land drop: the land is played after it, so the land's entering triggers it (Grazing Gladehart's 2
 * life, Lotus Cobra's mana). The land then scores just under that cast; 0 when no such card (the land drop comes first, as usual).
 */
function landfallFirst(ctx: Ctx, w: Window): number {
  if (!isMain(w) || !isMyTurn(ctx) || ctx.view.zones.stack.length > 0) return 0;
  const units = manaUnits(ctx);
  let best = 0;
  for (const h of hand(ctx, ctx.me)) {
    const c = ctx.chars(h);
    if (!c || c.types.includes('Land') || !c.types.some((t) => PERMANENT.includes(t)) || !c.manaCost) continue;
    const landfall = c.abilities.some(({ def: d }) => d.kind === 'triggered' && d.trigger.on.some((e) => {
      const r = e as { ev?: string; to?: string; subject?: { types?: string[]; controller?: string } };
      return r.ev === 'zoneChange' && r.to === 'battlefield' && r.subject?.types?.includes('Land') === true && r.subject.controller === 'you';
    }));
    const tax = castTax(ctx, h);
    if (!landfall || !payable(units, [...c.manaCost.filter((m) => m.kind !== 'variable'), ...(tax > 0 ? [{ kind: 'generic' as const, amount: tax }] : [])])) continue;
    const score = scoreCast(ctx, h, 0, w);
    if (score > 0.5) best = Math.max(best, score - 0.01);
  }
  return best;
}

/** A triggered ability "Whenever a land you control enters" (landfall, CR 603.2). */
function landfallTrigger(d: AbilityDef): boolean {
  return d.kind === 'triggered' && d.trigger.on.some((e) => {
    const r = e as { ev?: string; to?: string; subject?: { types?: string[]; controller?: string } };
    return r.ev === 'zoneChange' && r.to === 'battlefield' && r.subject?.types?.includes('Land') === true && r.subject.controller === 'you';
  });
}
const hasLandfall = (c: Chars): boolean => c.abilities.some(({ def: d }) => landfallTrigger(d));

/** A landfall ability that adds mana (Lotus Cobra, CR 605.1b): its land drop makes one mana more. */
const landfallMana = (c: Chars): boolean => c.abilities.some(({ def: d }) => d.kind === 'triggered' && landfallTrigger(d) && d.effect.steps.some((st) => st.op === 'addMana'));

/** The mana cost of a card in hand with its cost increases (CR 601.2f), X left out. */
function costWithTax(ctx: Ctx, id: ObjectId, c: Chars): ManaSymbol[] {
  const tax = castTax(ctx, id);
  return [...(c.manaCost ?? []).filter((m) => m.kind !== 'variable'), ...(tax > 0 ? [{ kind: 'generic' as const, amount: tax }] : [])];
}

/** The permanent cards in hand with a landfall ability that the mana pays now, each with its cost (CR 601.2f). */
function landfallInHand(ctx: Ctx, units: readonly Unit[]): { id: ObjectId; c: Chars; cost: ManaSymbol[] }[] {
  const out: { id: ObjectId; c: Chars; cost: ManaSymbol[] }[] = [];
  for (const h of hand(ctx, ctx.me)) {
    const c = ctx.chars(h);
    if (!c || c.types.includes('Land') || !c.types.some((t) => PERMANENT.includes(t)) || !c.manaCost || !hasLandfall(c)) continue;
    const cost = costWithTax(ctx, h, c);
    if (payable(units, cost)) out.push({ id: h, c, cost });
  }
  return out;
}

const ANY: Unit = ['W', 'U', 'B', 'R', 'G'];

/**
 * In its own main phase with an empty stack, a spell that the mana pays now but that, cast first, leaves too little for a landfall permanent in hand
 * that it pays now too (Grizzly Bears before Lotus Cobra), while the landfall permanent first, then the land drop (its mana, and the landfall mana of
 * a Lotus Cobra, CR 305.1, 603.2) still pays for the spell: the spell scores just under the landfall permanent, so both are cast and the land triggers it.
 */
function landfallAhead(ctx: Ctx, id: ObjectId, score: number, w: Window): number {
  if (!isMain(w) || !isMyTurn(ctx) || ctx.view.zones.stack.length > 0 || ctx.view.objects[id]?.zone !== 'hand') return score;
  const c = ctx.chars(id);
  if (!c || hasLandfall(c)) return score;
  const units = manaUnits(ctx);
  const cost = costWithTax(ctx, id, c);
  if (!payable(units, cost)) return score;
  // each land drop's mana; a fetch land (Wooded Foothills) as one land of any color, cracked at once for a second landfall (CR 701.23)
  const drops = legalActions(ctx.state, ctx.me).flatMap((la) => {
    if (la.action.type !== 'playLand') return [];
    const card = la.action.card;
    const l = ctx.chars(card);
    if (!l) return [{ made: [] as string[], fetch: false }];
    const fetch = libraryCount(ctx, ctx.me) > 0 && l.abilities.some(({ def: d }) => d.kind === 'activated' && fetchesLand(ctx, card, d));
    return [{ made: fetch ? [...ANY] : entersTapped(l) ? [] : colorsMade(l), fetch }];
  });
  if (drops.length === 0) return score;
  let best = score;
  for (const lf of landfallInHand(ctx, units)) {
    if (lf.id === id || payableThen(units, cost, [], lf.cost)) continue;
    const lfScore = scoreCast(ctx, lf.id, 0, w);
    if (lfScore <= 0.5 || lfScore - 0.02 >= best) continue;
    const mana = landfallMana(lf.c);
    if (drops.some(({ made, fetch }) => payableThen([...units, ...(made.length > 0 ? [made] : []), ...(mana ? (fetch ? [ANY, ANY] : [ANY]) : [])], lf.cost, [], cost))) best = lfScore - 0.02;
  }
  return best;
}

/**
 * The land drop waits in the precombat main phase (CR 505.1) when a landfall permanent in hand that the mana pays now is held for the second main
 * phase (a creature cast after combat): played now, the land would enter before it and trigger nothing (Grazing Gladehart's 2 life). Not when a landfall
 * permanent of the bot's is out already (Steppe Lynx's pump is for the attack), an instant or flash card might want the mana in combat, or another card
 * is to be cast before combat.
 */
function landfallWaits(ctx: Ctx, w: Window): boolean {
  if (w !== 'myMain1' || !isMyTurn(ctx) || ctx.view.zones.stack.length > 0) return false;
  if (battlefield(ctx, ctx.me).some((p) => { const c = ctx.chars(p); return c != null && hasLandfall(c); })) return false;
  const held = landfallInHand(ctx, manaUnits(ctx)).filter((lf) => scoreCast(ctx, lf.id, 0, 'myMain1') <= 0.5 && scoreCast(ctx, lf.id, 0, 'myMain2') > 0.5);
  if (held.length === 0) return false;
  return hand(ctx, ctx.me).every((h) => {
    const c = ctx.chars(h);
    if (!c || c.types.includes('Land') || held.some((lf) => lf.id === h)) return true;
    return !c.types.includes('Instant') && !hasKeyword(c, 'flash') && scoreCast(ctx, h, 0, 'myMain1') <= 0.5;
  });
}

/**
 * The other face of a modal double-faced card whose face `face` is a land (CR 712.12, 305.9): a spell face, which playing the land face gives up. A land
 * that is not such a card is played before it (the -3 in `scoreAction`).
 */
function spellFace(ctx: Ctx, id: ObjectId, face: number): number | undefined {
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  if (!def || def.faces.length !== 2) return undefined;
  const other = face === 0 ? 1 : 0;
  const c = faceChars(def, other);
  return c.types.includes('Land') || !c.manaCost || c.manaCost.length === 0 ? undefined : other;
}

/** Lands on the battlefield from which a modal double-faced card is no longer needed as a land drop while its spell face is worth casting. */
const LANDS_ENOUGH = 4;

/**
 * The land face of a modal double-faced card is not played (CR 305.9, 712.12) when the bot has enough lands (`LANDS_ENOUGH`), its mana pays the spell
 * face now and the spell is worth casting (now, or at the opponent's end step for an instant), and no other card in hand needs the extra land to be cast
 * this turn: the card is kept to be cast as the spell (Shatterskull Smashing with eight Mountains and a creature to kill).
 */
function spellFaceKept(ctx: Ctx, id: ObjectId, face: number): boolean {
  const other = spellFace(ctx, id, face);
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  if (other === undefined || !def) return false;
  if (battlefield(ctx, ctx.me, 'Land').length < LANDS_ENOUGH) return false;
  const spell = faceChars(def, other);
  const units = manaUnits(ctx);
  if (!payable(units, spell.manaCost ?? [])) return false;
  const made = colorsMade(faceChars(def, face));
  const helped = hand(ctx, ctx.me).some((h) => {
    if (h === id) return false;
    const c = ctx.chars(h);
    if (!c || c.types.includes('Land') || !c.manaCost || c.manaCost.length === 0) return false;
    return !payable(units, c.manaCost) && payable([...units, made.length > 0 ? made : ['C']], c.manaCost);
  });
  if (helped) return false;
  const instant = spell.types.includes('Instant') || hasKeyword(spell, 'flash');
  return scoreCast(ctx, id, other, instant ? 'oppEnd' : 'myMain1') > 0;
}

/**
 * "When this enters, return a land you control to its owner's hand." (the bounce lands, CR 603.6a) with no other land of the bot's on the battlefield: the only
 * land it can return is itself, so the land drop is wasted (CR 305.2); any other land is played first.
 */
function returnsItself(ctx: Ctx, c: Chars): boolean {
  return battlefield(ctx, ctx.me, 'Land').length === 0 && returnsLand(c);
}

/**
 * A land that enters tapped (CR 614.1c) while another land in hand, played untapped, would let the bot cast a card in hand this turn that its mana can't
 * pay now: the untapped one is played first (CR 305.2: one land a turn).
 */
function tappedForNothing(ctx: Ctx, id: ObjectId, c: Chars): boolean {
  if (!entersTappedNow(ctx, c)) return false;
  const costs = handCosts(ctx);
  if (costs.length === 0) return false;
  const units = manaUnits(ctx);
  const needed = costs.filter((cost) => !payable(units, cost));
  if (needed.length === 0) return false;
  return hand(ctx, ctx.me).some((h) => {
    if (h === id) return false;
    const o = ctx.chars(h);
    if (!o || !o.types.includes('Land') || entersTappedNow(ctx, o)) return false;
    const made = colorsMade(o);
    if (made.length === 0) return false;
    return needed.some((cost) => payable([...units, made], cost));
  });
}

/**
 * A land that would enter tapped if played now (CR 614.1c): "enters tapped", or "enters tapped unless [condition]" with the condition not met on the bot's
 * battlefield. The check lands ("unless you control an Island or a Swamp": Drowned Catacomb), the fast lands ("unless you control two or fewer other
 * lands": Darkslick Shores) and the slow lands ("two or more other lands") are read; any other condition, or one beside a payment, counts as untapped.
 */
function entersTappedNow(ctx: Ctx, c: Chars): boolean {
  if (entersTapped(c)) return true;
  return c.abilities.some(({ def: d }) => d.kind === 'static' && d.effects.some((e) => {
    const r = e as { s?: string; replaces?: { ev?: string; subject?: { self?: boolean }; to?: string }; body?: { b?: string; tappedUnless?: unknown; tappedUnlessPay?: unknown } };
    if (r.s !== 'replace' || r.replaces?.ev !== 'zoneChange' || r.replaces.subject?.self !== true || r.replaces.to !== 'battlefield' || r.body?.b !== 'enters') return false;
    if (r.body.tappedUnless === undefined || r.body.tappedUnlessPay !== undefined) return false;
    const met = unlessMet(ctx, r.body.tappedUnless);
    return met === false;
  }));
}

/** An "enters tapped unless" condition on the bot's battlefield: "you control a [filter]" or "you control N or fewer / N or more other [filter]"; undefined for any other. */
function unlessMet(ctx: Ctx, cond: unknown): boolean | undefined {
  const k = cond as { cond?: string; of?: { ref?: string; filter?: ObjectFilter }; left?: { q?: string; of?: { ref?: string; filter?: ObjectFilter } }; op?: string; right?: unknown };
  const count = (of: { ref?: string; filter?: ObjectFilter } | undefined): number | undefined => {
    if (of?.ref !== 'each' || !of.filter || of.filter.controller !== 'you') return undefined;
    const { other: _other, ...f } = of.filter as ObjectFilter & { other?: boolean };
    return battlefield(ctx, ctx.me).filter((id) => matches(ctx, id, f)).length;
  };
  if (k.cond === 'exists') { const n = count(k.of); return n === undefined ? undefined : n > 0; }
  if (k.cond === 'compare' && k.left?.q === 'count' && typeof k.right === 'number') {
    const n = count(k.left.of);
    if (n === undefined) return undefined;
    if (k.op === '<=') return n <= k.right;
    if (k.op === '>=') return n >= k.right;
  }
  return undefined;
}

/** "When this enters, return a land you control to its owner's hand." (the bounce lands, CR 603.6a). */
function returnsLand(c: Chars): boolean {
  return c.abilities.some(({ def: d }) => d.kind === 'triggered' && d.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true)
    && d.effect.steps.some((st, i) => {
      if (st.op !== 'chooseObjects') return false;
      const from = st.from as { ref?: string; filter?: { types?: string[]; controller?: string } };
      const next = d.effect.steps[i + 1] as { op?: string; what?: { ref?: string; name?: string }; to?: { zone?: string } } | undefined;
      return from.ref === 'each' && from.filter?.types?.includes('Land') === true && from.filter.controller === 'you'
        && next?.op === 'move' && next.what?.ref === 'bound' && next.what.name === st.as && next.to?.zone === 'hand';
    }));
}

/**
 * A bounce land (it enters tapped and returns a land, CR 603.6a) while a card in hand the bot wants to cast can be paid for now, in its own main phase with
 * an empty stack: the land is played after the cast, so the land it returns is one already tapped for that spell (Simic Growth Chamber with Forest and
 * Island out and Grizzly Bears in hand: Bears first). The land then scores just under that cast; 0 otherwise.
 */
function bounceAfterCast(ctx: Ctx, id: ObjectId, face: number, w: Window): number {
  if (!isMain(w) || !isMyTurn(ctx) || ctx.view.zones.stack.length > 0) return 0;
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  if (!def || battlefield(ctx, ctx.me, 'Land').length === 0 || !returnsLand(faceChars(def, face))) return 0;
  const units = manaUnits(ctx);
  let best = 0;
  for (const h of hand(ctx, ctx.me)) {
    const c = ctx.chars(h);
    if (h === id || !c || c.types.includes('Land') || !c.manaCost || c.manaCost.length === 0) continue;
    const tax = castTax(ctx, h);
    if (!payable(units, [...c.manaCost.filter((m) => m.kind !== 'variable'), ...(tax > 0 ? [{ kind: 'generic' as const, amount: tax }] : [])])) continue;
    const score = scoreCast(ctx, h, 0, w);
    if (score > 0.5) best = Math.max(best, score - 0.01);
  }
  return best;
}

// ---- spells ---------------------------------------------------------------------------------------------------------------------

/** Casting text the engine does not enforce: an additional or alternative cost, a higher cost, or a casting restriction (CR 601.2b, 601.2f, 118.9). */
const CASTING_TEXT = /additional cost|rather than pay|cast this spell only|can't be cast|costs? .*\bmore to cast/i;
const CASTING_REASON = /additionalCost|alternativeCost|costMod|castRestrict/i;

/** A manual ability that changes how the card is cast: casting it would skip a cost or a restriction, silently (never done, ARCHITECTURE). */
export function manualCasting(abilities: readonly AbilityDef[]): boolean {
  return abilities.some((a) => a.kind === 'manual' && a.shape !== 'spell' && (CASTING_TEXT.test(a.text) || CASTING_REASON.test(a.reason)));
}

/**
 * A cast from the hand, or of anything else `legalActions` lists. M11-3 (m11 design 7): a commander cast from the command zone (CR 903.8) is scored like
 * the same card in the hand, with its commander tax as part of the cost: the tax is mana the bot can't spend elsewhere (X, mana kept for a counter),
 * and the same card costs that much more, so it counts against the cast (CR 903.8 adds {2} per earlier cast; the mana value itself does not change,
 * CR 202.3). Whether the bot can pay the whole cost is the engine's to say: it lists only casts it can pay for.
 */
/**
 * Evoke (CR 702.74a): the permanent is sacrificed as it enters, so only its "when ~ enters" abilities count. Never when its mana cost can be paid (the
 * permanent stays); with a cost that exiles cards from the hand, only when what those abilities achieve is worth more than the least valuable cards the
 * cost would exile, each counted at half its value on the battlefield (a card in hand still needs its mana to be cast).
 */
function scoreEvoke(ctx: Ctx, id: ObjectId, face: number, w: Window): number {
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  const f = def?.faces[face];
  if (!def || !f) return 0;
  const c = faceChars(def, face);
  if (payable(manaUnits(ctx), [...(c.manaCost ?? []), ...(castTax(ctx, id) > 0 ? [{ kind: 'generic' as const, amount: castTax(ctx, id) }] : [])])) return 0;
  if (scoreCast(ctx, id, face, w) <= 0) return 0;
  const before = ctx.casting;
  ctx.casting = id;
  const evoke = f.abilities.find((ab) => ab.kind === 'keyword' && ab.keyword === 'evoke');
  const parts = evoke?.kind === 'keyword' ? (evoke.cost?.other ?? []) as readonly { kind?: string; zone?: string; count?: unknown; filter?: Parameters<typeof matches>[2] }[] : [];
  const exilesCards = parts.some((p) => p.kind === 'exileFrom' && p.zone === 'hand');
  // a creature an Aura already keeps from attacking and blocking (Pacifism, value.ts) is not worth the evoked card and another card from the hand
  const pacifiedOnly = (pick: { targets: readonly { kind: string; id?: string }[] }): boolean =>
    pick.targets.length > 0 && pick.targets.every((t) => t.kind === 'object' && t.id !== undefined && ctx.chars(t.id)?.types.includes('Creature') === true && neutralized(ctx, t.id));
  let gain = 0;
  try {
    for (const ab of f.abilities) {
      if (ab.kind !== 'triggered' || !entersSelf(ab)) continue;
      const sm = summarize(ab.effect);
      for (const u of sm.uses) { const pick = bestPick(ctx, u, id); if (pick && pick.score > 0 && !(exilesCards && pacifiedOnly(pick))) gain += pick.score; }
      gain += sm.draws * 2 + sm.tokens * 2 + sm.lifeGain * 0.2;
    }
  } finally { ctx.casting = before; }
  if (gain <= 0) return 0;
  let spent = 0;
  for (const p of parts) {
    if (p.kind !== 'exileFrom' || p.zone !== 'hand') continue;
    const n = typeof p.count === 'number' ? p.count : 1;
    const fodder = hand(ctx, ctx.me).filter((h) => h !== id && matches(ctx, h, p.filter)).map((h) => { const hc = ctx.chars(h); return hc ? cardValue(hc) : 4; }).sort((x, y) => x - y);
    spent += fodder.slice(0, n).reduce((m, v) => m + v / 2, 0);
  }
  return gain > spent ? gain - spent : 0;
}

function scoreCast(ctx: Ctx, id: ObjectId, face: number, w: Window, xAt?: number): number {
  const before = ctx.casting;
  const spent = ctx.spend;
  ctx.casting = id;
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  const tax = castTax(ctx, id);
  ctx.spend = { cost: [...(def ? faceChars(def, face).manaCost ?? [] : []).filter((m) => m.kind !== 'variable'), ...(tax > 0 ? [{ kind: 'generic' as const, amount: tax }] : [])], card: id };
  try { return scoreCastOf(ctx, id, face, w, xAt); } finally { ctx.casting = before; ctx.spend = spent; }
}

/**
 * What casting the card's spell would be worth with X = `x` (CR 107.3), weighed as a cast of it from the hand is: for a cost paid later than now, such as
 * a miracle cost paid in the bot's next draw step (CR 702.94a; miracle.ts).
 */
export function scoreCastAtX(ctx: Ctx, id: ObjectId, w: Window, x: number): number {
  return scoreCast(ctx, id, 0, w, x);
}

function scoreCastOf(ctx: Ctx, id: ObjectId, face: number, w: Window, xAt?: number): number {
  const score = scoreCastOwn(ctx, id, face, w, xAt);
  const cascade = cascadeWorth(ctx, id, face, w);
  return cascade > score ? cascade : score;
}

/**
 * Cascade (CR 702.85a): casting the spell also casts, free, the first nonland card under its mana value from the top of the library (twice for two
 * instances, Maelstrom Wanderer, CR 702.85c), whatever the spell itself does. So a cascade spell whose own effect is worth nothing now (Violent Outburst
 * with no creature to pump) is still worth about one card of lower mana value, in the bot's own main phases or at the end of an opponent's turn for an
 * instant. A free card that would hurt the bot is declined as it is found (miracle.ts#declinesFreeCast). 0 for a card without cascade.
 */
function cascadeWorth(ctx: Ctx, id: ObjectId, face: number, w: Window): number {
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  if (!def) return 0;
  const c = faceChars(def, face);
  const n = c.keywords.filter((k) => k.keyword === 'cascade').length;
  if (n === 0 || c.manaValue < 2) return 0;
  const instant = c.types.includes('Instant') || hasKeyword(c, 'flash');
  if (w !== 'myMain1' && w !== 'myMain2' && !(instant && w === 'oppEnd')) return 0;
  // a target it must harm with only its own objects and itself to choose (Demonic Dread with no opposing creature): its targets are not chosen at all
  const ab = spellAbilityOf(def, face);
  const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
  const opposing = (u: Summary['uses'][number]): boolean => { const pool = estimatePool(ctx, u.spec, id); return pool.players.some((p) => p !== ctx.me) || pool.objects.some((o) => (controller(ctx, o) ?? ctx.view.objects[o]?.owner) !== ctx.me); };
  if (program && summarize(program).uses.some((u) => u.polarity === 'harm' && !u.optional && !opposing(u))) return 0;
  return n * (c.manaValue - 1);
}

function scoreCastOwn(ctx: Ctx, id: ObjectId, face: number, w: Window, xAt?: number): number {
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  if (!def) return 0;
  const c = faceChars(def, face);
  if (c.types.includes('Land')) return 0;
  const abilities = def.faces[face]?.abilities ?? [];
  if (manualCasting(abilities)) return 0;
  const tax = castTax(ctx, id);
  // what X can take is the mana left after the whole cost, the cost changes in play included (CR 601.2f; Walking Ballista under Sphere of Resistance)
  const beyondX = tax + costChange(ctx, id, face);
  const sorcery = !c.types.includes('Instant') && !hasKeyword(c, 'flash') && ctx.flashNow !== id;
  // CR 601.2b, 601.2h: an additional cost to sacrifice or discard is part of the price (own.ts)
  const extra = extraCostLoss(ctx, abilities);
  if (extra === Infinity) return 0;
  // an additional cost in mana the bot's mana can't cover beyond the spell's own cost: the cast would only be started and taken back (CR 601.2h, 734.1)
  const extraMana = extraCostMana(ctx, abilities, c.manaValue + beyondX);
  if (extraMana > 0 && availableMana(ctx, ctx.me) - c.manaValue - beyondX < extraMana) return 0;
  // "As an additional cost, pay X life" at 0 or less life: only X = 0 can be paid (CR 119.4, 107.1b), so the spell does nothing (Toxic Deluge)
  if (life(ctx, ctx.me) <= 0 && payXLife(abilities)) return 0;
  // a noncreature permanent played for activated abilities that all cost life, at 0 or less life: none can be paid (CR 119.4; Necropotence)
  if (life(ctx, ctx.me) <= 0 && !c.types.includes('Creature') && lifeOnlyAbilities(abilities)) return 0;
  // its cast and its arrival set off the bot's own draw triggers (four enchantresses out): not cast into an empty library (CR 121.4, 704.5b)
  if (!safeToDraw(ctx, triggeredDraws(ctx, id, c))) return 0;
  if (c.types.some((t) => PERMANENT.includes(t))) {
    if (diesAtNoX(ctx, c, beyondX)) return 0;
    if (copiesNothing(ctx, c)) return 0;
    if (!c.types.includes('Creature') && makesNoMana(ctx, abilities)) return 0;
    if (lockOnX(abilities)) {
      const lock = lockX(ctx, xFor(ctx, c, beyondX), id);
      if (lock === undefined) return 0;
      // a number the bot's whole mana at its next upkeep would set otherwise (Chalice for 0 after the turn's mana went elsewhere): it waits for that one
      if (isMyTurn(ctx) && lockX(ctx, xForMana(c, unitsAtNextUpkeep(ctx).length, beyondX), id) !== lock) return 0;
    }
    if (extra * OWN >= cardValue(c)) return 0;
    if (helpsOpponentsMore(ctx, abilities)) return 0; // Primal Vigor with more for the opponents to double (boosters.ts)
    const score = scorePermanent(ctx, c, abilities, w, sorcery, tax, id);
    const ahead = score > 0 ? Math.max(chaliceFirst(ctx, id, c, abilities, w, beyondX), rockFirst(ctx, id, c, abilities, w, tax), reducerFirst(ctx, id, c, abilities, w, tax), enterPayoffFirst(ctx, id, c, abilities, w, tax), payoffFirst(ctx, id, c, abilities, w, tax), triggerFirst(ctx, id, c, abilities, w, tax), boosterFirst(ctx, id, c, abilities, w)) : 0;
    return score > 0 && tax > 0 ? Math.max(1, Math.max(score, ahead) - tax) : Math.max(score, ahead);
  }
  const ab = spellAbilityOf(def, face);
  if (!ab || ab.kind === 'manual') return 0; // the whole effect is text to resolve by hand: never cast for it
  const program = withoutIdleTeamRegen(ctx, programOf(ab)); // Golgari Charm's "regenerate each creature you control" counts only when it saves one
  if (emptyVote(ctx, program)) return 0; // a vote with nothing to vote for (specials.ts)
  if (onlyFillsOwnGraveyard(program) && ownGraveyardSealed(ctx)) return 0; // Entomb under an opponent's Rest in Peace: the card would only be exiled (CR 614.1a)
  if (!loansPayable(ctx, program)) return 0;
  // "At the beginning of that turn's end step, you lose the game." (Final Fortune, Glorious End): only as the last turn, when the bot's creatures (all able to
  // attack by then) are lethal through the opponent's blockers; otherwise the card loses the game
  if (delayedSelfLoss(program?.steps ?? []) && !attackIsLethal(ctx, creatures(ctx, ctx.me))) return 0;
  const ritual = ritualScore(ctx, id, c, program, w, tax);
  if (ritual !== undefined) return ritual;
  const opener = graveyardOpenerScore(ctx, id, program, w, tax);
  if (opener > 0) return opener;
  const exhume = eachReanimateScore(ctx, program, sorcery, w);
  if (exhume !== undefined) return exhume;
  const swap = massReturnGain(ctx, program);
  if (swap !== undefined) return swap > 1 && (!sorcery || isMain(w)) ? 15 + swap : 0;
  const rescue = rescueScore(ctx, program, false); // Fog, Settle the Wreckage: worth what they stop of the attack (rescue.ts)
  if (rescue !== undefined) return rescue;
  const save = saveScore(ctx, program); // Regenerate, Ephemerate: only to save a creature from a removal on the stack (save.ts)
  if (save !== undefined) return save;
  const teamRegen = teamRegenScore(ctx, program); // Golgari Charm: "regenerate each creature you control" only when they are about to be destroyed (save.ts)
  if (teamRegen !== undefined) return teamRegen;
  if (goadsNothing(ctx, program, w)) return 0;
  // "Join forces" (CR 207.2c): what the spell does is the mana paid as it resolves; with none left over once it is cast, the caster pays nothing
  if (program?.steps.some((st) => st.op === 'pay' && (st as { anyAmount?: boolean }).anyAmount === true && (st as { who?: { ref?: string } }).who?.ref === 'each')
    && availableMana(ctx, ctx.me) - c.manaValue - beyondX <= 0) return 0;
  let x = Math.min(xAt ?? xFor(ctx, c, beyondX), drawXCap(ctx, program, xAt ?? xFor(ctx, c, beyondX)));
  if (xAt === undefined) x = eachPlayerXCap(ctx, program, x);
  if (x < TOP_X_MIN && topXOnly(program, x)) return 0; // Genesis Wave for X = 2: a big spell spent on two cards (CR 107.3)
  if (payXLife(abilities)) {
    x = lifeX(ctx, abilities, program);
    if (x === 0) return 0; // X = 0 does nothing (CR 107.3a): nothing worth it, or no X the bot survives paying (Toxic Deluge with no creature to kill)
  }
  // an instant that sacrifices a borrowed creature is worth as much now as at the end of the opponent's turn (own.ts#borrowedFeeds)
  const score = scoreProgramWithModes(ctx, program, null, { window: w, sorcery: sorcery || (isMain(w) && borrowedFeeds(ctx, abilities)), colors: c.colors, spell: c }, x);
  if (score > 0 && enterRemovalWaits(ctx, id, program, w)) return 0; // Ravenous Chupacabra in hand takes the same lone creature as it enters (twoforone.ts)
  if (score > 0 && drawsShed(ctx, id, summarize(program, x), w)) return 0; // "draw two" with a nearly full hand: the extra cards are discarded at cleanup (handfull.ts)
  if (score > 0 && extra > 0 && programWorth(ctx, program, x) <= extra * OWN) return 0;
  if (score > 0 && sorcery && program && onlyTokens(summarize(program, x)) && tokensIntoSweeper(ctx, id)) return 0;
  const ramp = score > 0 && extra === 0 ? rampFirst(ctx, id, c, program, w, tax) : 0;
  if (ramp > score) return ramp;
  return score > 0 && tax > 0 ? Math.max(1, score - tax) : score;
}

/**
 * "Each player puts a creature card from their graveyard onto the battlefield." (Exhume, CR 608.2d): worth the bot's best creature card there less the best
 * of each opponent's, which comes back too. A second copy of a legendary permanent the bot controls counts for nothing (the legend rule, CR 704.5j).
 * Undefined for any other spell.
 */
function eachReanimateScore(ctx: Ctx, program: ReturnType<typeof programOf>, sorcery: boolean, w: Window): number | undefined {
  const steps = program?.steps ?? [];
  const i = steps.findIndex((st) => st.op === 'chooseObjects' && (st as { perPlayer?: { ref?: string } }).perPlayer?.ref === 'each'
    && (st as { from?: { ref?: string; filter?: { zone?: string } } }).from?.filter?.zone === 'graveyard');
  if (i < 0) return undefined;
  const choose = steps[i] as { as?: string; from: { filter?: { types?: string[]; anyOf?: { types?: string[] }[] } } };
  const next = steps[i + 1] as { op?: string; what?: { ref?: string; name?: string }; to?: { zone?: string } } | undefined;
  if (next?.op !== 'move' || next.what?.ref !== 'bound' || next.what.name !== choose.as || next.to?.zone !== 'battlefield') return undefined;
  const f = choose.from.filter ?? {};
  const types = [...(f.types ?? []), ...(f.anyOf ?? []).flatMap((a) => a.types ?? [])];
  if (!types.every((t) => t === 'Creature')) return undefined;
  const bestOf = (p: PlayerId, own: boolean): number => Math.max(0, ...(ctx.view.zones.graveyard[p] ?? [])
    .filter((id) => isType(ctx, id, 'Creature') && !(own && legendCopy(ctx, id))).map((id) => { const c = ctx.chars(id); return c ? cardValue(c) : 1; }));
  const gain = bestOf(ctx.me, true) - ctx.opps.reduce((n, p) => n + bestOf(p, false), 0);
  if (gain <= 1 || (!sorcery && w !== 'oppEnd') || (sorcery && !isMain(w))) return 0;
  return 15 + gain;
}

/**
 * "Each player exiles all creature cards from their graveyard, then sacrifices all creatures they control, then puts all cards they exiled this way onto
 * the battlefield." (Living End, Living Death; CR 608.2c, 701.21a): what the bot gains, its graveyard's creature cards less the creatures it sacrifices,
 * against the same for each opponent. Undefined for any other spell.
 */
export function massReturnGain(ctx: Ctx, program: ReturnType<typeof programOf>): number | undefined {
  const steps = program?.steps ?? [];
  const fromYard = steps.find((st) => st.op === 'move' && (st as { what?: { ref?: string } }).what?.ref === 'each'
    && (st as { what?: { filter?: { zone?: string } } }).what?.filter?.zone === 'graveyard') as { as?: string; what: { filter?: { types?: string[] } } } | undefined;
  if (!fromYard || !(fromYard.what.filter?.types ?? []).includes('Creature') || fromYard.as === undefined) return undefined;
  if (!steps.some((st) => st.op === 'sacrificeChoice' && (st as { mode?: string }).mode === 'all')) return undefined;
  if (!steps.some((st) => st.op === 'move' && (st as { what?: { ref?: string; name?: string } }).what?.name === fromYard.as && (st as { to?: { zone?: string } }).to?.zone === 'battlefield')) return undefined;
  const net = (p: PlayerId): number => (ctx.view.zones.graveyard[p] ?? []).filter((id) => isType(ctx, id, 'Creature')).reduce((n, id) => { const c = ctx.chars(id); return n + (c ? cardValue(c) : 1); }, 0)
    - creatures(ctx, p).reduce((n, id) => n + value(ctx, id), 0);
  return net(ctx.me) - ctx.opps.reduce((n, p) => n + net(p), 0);
}

/**
 * A noncreature permanent whose every ability is a mana ability adding "one mana of any color in your commander's color identity" (Arcane Signet, Command
 * Tower's artifact cousins; CR 903.4f): without a commander, or with a colorless one, it adds nothing, so it is not cast for mana it can't make.
 */
function makesNoMana(ctx: Ctx, abilities: readonly AbilityDef[]): boolean {
  if (abilities.length === 0 || !abilities.every((a) => a.kind === 'activated' && a.isMana)) return false;
  if (!abilities.every((a) => a.kind === 'activated' && a.effect.steps.every((st) => st.op === 'addMana' && (st as { dynamic?: { kind?: string } }).dynamic?.kind === 'commanderIdentity'))) return false;
  const records = commandersOf(ctx.state, ctx.me);
  if (records.some((r) => r.identity === null)) return false; // an identity the game was not given: not known to be empty
  return (commanderIdentity(ctx.state, ctx.me) ?? []).length === 0;
}

/** A card that is itself ramp: a mana ability (Llanowar Elves, a mana rock) or a land put from the library onto the battlefield (Wood Elves). */
function ramps(ctx: Ctx, id: ObjectId): boolean {
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  const text = JSON.stringify(def?.faces[0]?.abilities ?? []);
  return /"isMana":true/.test(text) || (/"op":"search"/.test(text) && /"zone":"library"/.test(text) && /"zone":"battlefield"/.test(text) && /"Land"|"(Plains|Island|Swamp|Mountain|Forest)"/.test(text));
}

/** Above this a play in hand is not a mere creature or permanent for the board: an answer, a save or a win comes before ramp. */
const RAMP_YIELDS = 100;
let rampWeighing = false;

/**
 * A spell that puts a land card from the library onto the battlefield (Rampant Growth, Cultivate, Kodama's Reach, Farseek; CR 701.23a, 305.9) in the
 * bot's own main phase, while its hand holds two or more spells that cost more than the mana it will have next turn without it: scored just above the
 * best other permanent it could cast now, so the extra land comes before a small creature. Not while the opponents' creatures could kill it within four
 * attacks, nor over a play worth more than a permanent for the board (removal, a save), nor over a card that is itself ramp.
 */
function rampFirst(ctx: Ctx, id: ObjectId, c: Chars, program: ReturnType<typeof programOf>, w: Window, tax: number): number {
  if (rampWeighing || !isMain(w) || !isMyTurn(ctx) || tax > 0 || !program || cantSearchLibraries(ctx.state, ctx.me)) return 0;
  const steps = program.steps;
  const search = steps.find((st) => st.op === 'search');
  if (!search || search.op !== 'search' || search.zone !== 'library' || (search.who as { ref?: string }).ref !== 'you') return 0;
  if (!/"Land"|"(Plains|Island|Swamp|Mountain|Forest)"/.test(JSON.stringify(search.filter))) return 0;
  if (!steps.some((st) => st.op === 'move' && st.to.zone === 'battlefield')) return 0;
  const pressure = ctx.opps.reduce((n, p) => n + boardPower(ctx, p), 0);
  if (pressure * 4 >= life(ctx, ctx.me)) return 0;
  const others = hand(ctx, ctx.me).filter((h) => h !== id);
  const landInHand = others.some((h) => ctx.chars(h)?.types.includes('Land'));
  const dropLeft = (ctx.state.players.find((p) => p.id === ctx.me)?.landsPlayedThisTurn ?? 1) === 0 && landInHand;
  const next = unitsAtNextUpkeep(ctx).length + (dropLeft ? 1 : 0) + 1;
  const big = others.filter((h) => { const o = ctx.chars(h); return o != null && !o.types.includes('Land') && o.manaValue > next; });
  if (big.length < 2) return 0;
  rampWeighing = true;
  try {
    const units = manaUnits(ctx);
    let best = 0;
    for (const h of others) {
      const o = ctx.chars(h);
      if (!o || o.types.includes('Land') || !o.manaCost || !payable(units, o.manaCost)) continue;
      const v = scoreCast(ctx, h, 0, w);
      if (v <= 0) continue;
      if (v >= RAMP_YIELDS || !o.types.some((t) => PERMANENT.includes(t)) || ramps(ctx, h)) return 0;
      best = Math.max(best, v);
    }
    return best > 0 && c.manaValue <= availableMana(ctx, ctx.me) ? best + 1 : 0;
  } finally { rampWeighing = false; }
}

/**
 * Overload (CR 702.96a): the spell cast for its overload cost says "each" where it said "target". It is cast so only when its target could be two or more
 * objects on the side it is aimed at (the opponents' for harm, the bot's for help) and the rewritten effect is worth something; it is then worth the normal
 * cast and that. Otherwise the cheaper normal cast is made (Cyclonic Rift on the opponent's one creature).
 */
function scoreOverload(ctx: Ctx, id: ObjectId, face: number, w: Window, normal: number): number {
  if (normal <= 0) return normal;
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  const ab = def ? spellAbilityOf(def, face) : undefined;
  const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
  const each = program ? overloadProgram(program) : null;
  if (!def || !program || each === null) return 0;
  const uses = summarize(program).uses;
  if (uses.length === 0) return 0;
  const several = uses.every((u) => estimatePool(ctx, u.spec, null).objects.filter((o) => (controller(ctx, o) === ctx.me) === (u.polarity === 'help')).length >= 2);
  if (!several) return 0;
  const c = faceChars(def, face);
  const sorcery = !c.types.includes('Instant') && !hasKeyword(c, 'flash');
  const before = ctx.casting;
  ctx.casting = id;
  try {
    const score = scoreProgramWithModes(ctx, each, null, { window: w, sorcery });
    return score > 0 ? normal + score : 0;
  } finally { ctx.casting = before; }
}

/** The least X a spell that only works through the top X cards of the library is cast with: below it, the card buys too little. */
const TOP_X_MIN = 4;

/**
 * The spell's whole effect is what it finds among the top X cards of its controller's library (Genesis Wave: "Reveal the top X cards of your library.
 * You may put any number of permanent cards with mana value X or less from among them onto the battlefield"): nothing the planner reads as a card, a
 * creature, damage or a target, and a count of X. Its worth grows with X, so a small X spends the card for a land or two.
 */
function topXOnly(program: ReturnType<typeof programOf>, x: number): boolean {
  if (!program) return false;
  const s = summarize(program, x);
  if (s.uses.length > 0 || s.draws > 0 || s.tokens > 0 || s.oppDamage > 0 || s.lifeGain > 0 || s.sweeps.length > 0 || s.other === 0) return false;
  const text = JSON.stringify(program.steps);
  return /"ref":"topCards","player":\{"ref":"you"\},"count":\{"q":"X"\}/.test(text);
}

/**
 * "At the beginning of your next upkeep, pay ... If you don't, you lose the game." (the Pacts, CR 603.7, 104.3e): cast only when the mana the bot's
 * permanents make once they untap pays it, with every such payment it already owes then.
 */
function loansPayable(ctx: Ctx, program: ReturnType<typeof programOf>): boolean {
  const loans = upkeepLoans(program?.steps ?? []);
  if (loans === null) return false;
  if (loans.length === 0) return true;
  const owed = loansDue(ctx);
  return owed !== null && payable(unitsAtNextUpkeep(ctx), [...owed, ...loans].flat());
}

/** An additional cost of paying life that grows with X ("As an additional cost to cast this spell, pay X life", CR 601.2f). */
function payXLife(abilities: readonly AbilityDef[]): boolean {
  return abilities.some((a) => a.kind === 'static' && a.effects.some((e) => e.s === 'additionalCost'
    && (e.cost.other ?? []).some((p) => p.kind === 'payLife' && qty(p.amount, 1) > qty(p.amount, 0))));
}

/**
 * The X a spell whose additional cost is "pay X life" is cast with (CR 601.2f, 119.4), as `chooseNumber` in answers.ts picks it: the least X the bot
 * survives paying that does most (its targets, cards, tokens, damage, and the creatures a sweep kills on each side); 0 when no such X does anything.
 */
function lifeX(ctx: Ctx, abilities: readonly AbilityDef[], program: ReturnType<typeof programOf>): number {
  const paid = (x: number): number => abilities.reduce((n, a) => n + (a.kind !== 'static' ? 0 : a.effects.reduce((m, e) => m + (e.s !== 'additionalCost' ? 0
    : (e.cost.other ?? []).reduce((k, p) => k + (p.kind === 'payLife' ? qty(p.amount, x) : 0), 0)), 0)), 0);
  let best = { x: 0, worth: 0 };
  for (let x = 1; x <= life(ctx, ctx.me) && survives(ctx, paid(x)); x++) {
    const s = summarize(program, x);
    let worth = s.draws * 3 + s.tokens * 2 + s.lifeGain * 0.3 + s.oppDamage * 0.6 + massNet(ctx, s);
    for (const u of s.uses) worth += bestPick(ctx, u, null)?.score ?? 0;
    if (worth > best.worth) best = { x, worth };
  }
  return best.x;
}

/** Its activated abilities (at least one, mana abilities aside) all have "pay N life" in their cost (CR 118.3, 602.1). */
function lifeOnlyAbilities(abilities: readonly AbilityDef[]): boolean {
  const acts = abilities.filter((a): a is Activated => a.kind === 'activated' && a.isMana !== true);
  return acts.length > 0 && acts.every((a) => (a.cost.other ?? []).some((p) => p.kind === 'payLife'));
}

/**
 * A spell whose whole effect is "goad all creatures ..." (Disrupt Decorum, CR 701.15a-c) that would do nothing for the bot: no creature it names that the
 * bot has not goaded already (goading a creature the same player goaded again does nothing, CR 701.15), or a goaded creature whose controller has no
 * other player left to attack, so it must attack the bot itself (CR 701.15b), when the bot can't meet every such creature with a blocker of its own that
 * kills it and survives. That is read only after the bot's own attack (not in its precombat main phase), with the blockers still untapped then.
 */
function goadsNothing(ctx: Ctx, program: ReturnType<typeof programOf>, w: Window): boolean {
  const steps = program?.steps ?? [];
  if (steps.length === 0 || !steps.every((st) => st.op === 'action' && (st as { action?: string }).action === 'goad')) return false;
  const goaded = new Set<ObjectId>();
  for (const st of steps) {
    const subject = (st as { subject?: { ref?: string; filter?: ObjectFilter } }).subject;
    if (subject?.ref !== 'each') return false;
    for (const id of ctx.view.zones.battlefield) {
      if (controller(ctx, id) !== ctx.me && matches(ctx, id, subject.filter)
        && !(ctx.view.objects[id] as { goaded?: { by: string }[] } | undefined)?.goaded?.some((g) => g.by === ctx.me)) goaded.add(id);
    }
  }
  if (goaded.size === 0) return true;
  const atMe = [...goaded].filter((id) => !ctx.view.players.some((p) => !p.hasLost && p.id !== ctx.me && p.id !== controller(ctx, id)));
  if (atMe.length === 0) return false;
  if (w === 'myMain1') return true;
  // each attacker that must come at the bot, the strongest first, meets a blocker of its own that wins the block (CR 509.1a: one blocker each)
  const free = creatures(ctx, ctx.me).filter((b) => !ctx.view.objects[b]?.tapped);
  for (const a of atMe.sort((x, y) => pt(ctx, y).power - pt(ctx, x).power)) {
    const at = free.findIndex((b) => winsBlock(ctx, b, a));
    if (at < 0) return true;
    free.splice(at, 1);
  }
  return false;
}

/**
 * A spell that only adds mana (Dark Ritual, CR 106.4): cast in the postcombat main phase, when its mana lets the bot cast a permanent or sorcery in hand that
 * its mana can't pay for now (that mana empties at the end of the step, CR 500.4, so only then); otherwise never (undefined: not such a spell).
 */
function ritualScore(ctx: Ctx, id: ObjectId, c: Chars, program: ReturnType<typeof programOf>, w: Window, tax: number): number | undefined {
  const steps = program?.steps ?? [];
  if (steps.length === 0 || program!.targets.length > 0 || !steps.every((st) => st.op === 'addMana')) return undefined;
  const more = isMain(w) && tax === 0 ? ritualFirst(ctx, id, c, steps, w) : 0;
  if (more > 0) return more;
  if (w !== 'myMain2' || tax > 0) return 0;
  // a follow-up's own scoring can ask about this ritual again (a mana rock weighs the plays it leaves payable, `rockFirst`): it counts as no play there
  if (ctx.inRitual) return 0;
  const made = steps.flatMap((st) => (st.op === 'addMana' && st.who.ref === 'you' ? st.units ?? [] : []));
  if (made.length === 0) return 0;
  ctx.inRitual = true;
  try { return ritualFollowUp(ctx, id, c, made, w); } finally { delete ctx.inRitual; }
}

/** 5 when a permanent or sorcery in hand that the bot's mana can't pay for now becomes payable with the ritual's mana `made` and would be cast; else 0. */
function ritualFollowUp(ctx: Ctx, id: ObjectId, c: Chars, made: Parameters<typeof payableThen>[2], w: Window): number {
  const units = manaUnits(ctx);
  const first = c.manaCost ?? [];
  for (const h of hand(ctx, ctx.me)) {
    if (h === id) continue;
    const o = ctx.chars(h);
    if (!o || o.types.includes('Land') || !o.manaCost || o.manaCost.length === 0) continue;
    if (!o.types.some((t) => PERMANENT.includes(t) || t === 'Sorcery')) continue;
    if (payable(units, o.manaCost) || !payableThen(units, first, made, o.manaCost)) continue;
    // a follow-up the bot would cast (a legal target, a score above 0); another ritual is not one (it would only be weighed the same way)
    const hp = programOf(spellAbilityOf(ctx.view.defs[ctx.view.objects[h]?.defId ?? ''], 0));
    if (hp && hp.steps.length > 0 && hp.steps.every((st) => st.op === 'addMana')) continue;
    if (scoreCast(ctx, h, 0, w) > 0) return 5;
  }
  return 0;
}

/** Set while a spell that opens the graveyard is weighed: the graveyard cards it is weighed by are not weighed the same way in turn. */
let openingGraveyard = false;

/**
 * A spell that lets the bot cast its graveyard cards this turn: "Each instant and sorcery card in your graveyard gains flashback until end of turn. The
 * flashback cost is equal to its mana cost." (Past in Flames, CR 702.34a) or "you may ... cast spells from your graveyard" (Yawgmoth's Will). Cast in the
 * bot's own main phase, it is worth what the cards it opens would do with the mana left once it is paid for: the best of them first, a spell that only
 * adds mana (Dark Ritual) paying for the rest. Cards that print their own way to be cast from the graveyard do not count (they need no help). 0 when no
 * such card would be cast, or for any other spell.
 */
function graveyardOpenerScore(ctx: Ctx, id: ObjectId, program: ReturnType<typeof programOf>, w: Window, tax: number): number {
  if (openingGraveyard || !isMain(w) || !isMyTurn(ctx)) return 0;
  let only: string[] | null | undefined;
  for (const st of program?.steps ?? []) {
    if (st.op !== 'effect') continue;
    for (const e of (st as { effects?: readonly unknown[] }).effects ?? []) {
      const f = e as { s?: string; action?: string; from?: string; who?: { ref?: string }; affects?: { filter?: ObjectFilter & { owner?: string } }; mods?: { add?: { keyword?: string; costIsManaCost?: boolean }[] }[] };
      if (f.s === 'permit' && f.action === 'cast' && f.from === 'graveyard' && f.who?.ref === 'you') only = null;
      else if (f.s === 'continuous' && f.affects?.filter?.zone === 'graveyard' && f.affects.filter.owner === 'you'
        && (f.mods ?? []).some((m) => (m.add ?? []).some((k) => k.keyword === 'flashback' && k.costIsManaCost === true)) && only === undefined) only = [...(f.affects.filter.types ?? [])];
    }
  }
  if (only === undefined) return 0;
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  const cost = def ? faceChars(def, 0).manaCost ?? [] : [];
  let left = paidFrom(manaUnits(ctx), tax > 0 ? [...cost, { kind: 'generic' as const, amount: tax }] : cost);
  if (!left) return 0;
  openingGraveyard = true;
  try {
    const rituals: { cost: readonly ManaSymbol[]; made: string[][] }[] = [];
    const plays: { cost: readonly ManaSymbol[]; score: number }[] = [];
    const burn: { cost: readonly ManaSymbol[]; hurt: number }[] = [];
    for (const g of ctx.view.zones.graveyard[ctx.me] ?? []) {
      if (g === id) continue;
      const gd = ctx.view.defs[ctx.view.objects[g]?.defId ?? ''];
      const o = ctx.chars(g);
      if (!gd || !o || o.types.includes('Land') || !o.manaCost || o.manaCost.length === 0 || o.manaCost.some((m) => m.kind === 'variable')) continue;
      if (only !== null && !o.types.some((t) => only!.includes(t))) continue;
      if ((gd.faces[0]?.abilities ?? []).some((a) => a.kind === 'keyword' && FROM_GRAVEYARD_WAYS.has((a as { keyword?: string }).keyword ?? ''))) continue;
      const gp = programOf(spellAbilityOf(gd, 0));
      if (gp && gp.steps.length > 0 && gp.targets.length === 0 && gp.steps.every((st) => st.op === 'addMana')) {
        rituals.push({ cost: o.manaCost, made: gp.steps.flatMap((st) => (st.op === 'addMana' && st.who.ref === 'you' ? (st.units ?? []).map((u) => [...u]) : [])) });
        continue;
      }
      // an instant it opens can't be kept past this turn: weighed as at the last moment to cast it (grantedThisTurnOnly)
      const score = Math.max(scoreCast(ctx, g, 0, w), o.types.includes('Instant') ? scoreCast(ctx, g, 0, 'oppEnd') : 0);
      if (score > 0 && score < LETHAL) plays.push({ cost: o.manaCost, score });
      const hurt = stormHit(ctx, g)?.hurt ?? 0;
      if (hurt > 0) burn.push({ cost: o.manaCost, hurt });
    }
    for (const r of rituals) {
      const rest = paidFrom(left, r.cost);
      if (rest && r.made.length > left.length - rest.length) left = [...rest, ...r.made];
    }
    // the burn it opens, the cheapest first, kills an opponent (two Lightning Bolts at 6 life): ahead of any ordinary play, below a win at once
    let dealt = 0;
    let spare: typeof left = left;
    for (const b of burn.sort((x, y) => x.cost.length - y.cost.length)) {
      const rest = paidFrom(spare, b.cost);
      if (!rest) continue;
      dealt += b.hurt;
      spare = rest;
    }
    if (dealt > 0 && ctx.opps.some((p) => dealt >= life(ctx, p))) return OPENS_A_KILL;
    let worth = 0;
    for (const p of plays.sort((a, b) => b.score - a.score)) {
      const rest = paidFrom(left, p.cost);
      if (!rest) continue;
      worth += p.score;
      left = rest;
    }
    return worth;
  } finally { openingGraveyard = false; }
}

/** Above any ordinary play, below a play that wins at once (LETHAL): as a storm chain's pieces (storm.ts). */
const OPENS_A_KILL = 600;

/** Keywords by which a card is cast from its owner's graveyard on its own (CR 702.34a, 702.138a, 702.81a, 702.133a, 702.146a, 702.127a). */
const FROM_GRAVEYARD_WAYS = new Set(['flashback', 'escape', 'retrace', 'jump-start', 'jumpStart', 'disturb', 'aftermath']);

/** Set while a ritual's follow-ups are weighed (`ritualFirst`), so a ritual among them, or a play weighed by the ritual's mana, does not weigh it again. */
let weighingRitual = false;

/**
 * A spell that only adds mana (Dark Ritual, CR 106.4) cast in the bot's own main phase ahead of its other plays there, when its mana lets the bot make
 * more of the plays it wants now than its mana alone pays for (two Sign in Blood on two Swamps; a second Doom Blade after Yawgmoth's Will): scored just
 * above the best of them, the plays then follow it in the same step, before its mana empties (CR 500.4). 0 otherwise.
 */
function ritualFirst(ctx: Ctx, id: ObjectId, c: Chars, steps: NonNullable<ReturnType<typeof programOf>>['steps'], w: Window): number {
  if (weighingRitual || !isMyTurn(ctx) || ctx.view.zones.stack.length > 0) return 0;
  const made = steps.flatMap((st) => (st.op === 'addMana' && st.who.ref === 'you' ? st.units ?? [] : []));
  const units = manaUnits(ctx);
  const after = paidFrom(units, c.manaCost ?? []);
  if (!after || made.length <= units.length - after.length) return 0;
  weighingRitual = true;
  try {
    const plays: { cost: readonly ManaSymbol[]; score: number }[] = [];
    const seen = new Set<ObjectId>([id]);
    for (const la of legalActions(ctx.state, ctx.me)) {
      const a = la.action;
      if (a.type !== 'cast' || seen.has(a.card)) continue;
      const def = ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''];
      if (!def) continue;
      const o = faceChars(def, a.face ?? 0);
      // the mana cost is what this cast pays: from the hand, or from the graveyard by a permission or a flashback the card does not print
      if (a.method !== undefined && (a.method !== 'flashback' || (def.faces[a.face ?? 0]?.abilities ?? []).some((x) => x.kind === 'keyword' && (x as { keyword?: string }).keyword === 'flashback'))) continue;
      if (!o.manaCost || o.manaCost.length === 0 || o.manaCost.some((m) => m.kind === 'variable') || castTax(ctx, a.card) > 0) continue;
      const p = programOf(spellAbilityOf(def, a.face ?? 0));
      if (p && p.steps.length > 0 && p.steps.every((st) => st.op === 'addMana')) continue; // another ritual: not a play of its own
      seen.add(a.card);
      const score = scoreAction(ctx, la, w);
      if (score > 0 && score < LETHAL) plays.push({ cost: o.manaCost, score });
    }
    plays.sort((x, y) => y.score - x.score);
    const count = (from: Unit[]): number => {
      let n = 0;
      let left: Unit[] = from;
      for (const p of plays) { const rest = paidFrom(left, p.cost); if (rest) { n++; left = rest; } }
      return n;
    };
    if (count([...after, ...made]) <= count(units)) return 0;
    return Math.min(LETHAL - 1, plays[0]!.score + 1);
  } finally { weighingRitual = false; }
}

/**
 * A noncreature mana source that can tap for mana the turn it enters (CR 302.6 holds back only creatures; Sol Ring, Mana Crypt): cast in the bot's main
 * phase ahead of every other play in hand it leaves payable with the mana it adds, so the bot loses no play by casting it first (CR 605.3a, 601.2g-h).
 * Scored just above the best such play, when every play the bot could make now is still payable once it is cast; 0 otherwise.
 */
/** A doubler or other booster (boosters.ts) goes down just ahead of the best play in hand it boosts, when the mana pays for both; 0 otherwise. */
function boosterFirst(ctx: Ctx, id: ObjectId, c: Chars, abilities: readonly AbilityDef[], w: Window): number {
  const scores = boostedPlays(ctx, id, c, abilities, w, (h) => scoreCast(ctx, h, 0, w));
  return scores.length > 0 ? Math.max(...scores) + 1 : 0;
}

function rockFirst(ctx: Ctx, id: ObjectId, c: Chars, abilities: readonly AbilityDef[], w: Window, tax: number): number {
  if (weighingFirst || !isMain(w) || tax > 0 || c.types.includes('Creature') || c.types.includes('Land') || entersTapped(c)) return 0;
  let made: string[][] = [];
  for (const ab of abilities) {
    if (ab.kind !== 'activated' || !ab.isMana || !ab.cost.tap || (ab.cost.mana ?? []).length > 0 || (ab.cost.other ?? []).length > 0) continue;
    const units = ab.effect.steps.flatMap((st) => (st.op === 'addMana' && st.who.ref === 'you' && !st.restriction ? st.units ?? [] : []));
    if (units.length > made.length) made = units.map((u) => [...u]);
  }
  // a mana Aura (Wild Growth) on an untapped land of the bot's adds its mana when that land is tapped this turn (CR 605.1b)
  const ramp = manaAura(abilities);
  if (ramp && made.length === 0) {
    const enchant = abilities.find((a) => a.kind === 'keyword' && a.keyword === 'enchant');
    const land = manaAuraLand(ctx, enchant && enchant.kind === 'keyword' ? enchant.filter : undefined);
    if (land !== undefined && !ctx.view.objects[land]?.tapped) made = ramp.units.map((u) => [...u]);
  }
  if (made.length === 0) return 0;
  const units = manaUnits(ctx);
  const first = c.manaCost ?? [];
  let best = 0;
  // the other cards are scored without this weighing (`weighingFirst`): a second rock in hand would weigh this one again, without end
  const outer = weighingFirst;
  weighingFirst = true;
  try {
    for (const h of hand(ctx, ctx.me)) {
      if (h === id) continue;
      const o = ctx.chars(h);
      if (!o || o.types.includes('Land') || !o.manaCost || o.manaCost.length === 0) continue;
      const now = payable(units, o.manaCost);
      const after = payableThen(units, first, made, o.manaCost);
      if (!now && !after) continue;
      // Argothian Enchantress in hand and mana for both: it goes first and this card draws a card (`payoffFirst`)
      if (now && payableThen(units, o.manaCost, [], first) && setsOff(o.abilities.map((a) => a.def), c)) return 0;
      const score = scoreCast(ctx, h, 0, w);
      if (score <= 0) continue;
      if (now && !after) return 0; // casting it first would cost this play
      best = Math.max(best, score);
    }
  } finally { weighingFirst = outer; }
  return best > 0 ? best + 1 : 0;
}

/** The card weighing its plays against the others (`reducerFirst`, `enterPayoffFirst`): the other plays are scored without that weighing, so two such cards do not weigh each other forever. */
let weighingFirst = false;

/** Whether a card's characteristics fit a simple filter of types, subtypes and colors (`other`, `controller` you, and the stack's own keys are read as met); false for any other key. */
function fitsSimple(c: Chars, f: Record<string, unknown> | undefined): boolean {
  if (!f) return true;
  for (const [k, v] of Object.entries(f)) {
    if (k === 'stackKind' || k === 'zone' || k === 'other') continue;
    if (k === 'controller') { if (v !== 'you') return false; continue; }
    if (k === 'anyOf') { if (!(v as readonly Record<string, unknown>[]).some((g) => fitsSimple(c, g))) return false; continue; }
    const list = v as readonly string[];
    if (k === 'types') { if (!list.some((t) => c.types.includes(t as never))) return false; continue; }
    if (k === 'supertypes') { if (!list.some((t) => c.supertypes.includes(t as never))) return false; continue; }
    if (k === 'subtypes') { if (!list.some((t) => c.subtypes.includes(t as never))) return false; continue; }
    if (k === 'colors') { if (!list.some((t) => c.colors.includes(t as never))) return false; continue; }
    return false;
  }
  return true;
}

/**
 * A permanent that makes the bot's spells cost less ("Red spells you cast cost {1} less", Ruby Medallion; Goblin Warchief, Goblin Electromancer; CR 601.2f):
 * cast in the bot's main phase ahead of the plays in hand it discounts when every play the bot could make now is still payable once it is cast, at the
 * lower price for those it reduces (Ruby Medallion then Goblin Piker with three Mountains, not the Piker alone). Scored just above the best such play; 0 otherwise.
 */
function reducerFirst(ctx: Ctx, id: ObjectId, c: Chars, abilities: readonly AbilityDef[], w: Window, tax: number): number {
  if (weighingFirst || !isMain(w) || tax > 0 || ctx.view.objects[id]?.zone !== 'hand') return 0;
  const cuts: { generic: number; spells: Record<string, unknown> | undefined }[] = [];
  for (const ab of abilities) {
    if (ab.kind !== 'static') continue;
    for (const e of ab.effects as unknown as readonly Record<string, unknown>[]) {
      const applies = e.applies as { caster?: string; spells?: Record<string, unknown> } | undefined;
      const change = e.change as { kind?: string; generic?: number } | undefined;
      // "Spells cost {1} less" (Helm of Awakening) and Urza's Incubator apply to every player's spells: the bot's own cards still count
      if (e.s === 'costMod' && (applies?.caster === 'you' || applies?.caster === 'any') && change?.kind === 'reduce' && (change.generic ?? 0) > 0 && Object.keys(applies).every((k) => k === 'caster' || k === 'spells')) cuts.push({ generic: change.generic!, spells: chosenTypeFilter(ctx, id, applies.spells) });
    }
  }
  if (cuts.length === 0) return 0;
  return aheadOfPlays(ctx, id, c, w, (o) => {
    const less = cuts.reduce((n, k) => n + (fitsSimple(o, k.spells) ? k.generic : 0), 0);
    if (less === 0) return null;
    let left = less;
    return (o.manaCost ?? []).map((m) => {
      if (m.kind !== 'generic' || left === 0) return m;
      const cut = Math.min(left, m.amount);
      left -= cut;
      return { ...m, amount: m.amount - cut };
    }).filter((m) => m.kind !== 'generic' || m.amount > 0);
  });
}

/**
 * A permanent whose only use is making every player's spells cheaper ("Spells cost {1} less to cast", Helm of Awakening; CR 601.2f) when the bot has
 * fewer cards in hand it would make cheaper than an opponent has cards in hand: it would help them more. Only the hand sizes are read, not the cards.
 */
function sharedCutHelpsThem(ctx: Ctx, abilities: readonly AbilityDef[], card: ObjectId | null): boolean {
  const own = abilities.filter((a) => a.kind !== 'keyword');
  if (own.length === 0) return false;
  for (const a of own) {
    if (a.kind !== 'static') return false;
    for (const e of a.effects as unknown as readonly Record<string, unknown>[]) {
      const applies = e.applies as { caster?: string; spells?: Record<string, unknown> } | undefined;
      const change = e.change as { kind?: string } | undefined;
      if (e.s !== 'costMod' || applies?.caster !== 'any' || change?.kind !== 'reduce' || applies.spells?.chosen !== undefined) return false;
    }
  }
  const mine = hand(ctx, ctx.me).filter((h) => h !== card && (ctx.chars(h)?.manaCost ?? []).some((m) => m.kind === 'generic' && m.amount > 0)).length;
  const theirs = Math.max(0, ...ctx.view.players.filter((p) => p.id !== ctx.me && !p.hasLost).map((p) => hand(ctx, p.id).length));
  return mine === 0 || mine < theirs;
}

/**
 * A spell filter naming the creature type chosen as the permanent enters ("Creature spells of the chosen type cost {2} less", Urza's Incubator; CR
 * 607.2d) read as the type the bot would choose: the one most of its own creature cards share (`chooseName` counts its own creatures the same way).
 * Other filters are returned as they are.
 */
function chosenTypeFilter(ctx: Ctx, self: ObjectId, f: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  const chosen = f?.chosen as { quality?: string } | undefined;
  if (!f || chosen?.quality !== 'creatureType') return f;
  const tally = new Map<string, number>();
  for (const o of Object.values(ctx.view.objects)) {
    if (o.id === self || o.owner !== ctx.me || (o.zone !== 'hand' && o.zone !== 'battlefield')) continue;
    const c = ctx.chars(o.id);
    if (c?.types.includes('Creature')) for (const t of c.subtypes) tally.set(t, (tally.get(t) ?? 0) + 1);
  }
  const top = [...tally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
  const { chosen: _chosen, ...rest } = f;
  return top === undefined ? { ...rest, subtypes: [] } : { ...rest, subtypes: [top] };
}

/**
 * A permanent with a trigger on another creature entering that does the bot good ("Whenever another creature enters, you gain 1 life", Soul Warden; CR
 * 603.2, 603.6a): cast in the bot's main phase ahead of the creatures in hand it would trigger on, when every play the bot could make now is still payable
 * once it is cast, so they enter after it. Scored just above the best such creature; 0 otherwise.
 */
function enterPayoffFirst(ctx: Ctx, id: ObjectId, c: Chars, abilities: readonly AbilityDef[], w: Window, tax: number): number {
  if (weighingFirst || !isMain(w) || tax > 0 || ctx.view.objects[id]?.zone !== 'hand') return 0;
  const subjects: Record<string, unknown>[] = [];
  for (const ab of abilities) {
    if (ab.kind !== 'triggered' || (ab as { interveningIf?: unknown }).interveningIf !== undefined) continue;
    const s = summarize(ab.effect);
    if (s.lifeGain + s.draws + s.tokens + s.oppDamage <= 0 || s.losses.length > 0) continue;
    for (const e of ab.trigger.on as readonly { ev: string; to?: unknown; from?: unknown; subject?: Record<string, unknown> }[]) {
      if (e.ev !== 'zoneChange' || e.to !== 'battlefield' || e.from !== undefined || !e.subject || e.subject.self === true) continue;
      if (!((e.subject.types as string[] | undefined) ?? []).includes('Creature')) continue;
      subjects.push(e.subject);
    }
  }
  if (subjects.length === 0) return 0;
  return aheadOfPlays(ctx, id, c, w, (o) => (o.types.includes('Creature') && subjects.some((f) => fitsSimple(o, f)) ? o.manaCost ?? [] : null));
}

/**
 * The score that puts the permanent `id` ahead of the plays in hand it helps: `helped` gives the cost a card in hand is paid with once `id` is on the
 * battlefield, or null for a card it does not help. Just above the best helped play the bot would make now and could still pay for after `id`; 0 when
 * none, or when casting `id` first would leave some play it could make now unpaid.
 */
function aheadOfPlays(ctx: Ctx, id: ObjectId, c: Chars, w: Window, helped: (o: Chars) => readonly ManaSymbol[] | null): number {
  const units = manaUnits(ctx);
  const first = c.manaCost ?? [];
  let best = 0;
  weighingFirst = true;
  try {
    for (const h of hand(ctx, ctx.me)) {
      if (h === id) continue;
      const o = ctx.chars(h);
      if (!o || o.types.includes('Land') || !o.manaCost || o.manaCost.length === 0) continue;
      const cost = helped(o);
      const now = payable(units, o.manaCost);
      const after = payableThen(units, first, [], cost ?? o.manaCost);
      if (!now && !after) continue;
      const score = scoreCast(ctx, h, 0, w);
      if (score <= 0) continue;
      if (now && !after) return 0; // casting it first would cost this play
      if (cost !== null) best = Math.max(best, score);
    }
  } finally { weighingFirst = false; }
  return best > 0 ? best + 1 : 0;
}

/**
 * A permanent with "Whenever another creature enters" (Soul Warden) or "Whenever you gain life" (Ajani's Pridemate, Archangel of Thune) cast in the bot's
 * main phase before the other plays in hand that would set it off: a creature card for the first, a spell that gains the bot life for the second (CR 603.2:
 * a trigger sees only what happens once its permanent is on the battlefield). Scored just above the best such play, when every play the bot could make
 * now is still payable once it is cast (so casting it first costs no play); 0 otherwise.
 */
function triggerFirst(ctx: Ctx, id: ObjectId, c: Chars, abilities: readonly AbilityDef[], w: Window, tax: number): number {
  if (!isMain(w) || !isMyTurn(ctx) || tax > 0 || c.types.includes('Land') || ctx.view.zones.stack.length > 0) return 0;
  const on = abilities.flatMap((a) => (a.kind === 'triggered' ? a.trigger.on : [])) as { ev?: string; to?: string; change?: string; player?: string; subject?: { types?: string[]; controller?: string } }[];
  const entersWatch = on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.types?.includes('Creature') === true && (e.subject.controller ?? 'you') === 'you');
  const gainWatch = on.some((e) => e.ev === 'life' && e.change === 'gain' && e.player === 'you');
  if ((!entersWatch && !gainWatch) || weighingTriggerFirst) return 0;
  weighingTriggerFirst = true; // the other plays are weighed without this ordering (two such permanents in hand would weigh each other)
  try { return triggerFirstOf(ctx, id, c, entersWatch, gainWatch, w); } finally { weighingTriggerFirst = false; }
}

let weighingTriggerFirst = false;

/** A program, or one of its modes, that gains its controller life (CR 119.3) and does nothing else the reader understands. */
function gainsLife(p: EffectProgram | undefined): boolean {
  const ps = p?.modes ? modePrograms(p) : p ? [p] : [];
  return ps.some((q) => {
    const sm = summarize(q);
    const uses = sm.uses.filter((u) => u.kind !== 'prevent');
    return (sm.lifeGain > 0 || uses.some((u) => u.kind === 'gainLife')) && uses.every((u) => u.kind === 'gainLife') && sm.draws === 0 && sm.tokens === 0 && sm.oppDamage === 0 && sm.other === 0;
  });
}

/** A spell card that only gains life (`gainsLife`) while the bot holds a permanent card with "Whenever you gain life" (Ajani's Pridemate, CR 603.2). */
function gainLifeWatcher(c: Chars | null | undefined): boolean {
  return c !== null && c !== undefined && !c.types.includes('Land') && c.types.some((t) => PERMANENT.includes(t))
    && c.abilities.some(({ def: a }) => a.kind === 'triggered' && a.trigger.on.some((e) => { const r = e as { ev?: string; change?: string; player?: string }; return r.ev === 'life' && r.change === 'gain' && r.player === 'you'; }));
}
function gainWaitsForPayoff(ctx: Ctx, card: ObjectId, face: number): boolean {
  const c = ctx.chars(card);
  if (!c || c.types.some((t) => PERMANENT.includes(t) || t === 'Land')) return false;
  const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[card]?.defId ?? ''], face);
  if (!ab || ab.kind === 'manual' || !gainsLife(programOf(ab))) return false;
  return hand(ctx, ctx.me).some((h) => h !== card && gainLifeWatcher(ctx.chars(h)));
}

/**
 * An instant or sorcery card while the bot holds a permanent card with "Whenever you cast an instant or sorcery spell" (or "a noncreature spell") whose
 * trigger leaves something behind (a token, a card, a counter: Talrand, Sky Summoner; Young Pyromancer; Archmage Emeritus; Sprite Dragon) that this
 * spell would set off, and that the bot's lands can pay for by its next turn (one more land with a land in hand). A trigger only sees spells cast once
 * its permanent is on the battlefield (CR 603.2).
 */
function spellWaitsForPayoff(ctx: Ctx, card: ObjectId): boolean {
  const c = ctx.chars(card);
  if (!c || !c.types.some((t) => t === 'Instant' || t === 'Sorcery') || c.types.some((t) => PERMANENT.includes(t))) return false;
  const cards = hand(ctx, ctx.me);
  // its mana at its next turn, colors included (CR 106.1, 601.2g): every source untapped, plus one land played from the hand (any of them)
  const next: Unit[] = [...unitsAtNextUpkeep(ctx)];
  const lands = cards.map((h) => ctx.chars(h)).filter((x): x is Chars => !!x && x.types.includes('Land'));
  if (lands.length > 0) next.push([...new Set(lands.flatMap(landColors))]);
  return cards.some((h) => {
    const p = h === card ? null : ctx.chars(h);
    if (!p || p.types.includes('Land') || !p.types.some((t) => PERMANENT.includes(t)) || !p.manaCost || !payable(next, p.manaCost)) return false;
    return paysOffSpell(p, c);
  });
}

/** Whether permanent card `p` has a "whenever you cast" trigger that spell `c` sets off and that leaves something behind (a token, a card, a counter). */
function paysOffSpell(p: Chars, c: Chars): boolean {
  return p.abilities.some(({ def: a }) => a.kind === 'triggered' && a.trigger.on.some((e) => {
    const r = e as { ev?: string; player?: string; spell?: { types?: string[]; notTypes?: string[] } };
    if (r.ev !== 'cast' || r.player !== 'you') return false;
    if (r.spell?.types && r.spell.types.length > 0 && !c.types.some((t) => r.spell!.types!.includes(t))) return false;
    if (r.spell?.notTypes && c.types.some((t) => r.spell!.notTypes!.includes(t))) return false;
    const s = summarize(a.effect);
    return s.draws + s.tokens + s.uses.length > 0 || JSON.stringify(a.effect).includes('"op":"putCounters"');
  }));
}

/**
 * A permanent card in hand with a "whenever you cast" trigger that spell `card` sets off (Young Pyromancer for Brainstorm), which the bot would cast now
 * and can still pay for the spell after (CR 601.2g-h): cast first, the trigger sees the spell (CR 603.2), and the spell is still cast this main phase.
 */
function payoffCastFirst(ctx: Ctx, card: ObjectId, c: Chars, w: Window): boolean {
  if (!c.manaCost) return false;
  const units = manaUnits(ctx);
  return hand(ctx, ctx.me).some((h) => {
    const p = h === card ? null : ctx.chars(h);
    if (!p?.manaCost || p.types.includes('Land') || !p.types.some((t) => PERMANENT.includes(t)) || !paysOffSpell(p, c)) return false;
    return payableThen(units, p.manaCost, [], c.manaCost!) && scoreCast(ctx, h, 0, w) > 0;
  });
}

/** The mana a land card in hand could add once played: its basic land types' colors (CR 305.6), else any type. */
function landColors(c: Chars): Unit {
  const basic: Record<string, string> = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' };
  const colors = c.subtypes.map((t) => basic[t]).filter((x): x is string => x !== undefined);
  return colors.length > 0 ? colors : ['W', 'U', 'B', 'R', 'G', 'C'];
}

function triggerFirstOf(ctx: Ctx, id: ObjectId, c: Chars, entersWatch: boolean, gainWatch: boolean, w: Window): number {
  const units = manaUnits(ctx);
  const first = c.manaCost ?? [];
  let best = 0;
  for (const h of hand(ctx, ctx.me)) {
    if (h === id) continue;
    const o = ctx.chars(h);
    if (!o || o.types.includes('Land') || !o.manaCost || o.manaCost.length === 0) continue;
    const now = payable(units, o.manaCost);
    if (!now) continue;
    const score = scoreCast(ctx, h, 0, w);
    if (score <= 0) continue;
    if (!payableThen(units, first, [], o.manaCost)) return 0; // casting it first would cost this play
    const def = ctx.view.defs[ctx.view.objects[h]?.defId ?? ''];
    const ab = o.types.includes('Creature') ? undefined : spellAbilityOf(def, 0);
    const gains = ab !== undefined && ab.kind !== 'manual' && gainsLife(programOf(ab));
    if ((entersWatch && o.types.includes('Creature')) || (gainWatch && (gains || entersGainsLife(ctx, h, o)))) best = Math.max(best, score);
  }
  return best > 0 ? best + 1 : 0;
}

/**
 * A creature card whose entering makes a permanent of the bot's gain it life: "Whenever another creature enters, you gain 1 life" (Soul Warden),
 * "Whenever another Angel or Cleric you control enters, you gain life equal to that creature's toughness" (Righteous Valkyrie; CR 603.2, 603.6a).
 */
function entersGainsLife(ctx: Ctx, card: ObjectId, c: Chars): boolean {
  if (!c.types.includes('Creature') || gainsNoLife(ctx)) return false;
  return battlefield(ctx, ctx.me).some((p) => (ctx.chars(p)?.abilities ?? []).some(({ def: a }) => a.kind === 'triggered' && gainsLife(a.effect)
    && a.trigger.on.some((e) => {
      const r = e as { ev?: string; to?: string; subject?: ObjectFilter & { other?: boolean } };
      if (r.ev !== 'zoneChange' || r.to !== 'battlefield' || !r.subject) return false;
      const { other: _other, ...filter } = r.subject;
      return matches(ctx, card, filter);
    })));
}

/**
 * A creature spell that gets its size from X ("enters with X +1/+1 counters", Walking Ballista, Stonecoil Serpent) whose base toughness is 0 or less, when
 * the bot's mana leaves X at 0: it would only be put into the graveyard (CR 107.3, 704.5f). Each {X} in the cost is paid separately ({X}{X}, CR 107.3).
 */
function diesAtNoX(ctx: Ctx, c: Chars, tax: number): boolean {
  const xs = (c.manaCost ?? []).filter((s) => s.kind === 'variable').length;
  if (xs === 0 || !c.types.includes('Creature')) return false;
  const t = ptNumbers(c).toughness;
  if (t === undefined || t === null || t > 0) return false;
  return Math.floor(Math.max(0, manaWithoutSacrifice(ctx) - c.manaValue - tax) / xs) === 0;
}

/**
 * A 0/0 creature that "may enter as a copy of" a permanent on the battlefield with nothing there to copy (Clone, Phantasmal Image with no creature in play):
 * it enters as itself and dies at once (CR 707.5, 614.12a, 704.5f).
 */
function copiesNothing(ctx: Ctx, c: Chars): boolean {
  if (!c.types.includes('Creature')) return false;
  const t = ptNumbers(c).toughness;
  if (t === undefined || t === null || t > 0) return false;
  return c.abilities.some(({ def: d }) => d.kind === 'static' && d.effects.some((e) => {
    const r = e as { s?: string; replaces?: { ev?: string; subject?: { self?: boolean }; to?: string }; body?: { b?: string; copy?: { of?: ObjectFilter & { zone?: unknown; zones?: unknown } } } };
    if (r.s !== 'replace' || r.replaces?.ev !== 'zoneChange' || r.replaces.subject?.self !== true || r.replaces.to !== 'battlefield' || r.body?.b !== 'enters') return false;
    const of = r.body.copy?.of;
    if (of === undefined || of.zone !== undefined || of.zones !== undefined) return false; // a copy of a card in a graveyard or elsewhere: not read here
    return !ctx.view.zones.battlefield.some((id) => !ctx.view.objects[id]?.phasedOut && matches(ctx, id, of));
  }));
}

/**
 * Whether a permanent on the battlefield (`lockOnX`: Chalice of the Void) would counter this cast at once (CR 603.2, 701.6a): its trigger counts the
 * spell's mana value as it is on the stack (CR 202.3), which is 0 for a face-down spell (morph, disguise; CR 708.4, 708.2) and that of the half, the
 * Adventure or the face cast (CR 709.3b, 715.3b, 712.8f), whatever the card's mana value elsewhere. A spell with X in its cost (its X is still to be
 * chosen) and a prototype (its own mana cost, CR 718.3b) are not judged here.
 */
function castIntoLock(ctx: Ctx, card: ObjectId, face: number, method: string | undefined): boolean {
  const def = ctx.view.defs[ctx.view.objects[card]?.defId ?? ''];
  if (!def || method === 'prototype') return false;
  let mv = 0;
  if (method !== 'morph' && method !== 'disguise') {
    const c = faceChars(def, face);
    if ((c.manaCost ?? []).some((m) => m.kind === 'variable')) return false;
    mv = c.manaValue;
  }
  return ctx.view.zones.battlefield.some((id) => {
    const o = ctx.view.objects[id];
    if (!o || o.phasedOut) return false;
    return (ctx.chars(id)?.abilities ?? []).some(({ def: d }) => d.kind === 'triggered' && lockOnX([d]) && d.trigger.on.some((e) => {
      const t = e as { ev?: string; player?: string; spell?: Record<string, unknown> & { manaValue?: { value?: { kind?: string } } } };
      if (t.ev !== 'cast' || Object.keys(t.spell ?? {}).some((k) => k !== 'manaValue')) return false;
      const whose = t.player === 'any' || (t.player === 'you' && controller(ctx, id) === ctx.me) || (t.player === 'opponent' && controller(ctx, id) !== ctx.me);
      return whose && (o.counters[t.spell?.manaValue?.value?.kind ?? 'charge'] ?? 0) === mv;
    }));
  });
}

/**
 * A permanent that enters with X counters and counters each spell cast whose mana value equals the number of those counters (Chalice of the Void,
 * CR 107.3m, 603.2): X decides which spells it stops, the bot's own included.
 */
export function lockOnX(abilities: readonly AbilityDef[]): boolean {
  return abilities.some((a) => a.kind === 'triggered' && a.effect.steps.some((st) => st.op === 'counter')
    && a.trigger.on.some((e) => { const v = (e as { ev?: string; spell?: { manaValue?: { op?: string; value?: { q?: string; on?: { ref?: string } } } } }); return v.ev === 'cast' && v.spell?.manaValue?.op === '==' && v.spell.manaValue.value?.q === 'counters' && v.spell.manaValue.value.on?.ref === 'self'; }));
}

/**
 * The X for such a permanent (`lockOnX`) from 0 to `hi`: one that stops none of the spells in the bot's hand (`except`: the card being cast), the mana
 * value its opponents' spells seen so far (graveyards, battlefield, stack) have most, the lowest of those from 1 up on a tie; X = 0 only for an opponent
 * seen with such spells. Undefined when every X would lock the bot's own hand or stop nothing it knows of.
 */
export function lockX(ctx: Ctx, hi: number, except: ObjectId | null = null): number | undefined {
  const mv = (id: ObjectId): number | undefined => { const c = ctx.chars(id); return c && !c.types.includes('Land') ? c.manaValue : undefined; };
  const own = hand(ctx, ctx.me).filter((id) => id !== except).map(mv);
  const seen = seenSpellValues(ctx);
  // a number one of the bot's own such permanents already sets stops nothing more a second time
  const locked = new Set(battlefield(ctx, ctx.me).filter((id) => lockOnX(ctx.chars(id)?.abilities.map((a) => a.def) ?? [])).map((id) => Object.values(ctx.view.objects[id]?.counters ?? {}).reduce((n, k) => n + (k ?? 0), 0)));
  let best: { x: number; n: number } | undefined;
  for (let x = 1; x <= hi; x++) {
    if (own.includes(x) || locked.has(x)) continue;
    const n = seen.filter((m) => m === x).length;
    if (best === undefined || n > best.n) best = { x, n };
  }
  if (!own.includes(0) && !locked.has(0) && seen.includes(0) && (best === undefined || seen.filter((m) => m === 0).length > best.n)) return 0;
  return best?.x;
}

/**
 * Mana the bot can make without sacrificing another permanent (CR 605.1a): the pool and the ordinary sources (`availableMana`), plus what a mana ability
 * with a mana cost adds beyond that cost ("{1}, {T}: Add {W}{U}", a Signet: one more).
 */
function manaWithoutSacrifice(ctx: Ctx): number {
  let n = availableMana(ctx, ctx.me);
  for (const id of battlefield(ctx, ctx.me)) {
    const o = ctx.view.objects[id];
    let best = 0;
    for (const { def: d } of ctx.chars(id)?.abilities ?? []) {
      const mana = d.kind === 'activated' && d.isMana ? d.cost.mana ?? [] : [];
      if (d.kind !== 'activated' || mana.length === 0 || mana.some((m) => m.kind === 'variable') || (d.cost.tap && o?.tapped)) continue;
      if ((d.cost.other ?? []).some((p) => p.kind === 'sacrifice')) continue;
      const units = d.effect.steps.reduce((m, st) => m + (st.op === 'addMana' ? st.units?.length ?? 0 : 0), 0);
      best = Math.max(best, units - mana.reduce((m, sym) => m + (sym.kind === 'generic' ? sym.amount : 1), 0));
    }
    n += best;
  }
  return n;
}

/**
 * The bot's own cast whose payment, at the price the engine asks (reductions and X included, CR 601.2f), needs more mana than the bot makes without
 * sacrificing, so the auto-payer would sacrifice permanents to a mana ability ("Sacrifice a creature: Add {C}{C}", Ashnod's Altar, CR 605.1a), the least
 * valuable ones that fit, one per activation: true when they are worth more than the spell (weighed like an additional cost to sacrifice, CR 601.2b).
 * `need`: the mana the payment asks; `top`: the spell on the stack.
 */
export function sacrificeNotWorthIt(ctx: Ctx, top: ObjectId, need: number): boolean {
  const feeding = sacrificeFeeders(ctx);
  if (feeding.length === 0) return false;
  let short = need - manaWithoutSacrifice(ctx);
  if (short <= 0) return false;
  const best = feeding.reduce((a, b) => (b.units > a.units ? b : a));
  const fodder = battlefield(ctx, ctx.me).filter((id) => id !== top && matches(ctx, id, best.filter)).map((id) => value(ctx, id)).sort((a, b) => a - b);
  let lost = 0;
  for (const v of fodder) { if (short <= 0) break; lost += v; short -= best.units; }
  if (lost === 0) return false;
  const o = ctx.view.objects[top];
  const c = ctx.chars(top);
  if (!o || !c || o.stack?.kind !== 'spell') return false;
  if (c.types.some((t) => PERMANENT.includes(t))) return lost * OWN >= cardValue(c);
  const program = programOf(spellAbilityOf(ctx.view.defs[o.defId], o.stack.face ?? 0));
  return lost * OWN >= programWorth(ctx, program, 0);
}

/** The bot's mana abilities that sacrifice another permanent ("Sacrifice a creature: Add {C}{C}", CR 605.1a): how much each activation adds, and what it takes. */
function sacrificeFeeders(ctx: Ctx): { units: number; filter: ObjectFilter | undefined }[] {
  const feeding: { units: number; filter: ObjectFilter | undefined }[] = [];
  for (const id of battlefield(ctx, ctx.me)) {
    const o = ctx.view.objects[id];
    for (const { def: d } of ctx.chars(id)?.abilities ?? []) {
      if (d.kind !== 'activated' || !d.isMana || (d.cost.tap && o?.tapped) || (d.cost.mana ?? []).length > 0) continue;
      const part = (d.cost.other ?? []).find((p) => p.kind === 'sacrifice' && p.self !== true);
      if (!part || part.kind !== 'sacrifice') continue;
      const units = d.effect.steps.reduce((n, st) => n + (st.op === 'addMana' ? st.units?.length ?? 0 : 0), 0);
      if (units > 0) feeding.push({ units, filter: part.filter });
    }
  }
  return feeding;
}

/**
 * The largest X the bot's own spell on the stack can pay without sacrificing permanents to a mana ability (CR 107.3a, 601.2b, 605.1a): its X is announced
 * before the cost is paid, and the auto-payer would sacrifice creatures for any mana beyond the ordinary sources. Infinity when it has no such ability.
 */
export function xWithoutSacrifice(ctx: Ctx, top: ObjectId): number {
  if (sacrificeFeeders(ctx).length === 0) return Infinity;
  const o = ctx.view.objects[top];
  if (o?.stack?.kind !== 'spell') return Infinity;
  const cost = ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.manaCost ?? [];
  const xs = cost.filter((m) => m.kind === 'variable').length;
  if (xs === 0) return Infinity;
  const fixed = cost.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : m.kind === 'variable' ? 0 : 1), 0);
  return Math.max(0, Math.floor((manaWithoutSacrifice(ctx) - fixed) / xs));
}

/** X for a spell with {X} (CR 107.3): what the bot's mana can pay beyond the rest of the cost (the commander tax included, CR 903.8, 601.2f), each {X} paid in full. */
function xFor(ctx: Ctx, c: Chars, tax = 0): number {
  return xForMana(c, availableMana(ctx, ctx.me), tax);
}

/** X for a spell with {X} paid from `mana` units of mana, each {X} paid in full (CR 107.3). */
function xForMana(c: Chars, mana: number, tax = 0): number {
  const xs = (c.manaCost ?? []).filter((s) => s.kind === 'variable').length;
  if (xs === 0) return 0;
  return Math.max(0, Math.floor((mana - c.manaValue - tax) / xs));
}

/**
 * A permanent that counters each spell of the mana value its counters set (Chalice of the Void, `lockOnX`), in the bot's main phase: cast ahead of every
 * other play in hand when the number it would get now stops a spell its opponents have shown (`lockSeen`), so the mana goes to that number first (a
 * creature cast first would leave Chalice on 0). Scored just above the best other play; 0 otherwise.
 */
function chaliceFirst(ctx: Ctx, id: ObjectId, c: Chars, abilities: readonly AbilityDef[], w: Window, beyondX: number): number {
  if (weighingFirst || !isMain(w) || !isMyTurn(ctx) || ctx.view.objects[id]?.zone !== 'hand' || !lockOnX(abilities)) return 0;
  const x = lockX(ctx, xFor(ctx, c, beyondX), id);
  if (x === undefined || lockSeen(ctx, x) === 0) return 0;
  let best = 0;
  const outer = weighingFirst;
  weighingFirst = true;
  try {
    for (const h of hand(ctx, ctx.me)) {
      if (h === id || ctx.chars(h)?.types.includes('Land')) continue;
      best = Math.max(best, scoreCast(ctx, h, 0, w));
    }
  } finally { weighingFirst = outer; }
  return best > 0 && best < 500 ? best + 1 : 0;
}

/** The mana values of the spells the bot's opponents have shown: their nonland cards on the battlefield and in their graveyards, and their spells on the stack (tokens and copies were never cast from a hand). */
function seenSpellValues(ctx: Ctx): number[] {
  const mv = (id: ObjectId): number | undefined => { const c = ctx.chars(id); return c && !c.types.includes('Land') && ctx.view.objects[id]?.kind === 'card' ? c.manaValue : undefined; };
  const seen: (number | undefined)[] = [];
  for (const p of ctx.opps) seen.push(...(ctx.view.zones.graveyard[p] ?? []).map(mv), ...battlefield(ctx, p).map(mv));
  seen.push(...ctx.view.zones.stack.filter((id) => controller(ctx, id) !== ctx.me && ctx.view.objects[id]?.stack?.kind === 'spell').map(mv));
  return seen.filter((m): m is number => m !== undefined);
}

/** How many of the spells the bot's opponents have shown have mana value `x`. */
function lockSeen(ctx: Ctx, x: number): number {
  return seenSpellValues(ctx).filter((m) => m === x).length;
}

/**
 * The largest X up to `x` the bot survives when the effect deals X damage to each player, the bot too (Earthquake, Hurricane; CR 120.3, 704.5a), as
 * `chooseNumber` (answers.ts) picks it, when that X kills every opponent; `x` itself otherwise and for any other effect.
 */
function eachPlayerXCap(ctx: Ctx, program: ReturnType<typeof programOf>, x: number): number {
  if (!program || summarize(program, x).eachPlayerDamage?.x !== true) return x;
  let n = x;
  while (n > 0 && !survives(ctx, effectLife(ctx, program, n))) n--;
  // only for the win: an X that kills every opponent and not the bot; short of one the X stays as the mana makes it
  return ctx.opps.every((p) => life(ctx, p) <= n) ? n : x;
}

/**
 * The largest X for which an effect that draws X cards (aimed at the bot) leaves the bot more than `LIBRARY_MARGIN` cards (CR 121.4); Infinity otherwise.
 * With `most` (the largest X the bot can pay): Infinity too when "target player draws X cards" at that X empties an opponent's library and the bot draws
 * nothing itself (Stroke of Genius at an opponent: they lose, CR 121.4, 704.5b; the target is chosen after X, targets.ts#playerScore).
 */
export function drawXCap(ctx: Ctx, program: ReturnType<typeof programOf>, most?: number): number {
  if (!program) return Infinity;
  if (most !== undefined && most > 0 && most !== Infinity) {
    const at = summarize(program, most);
    if (safeToDraw(ctx, ownDraws(at)) && at.uses.some((u) => u.kind === 'draw' && (bestPick(ctx, u, null)?.score ?? 0) >= LETHAL)) return Infinity;
  }
  const base = possibleDraws(summarize(program, 0));
  const perX = possibleDraws(summarize(program, 1)) - base;
  if (perX <= 0) return Infinity;
  return Math.max(0, Math.floor((libraryCount(ctx, ctx.me) - LIBRARY_MARGIN - 1 - base) / perX));
}

/** What a program is worth (own.ts `effectWorth`): its main steps and its best modes, as many as the spell allows (CR 700.2). */
function programWorth(ctx: Ctx, program: ReturnType<typeof programOf>, x: number): number {
  const worth = (p: ReturnType<typeof programOf>): number => effectWorth(ctx, summarize(p, x), (u) => bestPick(ctx, u, null)?.score ?? null);
  const base = worth(program);
  const modes = modePrograms(program);
  if (modes.length === 0) return base;
  const max = program!.modes!.max === 'any' ? modes.length : qty(program!.modes!.max);
  const min = qty(program!.modes!.min);
  const ranked = modes.map(worth).sort((a, b) => b - a);
  const k = Math.max(min, Math.min(max, ranked.filter((n) => n > 0).length));
  return base + ranked.slice(0, k).reduce((n, m) => n + m, 0);
}

export function scoreProgramWithModes(ctx: Ctx, program: ReturnType<typeof programOf>, sourceId: ObjectId | null, t: Timing, x = 0): number {
  if (!program) return 0;
  if (selfHarm(ctx, program, sourceId)) return 0; // a life total exchanged or set lower, its own creatures shrunk (CR 119.5, 613.4b)
  const base = summarize(program, x);
  const modes = modePrograms(program);
  if (modes.length === 0) return usefulSummary(base) ? effectScore(ctx, base, sourceId, t) : 0;
  // CR 700.2: score each mode on its own and take the best ones the spell allows.
  const max = program.modes!.max === 'any' ? modes.length : qty(program.modes!.max);
  const scores = modes.map((m) => effectScore(ctx, summarize(m, x), sourceId, t)).sort((a, b) => b - a);
  const min = qty(program.modes!.min);
  const k = Math.max(min, Math.min(max, scores.filter((s) => s > 0).length));
  if (k > scores.length || k === 0) return 0;
  return scores.slice(0, k).reduce((n, s) => n + s, 0);
}

/**
 * A Saga whose chapters, all read on the board as it is, take more from the bot than they give (Phyrexian Scriptures' "Destroy all nonartifact
 * creatures" when only the bot has creatures; Fall of the Thran's "Destroy all lands" when the bot has more lands): each chapter triggers in turn and
 * the Saga can't skip one (CR 715.2-715.4), so it is not cast. Only a Saga with a mass effect that hurts the bot is held.
 */
function sagaHurtsSelf(ctx: Ctx, abilities: readonly AbilityDef[]): boolean {
  const chapters = abilities.filter((a): a is Extract<AbilityDef, { kind: 'chapter' }> => a.kind === 'chapter');
  if (chapters.length === 0) return false;
  const sums = chapters.map((a) => ({ s: summarize(a.effect), at: a.chapters }));
  if (!sums.some(({ s }) => s.losses.length + s.sweeps.length > 0 && massNet(ctx, s) < 0)) return false;
  const worths = sums.map(({ s, at }) => ({ w: effectWorth(ctx, s, (u) => bestPick(ctx, u, null)?.score ?? 0), at }));
  const from = (k: number): number => worths.reduce((t, { w, at }) => t + w * at.filter((n) => n >= k).length, 0);
  // read ahead (CR 702.155b): the Saga may start on any chapter, so the best start counts
  const last = Math.max(...chapters.flatMap((a) => a.chapters));
  const readAhead = abilities.some((a) => a.kind === 'keyword' && a.keyword === 'read ahead');
  const best = readAhead ? Math.max(...Array.from({ length: last }, (_, i) => from(i + 1))) : from(1);
  return best < 0;
}

function scorePermanent(ctx: Ctx, c: Chars, abilities: readonly AbilityDef[], w: Window, sorcery: boolean, tax = 0, card: ObjectId | null = null): number {
  // CR 704.5j: a second legendary permanent with the same name would only be put into the graveyard. A card that is legendary only on the battlefield
  // (Leyline of Singularity, CR 205.4d) is so when a permanent of that name the bot controls already is.
  if (battlefield(ctx, ctx.me).some((id) => { const x = ctx.chars(id); return x?.name === c.name && (c.supertypes.includes('Legendary') || x.supertypes.includes('Legendary')); })) return 0;
  const main = isMain(w);
  if (!main && sorcery) return 0;
  if (c.subtypes.includes('Aura')) return scoreAura(ctx, c, abilities, w, card);
  if (paysNothingAsEnters(ctx, abilities)) return 0;
  if (entersAtZeroToughness(ctx, c, abilities)) return 0;
  if (copiesNothingAsEnters(ctx, c, abilities)) return 0;
  let score = 0;
  if (c.types.includes('Creature')) {
    // Creatures go down after combat unless they can attack now (haste) or the bot has nothing that could attack anyway.
    const attackers = creatures(ctx, ctx.me).some((id) => canTapToAttack(ctx, id));
    // a flash creature that counters as it enters is held for an opponent's spell, or cast at the end of their turn (CR 702.8a)
    const counters = sorcery ? undefined : countersOnEnter(ctx, abilities, card);
    if (main && counters === false) return 0;
    if (main && !sorcery && counters === undefined && enterTargetsNothing(ctx, abilities, card)) return 0;
    if (w === 'myMain1' && !hasKeyword(c, 'haste') && !boardGivesHaste(ctx, card) && attackers && !clearsBlocker(ctx, abilities, card) && !helpsBeforeCombat(ctx, c, abilities, card)) return 0;
    if (!main && !(w === 'oppEnd' || w === 'oppAttack' || (w === 'response' && counters === true))) return 0; // flash creatures: end of turn or as a surprise blocker
    // a flash creature is held in the bot's own main phase for the opponent's attack or end step (CR 702.8a, 509.1), unless the hand is too full to keep it
    if (main && !sorcery && hand(ctx, ctx.me).length <= 7 && !enterTargetsWorth(ctx, abilities, card, w)) return 0;
    if (main && card !== null && wipeComesFirst(ctx, card, c, w)) return 0;
    score = 50 + cardValue(c) + c.manaValue * 2;
  } else if (c.types.includes('Planeswalker')) score = 60 + c.manaValue * 2;
  else if (c.subtypes.includes('Equipment')) score = creatures(ctx, ctx.me).length > 0 ? 25 + c.manaValue : 5;
  else {
    // a permanent whose only use is its enter trigger's target (Journey to Nowhere, Oblivion Ring) with no target worth it: the trigger is removed from
    // the stack and the permanent does nothing (CR 603.3d); kept for a target
    if (onlyEnterTargets(abilities) && enterTargetsNothing(ctx, abilities, card)) return 0;
    if (copyAddsNothing(ctx, c, abilities)) return 0;
    // a boost to every creature that gives the opponents' creatures more than the bot's (Coat of Arms against a board of Elves)
    const shared = sharedBoostNet(ctx, abilities);
    if (shared !== undefined && shared < 0) return 0;
    if (sharedCutHelpsThem(ctx, abilities, card)) return 0;
    if (sagaHurtsSelf(ctx, abilities)) return 0;
    score = 20 + c.manaValue;
  }
  if (!c.types.includes('Planeswalker') && !c.subtypes.includes('Equipment')) {
    const etb = etbScore(ctx, c, abilities, card);
    if (etb === null) return 0;
    if (etb === 0 && sorcery && c.types.includes('Creature') && card !== null && farAheadAlready(ctx, card, c)) return 0;
    if (etb === 0 && sorcery && c.types.includes('Creature') && card !== null && aheadIntoSweeper(ctx, card, c)) return 0;
    score += etb;
  }
  // its own drawback: an upkeep life loss or sacrifice, "sacrifice it unless ...", skipped turns (own.ts)
  const cost = drawback(ctx, c, abilities);
  if (cost === null) return 0;
  score -= cost;
  if (reserveForCounter(ctx, c, tax)) return 0;
  if (main && sorcery && card !== null && strandsInstant(ctx, card, c, tax)) return 0;
  if (c.types.includes('Creature') && attackFlashStrandsCounter(ctx, c, w, tax)) return 0;
  return Math.max(0, score);
}

/** The instant weighed by `strandsInstant`: scored without that weighing, so the check does not run inside itself. */
let weighingLater = false;

/**
 * An instant or flash card in hand that makes creature tokens (Raise the Alarm, Midnight Haunting; CR 111.1, 702.8a), costs more than this permanent,
 * is payable now, would be cast on the opponent's turn, and makes at least as much power as this permanent has: casting the permanent now would leave
 * too little mana for it (Dauntless Bodyguard with two Plains and Raise the Alarm in hand), so the permanent waits and the mana goes to the instant.
 */
function strandsInstant(ctx: Ctx, card: ObjectId, c: Chars, tax: number): boolean {
  if (weighingLater || !isMyTurn(ctx)) return false;
  const units = manaUnits(ctx);
  const first = [...(c.manaCost ?? []), ...(tax > 0 ? [{ kind: 'generic', amount: tax } as ManaSymbol] : [])];
  const power = c.types.includes('Creature') ? ptNumbers(c).power ?? 0 : 0;
  weighingLater = true;
  try {
    for (const h of hand(ctx, ctx.me)) {
      if (h === card) continue;
      const hc = ctx.chars(h);
      if (!hc || !(hc.types.includes('Instant') || hasKeyword(hc, 'flash')) || hc.types.includes('Creature') || !hc.manaCost) continue;
      if (hc.manaValue <= c.manaValue + tax || castTax(ctx, h) > 0) continue;
      const p = programOf(spellAbilityOf(ctx.view.defs[ctx.view.objects[h]?.defId ?? ''], 0));
      const sum = p ? summarize(p) : undefined;
      if (!sum || sum.tokens <= 0 || sum.tokenPower < power || sum.uses.some((u) => u.kind === 'counter')) continue;
      if (!payable(units, hc.manaCost) || payableThen(units, first, [], hc.manaCost)) continue;
      if (scoreCast(ctx, h, 0, 'oppEnd') > 0) return true;
    }
  } finally { weighingLater = false; }
  return false;
}

/**
 * A board wipe of the bot's in hand that is worth casting now, that its mana pays for now, and that would kill this creature card once cast (Wrath of
 * God, Pyroclasm against a 2-toughness creature): the wipe goes first and the creature waits, so the bot's own spell does not destroy it (CR 701.8a,
 * 704.5g). The wipe is weighed on the board as it is, without the creature.
 */
function wipeComesFirst(ctx: Ctx, card: ObjectId, c: Chars, w: Window): boolean {
  const units = manaUnits(ctx);
  const toughness = ptNumbers(c).toughness ?? Infinity; // a "*" toughness is not known before the creature is on the battlefield: counted as surviving damage
  for (const h of hand(ctx, ctx.me)) {
    if (h === card) continue;
    const def = ctx.view.defs[ctx.view.objects[h]?.defId ?? ''];
    const hc = def ? faceChars(def, 0) : undefined;
    if (!def || !hc || hc.types.some((t) => PERMANENT.includes(t) || t === 'Land')) continue;
    const ab = spellAbilityOf(def, 0);
    if (!ab || ab.kind === 'manual') continue;
    const s = summarize(programOf(ab));
    const kills = s.sweeps.some((sw) => sweepReaches(ctx, card, sw, ctx.me) && (sw.kind === 'remove' || (sw.kind === 'destroy' ? !hasKeyword(c, 'indestructible')
      : sw.kind === 'shrink' ? toughness <= sw.damage : !hasKeyword(c, 'indestructible') && toughness <= sw.damage)));
    if (!kills) continue;
    if (!payable(units, [...(hc.manaCost ?? []), ...(castTax(ctx, h) > 0 ? [{ kind: 'generic' as const, amount: castTax(ctx, h) }] : [])])) continue;
    if (scoreCast(ctx, h, 0, w) > 0) return true;
  }
  return false;
}

/**
 * Two-player, the bot's board already far ahead: the opponent has no creature, the bot has three or more creatures from before this turn whose power
 * kills the opponent in three attacks, and it has put a creature onto the battlefield this turn already. A further creature without an enter ability is kept in hand, so one board wipe does not take
 * the whole hand with the board; unless it has haste, or the hand would be over seven at the cleanup step (CR 514.1).
 */
function farAheadAlready(ctx: Ctx, card: ObjectId, c: Chars): boolean {
  if (multi(ctx) || !isMyTurn(ctx) || hasKeyword(c, 'haste') || creatures(ctx, ctx.opp).length > 0) return false;
  if (hand(ctx, ctx.me).filter((h) => h !== card).length > 7) return false;
  const sick = (id: ObjectId): boolean => {
    const o = ctx.view.objects[id];
    const oc = ctx.chars(id);
    try { return !!o && !!oc && isSummoningSick(ctx.state, o, oc); } catch { return false; }
  };
  const mine = creatures(ctx, ctx.me);
  const ready = mine.filter((id) => !sick(id));
  const power = ready.reduce((n, id) => n + Math.max(0, pt(ctx, id).power), 0);
  return ready.length >= 3 && power * 3 >= life(ctx, ctx.opp) && mine.some(sick);
}

/**
 * Two-player, the bot clearly ahead on the battlefield (three or more creatures, more than the opponent has, with at least twice their power) against
 * an opponent who could answer the whole board with one spell (`couldSweep`): a further creature without an enter ability stays in hand once a
 * creature has entered this turn, and the last creature card in hand stays there too, so one board wipe does not take every creature the bot has (CR
 * 701.8a). Haste creatures still come down, and so does everything when the hand would be over seven at the cleanup step (CR 514.1).
 */
function aheadIntoSweeper(ctx: Ctx, card: ObjectId, c: Chars): boolean {
  if (hasKeyword(c, 'haste')) return false;
  return aheadIntoSweeperWith(ctx, card);
}

/** A spell whose only effect is creating the bot's own creature tokens (Dragon Fodder, Hordeling Outburst, Spectral Procession; CR 111.1). */
function onlyTokens(s: Summary): boolean {
  return s.tokens > 0 && s.uses.length === 0 && s.sweeps.length === 0 && s.losses.length === 0 && s.draws === 0 && s.oppDamage === 0 && s.sweepDamage === 0
    && s.lifeGain === 0 && !s.addsMana && (s.massBoosts ?? []).length === 0;
}

/** A card in hand that would add creatures to the bot's board: a creature card, or a spell that only makes creature tokens (`onlyTokens`). */
function addsCreatures(ctx: Ctx, id: ObjectId): boolean {
  const c = ctx.chars(id);
  if (!c || c.types.includes('Land')) return false;
  if (c.types.includes('Creature')) return true;
  if (c.types.some((t) => PERMANENT.includes(t))) return false;
  const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[id]?.defId ?? ''], 0);
  return ab !== undefined && ab.kind !== 'manual' && onlyTokens(summarize(programOf(ab)));
}

/**
 * The same caution as `aheadIntoSweeper` for a sorcery-speed spell that only makes creature tokens: the tokens are creatures one board wipe takes with
 * the rest (CR 111.1, 701.8a), so once a creature has entered this turn, or when no other creature card or token spell is left in hand, it waits.
 */
function tokensIntoSweeper(ctx: Ctx, card: ObjectId): boolean {
  return aheadIntoSweeperWith(ctx, card);
}

function aheadIntoSweeperWith(ctx: Ctx, card: ObjectId): boolean {
  if (multi(ctx) || !isMyTurn(ctx)) return false;
  const rest = hand(ctx, ctx.me).filter((h) => h !== card);
  if (rest.length > 7) return false;
  const mine = creatures(ctx, ctx.me);
  const theirs = creatures(ctx, ctx.opp);
  if (mine.length < 3 || mine.length <= theirs.length || boardPower(ctx, ctx.me) < 2 * Math.max(1, boardPower(ctx, ctx.opp))) return false;
  if (!couldSweep(ctx)) return false;
  const sick = (id: ObjectId): boolean => {
    const o = ctx.view.objects[id];
    const oc = ctx.chars(id);
    try { return !!o && !!oc && isSummoningSick(ctx.state, o, oc); } catch { return false; }
  };
  const moreCreatures = rest.some((h) => addsCreatures(ctx, h));
  return mine.some(sick) || !moreCreatures;
}

/**
 * What the bot may know of the opponent's answers to a whole board (CR 400.2: only cards it has seen): a creature sweep known in their hand, or one
 * they have already cast (in their graveyard or in exile) while they still hold a card; otherwise a white, black or red player (the colors shown by
 * their permanents, basic land types and used cards) holding four or more cards with three or more mana.
 */
function couldSweep(ctx: Ctx): boolean {
  const theirHand = hand(ctx, ctx.opp);
  const sweeps = (id: ObjectId): boolean => {
    const c = ctx.chars(id);
    const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
    if (!c || !def || !(c.types.includes('Sorcery') || c.types.includes('Instant'))) return false;
    const ab = spellAbilityOf(def, 0);
    if (!ab || ab.kind === 'manual') return false;
    const ws = summarize(programOf(ab)).sweeps;
    return ws.length > 0 && sweepsHitMine(ctx, ws, ctx.opp);
  };
  if (theirHand.some(sweeps)) return true;
  const used = [...(ctx.view.zones.graveyard[ctx.opp] ?? []), ...(ctx.view.zones.exile ?? []).filter((id) => ctx.view.objects[id]?.owner === ctx.opp)];
  if (theirHand.length > 0 && used.some(sweeps)) return true;
  if (theirHand.length < 4 || availableMana(ctx, ctx.opp) < 3) return false;
  const shown = new Set<string>();
  const BASIC: Record<string, string> = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' };
  for (const id of [...battlefield(ctx, ctx.opp), ...used]) {
    const oc = ctx.chars(id);
    if (!oc) continue;
    for (const col of oc.colors) shown.add(col);
    for (const t of oc.subtypes) if (BASIC[t]) shown.add(BASIC[t]!);
  }
  return ['W', 'B', 'R'].some((col) => shown.has(col));
}

/**
 * The life the bot pays for "As this enters, pay any amount of life" (CR 614.12a, 119.4; Minion of the Wastes, Phyrexian Processor): a third of its life,
 * as `chooseNumber` in answers.ts answers that prompt.
 */
function lifePaidAsEnters(ctx: Ctx): number {
  return Math.floor((ctx.view.players.find((p) => p.id === ctx.me)?.life ?? 0) / 3);
}

/** A permanent sized by the life paid as it enters, when the bot would pay none: a 0/0 that dies at once, or 0/0 tokens. */
function paysNothingAsEnters(ctx: Ctx, abilities: readonly AbilityDef[]): boolean {
  if (lifePaidAsEnters(ctx) > 0) return false;
  return abilities.some((ab) => ab.kind === 'static' && (ab as { effects?: readonly { s?: string; body?: { payLifeAny?: unknown } }[] }).effects?.some((e) => e.s === 'replace' && e.body?.payLifeAny !== undefined));
}

/**
 * A creature of toughness 0 or less whose "enters with N +1/+1 counters" counts nothing now (CR 614.1c, 122.6): Golgari Grave-Troll's "a +1/+1 counter
 * on it for each creature card in your graveyard" with no creature card there (an opponent's Rest in Peace, a graveyard just exiled). It would be put
 * into its owner's graveyard as it enters (CR 704.5f). False when a count can't be read.
 */
function entersAtZeroToughness(ctx: Ctx, c: Chars, abilities: readonly AbilityDef[]): boolean {
  if (!c.types.includes('Creature') || c.toughness === undefined) return false;
  const toughness = Number(c.toughness);
  if (!Number.isFinite(toughness) || toughness > 0) return false;
  let plus = 0;
  let read = false;
  for (const a of abilities) {
    if (a.kind !== 'static') continue;
    for (const e of a.effects) {
      const r = e as { s?: string; replaces?: { ev?: string; subject?: { self?: boolean }; to?: string }; body?: { b?: string; counters?: readonly { kind?: string; count?: unknown }[] } };
      if (r.s !== 'replace' || r.replaces?.ev !== 'zoneChange' || r.replaces.subject?.self !== true || r.replaces.to !== 'battlefield' || r.body?.b !== 'enters') continue;
      for (const k of r.body.counters ?? []) {
        if (k.kind !== '+1/+1') continue;
        const q = k.count as { q?: string; of?: Parameters<typeof countOf>[1] } | number | undefined;
        const n = typeof q === 'number' ? q : q?.q === 'count' && q.of !== undefined ? countOf(ctx, q.of) : undefined;
        if (n === undefined) return false;
        plus += n;
        read = true;
      }
    }
  }
  return read && toughness + plus <= 0;
}

/**
 * A 0/0 that may enter as a copy of a permanent (Clone, Phantasmal Image, Spark Double: CR 707.5, 614.1c) when no permanent on the battlefield is one it
 * could copy: it would enter as itself and be put into the graveyard at once (CR 704.5f). Not cast then.
 */
function copiesNothingAsEnters(ctx: Ctx, c: Chars, abilities: readonly AbilityDef[]): boolean {
  if (!c.types.includes('Creature') || Number(c.toughness ?? 0) > 0) return false;
  const filters: (ObjectFilter | undefined)[] = [];
  for (const ab of abilities) {
    if (ab.kind !== 'static') continue;
    for (const e of (ab as { effects?: readonly { s?: string; body?: { copy?: { of?: ObjectFilter } } }[] }).effects ?? []) {
      if (e.s === 'replace' && e.body?.copy !== undefined) filters.push(e.body.copy.of);
    }
  }
  if (filters.length === 0) return false;
  const all = ctx.view.players.flatMap((p) => battlefield(ctx, p.id));
  return !filters.some((f) => all.some((id) => matches(ctx, id, f)));
}

/**
 * "When this enters, ..." (CR 603.6a). `null` when a mandatory harmful trigger could only hit the bot's own things, the entering permanent itself
 * included (its targets are chosen once it is on the battlefield, CR 603.3d): the bot does not cast it now. An optional one ("you may") counts for
 * nothing then: the bot will decline it (answers.ts). `card`: the card being cast, the trigger's source, so a permanent with protection from its color
 * is no target (CR 702.16b).
 */
function etbScore(ctx: Ctx, c: Chars, abilities: readonly AbilityDef[], card: ObjectId | null = null): number | null {
  let n = 0;
  for (const a of abilities) {
    if (a.kind !== 'triggered' || !a.trigger.on.some((e) => (e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true) || unlocksThisDoor(e))) continue;
    const s = summarize(a.effect);
    for (const raw of s.uses) {
      const u = sizedByPower(ctx, s.uses, raw, card);
      const pick = bestPick(ctx, u, card);
      const hitsItself = u.polarity === 'harm' && canTargetItself(u.spec, c);
      if (!pick && !hitsItself) continue; // no legal target: the trigger is removed from the stack (CR 603.3d)
      if (pick && pick.targets.length === 0 && qty(u.spec.min) === 0) continue; // "up to one other target": the bot chooses none (CR 115.1, 601.2c)
      if (!pick && hitsItself && cantBlockThisTurn(a.effect)) continue; // "can't block this turn" on itself, in its own turn, costs nothing (Earthshaker Khenra)
      if (!pick || pick.score <= 0) {
        if (u.polarity === 'harm' && !u.optional) return null;
        continue;
      }
      n += Math.min(10, pick.score);
    }
    // its mass effects (CR 603.6a): a trigger that takes more from the bot's own board than from its opponents' (Sky Swallower gives an opponent every
    // other permanent the bot controls) is not cast into
    // a loss of its own inside its own "you may" (Keldon Raider's discard to draw) is declined when it does not pay off (CR 603.5): not a reason to keep the card
    // a loot or rummage ("draw two cards, then discard a card", "discard a card, then draw a card"; CR 701.9a, 121.1): the discards its own draws
    // make up for are no loss (`drawnFor`)
    const forced = { ...s, losses: drawnFor(ctx, s, programOf(a), card).filter((l) => !l.optional) };
    // "When this creature enters, sacrifice a creature" (Spined Fluke): the creature given up is weighed against the one that enters
    if (sacrificesOnlyItself(ctx, forced, card)) return null;
    const own = forced.losses.filter((l) => l.kind === 'sacrifice' && l.who === 'you' && card !== null && matches(ctx, card, l.filter));
    if (own.length > 0 && card !== null) {
      const lost = -massNet(ctx, { ...forced, sweeps: [], losses: own }, card);
      if (lost > 0 && value(ctx, card) - lost < SACRIFICE_MARGIN) return null;
      n -= Math.max(0, lost);
      forced.losses = forced.losses.filter((l) => !own.includes(l));
    }
    if (forced.sweeps.length + forced.losses.length > 0 && massNet(ctx, forced, card ?? undefined) < 0) return null;
    if (sacrificesOnlyItself(ctx, forced, card)) return null;
    // its draws would leave the library too thin (CR 121.4, 704.5b): the permanent is not cast now, evoked or not
    if (!safeToDraw(ctx, possibleDraws(s))) return null;
    // so would its mill of the bot's own library (Stitcher's Supplier, Satyr Wayfinder; CR 701.17a, 121.4): it is not cast into decking itself
    if (!safeToDraw(ctx, possibleDraws(s) + ownMill(a.effect))) return null;
    n += s.draws * 2 + s.tokens * 2 + s.lifeGain * 0.2 + graveyardReturns(ctx, programOf(a)) * 5; // "return all creature cards from your graveyard to the battlefield"
  }
  return n;
}

/** What the entering creature must be worth more than the creature its own enter trigger makes the bot sacrifice: about a card. */
const SACRIFICE_MARGIN = 3;

/**
 * The trigger's losses with the bot's own discards that its own draws make up for taken out (CR 121.1, 701.9a): "draw two cards, then discard a card"
 * (Overlord of the Floodpits) or "discard a card, then draw a card" (Fear of Missing Out) leaves the hand as big or bigger, a draw for each discard, so
 * only the discards beyond the draws are a loss. A discard before the draw with nothing in hand but lands while the bot has three lands or fewer on the
 * battlefield throws away a land it needs (CR 305.2): then it stays a loss.
 */
function drawnFor(ctx: Ctx, s: ReturnType<typeof summarize>, program: ReturnType<typeof programOf>, card: ObjectId | null): ReturnType<typeof summarize>['losses'] {
  let draws = Math.max(0, s.draws - s.mayDraws);
  if (draws === 0) return s.losses;
  const steps = program?.steps ?? [];
  const firstDraw = steps.findIndex((st) => st.op === 'draw');
  const firstDiscard = steps.findIndex((st) => st.op === 'discard');
  if (firstDiscard >= 0 && (firstDraw < 0 || firstDiscard < firstDraw)) {
    const rest = hand(ctx, ctx.me).filter((id) => id !== card);
    const lands = battlefield(ctx, ctx.me).filter((id) => ctx.chars(id)?.types.includes('Land')).length;
    if (rest.length > 0 && rest.every((id) => ctx.chars(id)?.types.includes('Land')) && lands <= 3) return s.losses;
  }
  const out: ReturnType<typeof summarize>['losses'] = [];
  for (const l of s.losses) {
    if (l.kind !== 'discard' || l.who !== 'you' || l.optional || !Number.isFinite(l.count)) { out.push(l); continue; }
    const covered = Math.min(l.count, draws);
    draws -= covered;
    if (l.count > covered) out.push({ ...l, count: l.count - covered });
  }
  return out;
}

/**
 * The cards a program surely takes from the top of its controller's own library into the graveyard: "mill N cards" (CR 701.17a) and "reveal / look at
 * the top N cards ... put the rest into your graveyard" (counted whole: the one card it may keep leaves the library too). A "you may" one is not counted.
 */
function ownMill(p: EffectProgram | undefined): number {
  let n = 0;
  const steps = p?.steps ?? [];
  for (const st of steps) {
    const x = st as { op: string; who?: { ref?: string }; count?: unknown; what?: { ref?: string; player?: { ref?: string }; count?: unknown }; as?: string };
    if (x.op === 'mill' && x.who?.ref === 'you' && typeof x.count === 'number') n += x.count;
    if ((x.op === 'reveal' || x.op === 'look') && x.what?.ref === 'topCards' && x.what.player?.ref === 'you' && typeof x.what.count === 'number' && x.as !== undefined
      && steps.some((m) => m.op === 'move' && m.to.zone === 'graveyard' && JSON.stringify(m.what).includes(`"name":"${x.as}"`))) n += x.what.count;
  }
  return n;
}

/**
 * An enter trigger whose target is an untapped creature of the opponent's that it removes (destroys, exiles, bounces, taps, or deals lethal damage to) and
 * that could block one of the bot's attackers (Shriekmaw, Flametongue Kavu): cast before combat, the attack goes past it (CR 505.1, 509.1a). Also one
 * that exiles that creature until the next end step (Flickerwisp), or blinks the bot's own permanent whose "enters" ability does so (Felidar Guardian
 * blinking Ravenous Chupacabra; `depth` 1 is that permanent's own abilities, read once).
 */
function clearsBlocker(ctx: Ctx, abilities: readonly AbilityDef[], card: ObjectId | null, depth = 0): boolean {
  // a permanent blinked comes back a new object, summoning sick (CR 400.7, 302.6): it is not one of the attackers
  const attackers = creatures(ctx, ctx.me).filter((id) => canTapToAttack(ctx, id) && !(depth > 0 && id === card));
  for (const a of abilities) {
    if (a.kind !== 'triggered' || !a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true)) continue;
    if (afterAttacking(a)) continue; // Raid: it does nothing before the attack (CR 603.4)
    const cantBlock = stopsBlocking(a.effect);
    for (const u of summarize(a.effect).uses) {
      if (u.keywords?.includes('blink') && depth === 0) {
        // "exile another target permanent, return it at the next end step" (Flickerwisp): an opponent's blocker gone for the attack (CR 603.7a); a blink
        // of the bot's own permanent (Felidar Guardian) whose "enters" ability then removes a blocker (Ravenous Chupacabra, CR 603.6a)
        const pick = bestPick(ctx, u, card);
        if (!pick || pick.score <= 0) continue;
        for (const t of pick.targets) {
          if (t.kind !== 'object') continue;
          if (controller(ctx, t.id) === ctx.me) { if (clearsBlocker(ctx, (ctx.chars(t.id)?.abilities ?? []).map((x) => x.def), t.id, 1)) return true; }
          else if (u.keywords.includes('blink:delayed') && creatures(ctx, controller(ctx, t.id) ?? '').includes(t.id) && !ctx.view.objects[t.id]?.tapped
            && attackers.some((x) => couldBlock(ctx, t.id, x))) return true;
        }
        continue;
      }
      if (u.polarity !== 'harm' || !(['destroy', 'exile', 'bounce', 'tap', 'damage'].includes(u.kind) || (u.kind === 'restrict' && cantBlock))) continue;
      const pick = bestPick(ctx, u, card);
      if (!pick || pick.score <= 0) continue;
      if (pick.targets.some((t) => t.kind === 'object' && controller(ctx, t.id) !== ctx.me && creatures(ctx, controller(ctx, t.id) ?? '').includes(t.id)
        && !ctx.view.objects[t.id]?.tapped && (u.kind !== 'damage' || u.amount >= lethalDamage(ctx, t.id)) && attackers.some((x) => couldBlock(ctx, t.id, x)))) return true;
    }
  }
  return false;
}

/** The effect has "target creature can't block this turn" in it (Goblin Shortcutter; CR 509.1a). */
function stopsBlocking(program: unknown): boolean {
  const walk = (x: unknown): boolean => {
    if (Array.isArray(x)) return x.some(walk);
    if (!x || typeof x !== 'object') return false;
    const r = x as { s?: string; mode?: string; action?: string; subject?: { ref?: string } };
    if (r.s === 'restrict' && r.mode === 'cant' && r.action === 'block' && r.subject?.ref === 'target') return true;
    return Object.values(x).some(walk);
  };
  return walk(program);
}

/** "When ~ enters, if you attacked this turn, ..." (Raid; CR 603.4): before the bot's attack the trigger does nothing. */
function afterAttacking(a: Extract<AbilityDef, { kind: 'triggered' }>): boolean {
  const c = (a as { interveningIf?: { cond?: string; event?: { ev?: string } } }).interveningIf;
  return c?.cond === 'happened' && c.event?.ev === 'attacks';
}

/**
 * A creature worth casting before combat although it can't attack itself (CR 505.1): one that makes the attack bigger ("Other creatures you control get
 * +1/+1", Benalish Marshal; CR 613.4c), or one that pays off spells the bot can still cast this turn: a cost reduction for them (Goblin Electromancer,
 * CR 601.2f) or a trigger on casting them that leaves something behind (Young Pyromancer, Archmage Emeritus; CR 603.2), or a "whenever you gain life"
 * trigger that a lifelink attacker sets off. A pump to itself (prowess) is no reason: the creature can't attack this turn anyway.
 */
function helpsBeforeCombat(ctx: Ctx, c: Chars, abilities: readonly AbilityDef[], card: ObjectId | null): boolean {
  const mana = availableMana(ctx, ctx.me) - c.manaValue;
  const spells = (types: readonly string[] | undefined, less: number): boolean => hand(ctx, ctx.me).some((id) => {
    const h = id === card ? null : ctx.chars(id);
    if (!h || h.types.includes('Land') || (types && types.length > 0 && !h.types.some((t) => types.includes(t)))) return false;
    return Math.max(0, h.manaValue - less) <= mana;
  });
  // a landfall ability ("Whenever a land you control enters", Ruin Crab) with the land drop still to come and a land in hand: cast after combat, the land
  // would be down already and its entering would not trigger it (CR 603.2, 305.2)
  if (abilities.some(landfallTrigger) && (ctx.state.players.find((p) => p.id === ctx.me)?.landsPlayedThisTurn ?? 1) === 0
    && hand(ctx, ctx.me).some((h) => h !== card && ctx.chars(h)?.types.includes('Land') === true)) return true;
  if (countersBeforeCombat(ctx, abilities, card)) return true;
  // a booster (Corpsejack Menace) ahead of a play in hand it makes bigger (boosters.ts)
  if (boostedPlays(ctx, card, c, abilities, 'myMain1', (h) => scoreCast(ctx, h, 0, 'myMain1')).length > 0) return true;
  for (const a of abilities) {
    if (a.kind === 'static') {
      for (const e of (a as unknown as { effects?: readonly Record<string, unknown>[] }).effects ?? []) {
        if (e.s === 'continuous' && pumpsAttack(ctx, e)) return true;
        const applies = e.applies as { caster?: string; spells?: { types?: string[] } } | undefined;
        const change = e.change as { kind?: string; generic?: number } | undefined;
        if (e.s === 'costMod' && applies?.caster === 'you' && change?.kind === 'reduce' && spells(applies.spells?.types, change.generic ?? 0)) return true;
      }
    }
    if (a.kind !== 'triggered') continue;
    // "Whenever you gain life" (Vito, Thorn of the Dusk Rose; Voice of the Blessed): a lifelink creature of the bot's that attacks now gains it life
    // with its combat damage (CR 702.15b, 510.2), which the trigger sees only once its permanent is on the battlefield (CR 603.2)
    if (a.trigger.on.some((e) => { const r = e as { ev?: string; change?: string; player?: string }; return r.ev === 'life' && r.change === 'gain' && r.player === 'you'; })
      && !gainsNoLife(ctx) && creatures(ctx, ctx.me).some((id) => id !== card && canTapToAttack(ctx, id) && kw(ctx, id, 'lifelink') && pt(ctx, id).power > 0 && safeAttack(ctx, fighter(ctx, id)))) return true;
    // "When this enters, creatures you control get +1/+1 until end of turn" (Inspiring Captain) or "target creature gets +2/+0 and gains first strike
    // until end of turn" (Cavalry Drillmaster): the boost ends at the cleanup step (CR 514.2), so after combat it does nothing for the attack
    if (a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true) && !afterAttacking(a)) {
      const s = summarize(a.effect);
      if ((s.massBoosts ?? []).some((b) => b.power > 0 && b.filter.controller === 'you' && (b.filter.types ?? ['Creature']).includes('Creature'))) return true;
      if (s.uses.some((u) => u.kind === 'pump' && u.polarity === 'help' && (u.power > 0 || (u.keywords ?? []).length > 0)
        && (bestPick(ctx, u, card)?.targets ?? []).some((t) => t.kind === 'object' && t.id !== card && canTapToAttack(ctx, t.id)))) return true;
    }
    for (const e of a.trigger.on as readonly { ev: string; player?: string; spell?: { types?: string[] } }[]) {
      if (e.ev !== 'cast' || e.player !== 'you') continue;
      const s = summarize(a.effect);
      if (s.draws + s.tokens + s.uses.length + s.oppDamage > 0 && spells(e.spell?.types, 0)) return true;
    }
  }
  return false;
}

/**
 * +1/+1 counters that the creature card's entering puts on the bot's creatures that can attack now (CR 122.1a, 603.2): its own "When ~ enters, put a
 * +1/+1 counter on each other Human you control" (Thalia's Lieutenant), or a permanent's "Whenever another Human you control enters, put a +1/+1 counter
 * on ~" (Champion of the Parish). The counters stay, so casting the card first makes this turn's attack bigger as well.
 */
function countersBeforeCombat(ctx: Ctx, abilities: readonly AbilityDef[], card: ObjectId | null): boolean {
  const ready = creatures(ctx, ctx.me).filter((id) => id !== card && canTapToAttack(ctx, id));
  if (ready.length === 0) return false;
  type Put = { op: string; kind?: string; on?: { ref?: string; filter?: ObjectFilter } };
  const plus = (steps: readonly unknown[], on: (o: NonNullable<Put['on']>) => boolean): boolean =>
    (steps as readonly Put[]).some((st) => st.op === 'putCounters' && st.kind === '+1/+1' && st.on !== undefined && on(st.on));
  for (const a of abilities) {
    if (a.kind !== 'triggered' || afterAttacking(a) || !a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true)) continue;
    if (plus(a.effect.steps, (o) => o.ref === 'each' && o.filter?.controller === 'you' && ready.some((id) => matches(ctx, id, o.filter)))) return true;
  }
  if (card === null) return false;
  return ready.some((id) => (ctx.chars(id)?.abilities ?? []).some(({ def: a }) => a.kind === 'triggered' && a.interveningIf === undefined
    && a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject !== undefined && e.subject.self !== true
      && (e.subject as ObjectFilter).controller === 'you' && matches(ctx, card, e.subject as ObjectFilter))
    && plus(a.effect.steps, (o) => o.ref === 'self')));
}

/** The card is cast "as though it had flash" with a price: cast at a time a sorcery couldn't be cast, its controller sacrifices it at the next cleanup step (Necromancy; CR 601.3b). */
function flashSacrificesIt(ctx: Ctx, id: ObjectId): boolean {
  return (ctx.chars(id)?.abilities ?? []).some(({ def }) => def.kind === 'static' && def.effects.some((e) => {
    const x = e as { s?: string; action?: string; offTimingSacrifice?: boolean };
    return x.s === 'permit' && x.action === 'haveFlash' && x.offTimingSacrifice === true;
  }));
}

/** The abilities give haste to a creature card in the bot's hand once they are on the battlefield ("Creatures you control have haste", Fervor; CR 702.10b). */
function givesHandHaste(ctx: Ctx, abilities: readonly AbilityDef[], card: ObjectId): boolean {
  return hand(ctx, ctx.me).some((h) => h !== card && ctx.chars(h)?.types.includes('Creature') === true && !hasKeyword(ctx.chars(h)!, 'haste') && abilities.some((a) => a.kind === 'static' && a.effects.some((e) => {
    const x = e as { s?: string; affects?: { ref?: string; filter?: ObjectFilter }; mods?: { add?: { keyword?: string }[] }[] };
    return x.s === 'continuous' && x.affects?.ref === 'each' && x.affects.filter?.controller === 'you' && x.affects.filter.other !== true
      && (x.mods ?? []).some((m) => m.add?.some((k) => k.keyword === 'haste')) && matches(ctx, h, x.affects.filter);
  })));
}

/** A permanent of the bot's gives the creature card haste once it is on the battlefield ("Creatures you control have haste", Fervor; CR 702.10b). */
function boardGivesHaste(ctx: Ctx, card: ObjectId | null): boolean {
  if (card === null) return false;
  return battlefield(ctx, ctx.me).some((id) => id !== card && (ctx.chars(id)?.abilities ?? []).some(({ def: a }) => a.kind === 'static' && a.effects.some((e) => {
    const x = e as { s?: string; affects?: { ref?: string; filter?: ObjectFilter }; mods?: { add?: { keyword?: string }[] }[] };
    return x.s === 'continuous' && x.affects?.ref === 'each' && x.affects.filter?.controller === 'you' && x.affects.filter.other !== true
      && (x.mods ?? []).some((m) => m.add?.some((k) => k.keyword === 'haste')) && matches(ctx, card, x.affects.filter);
  })));
}

/**
 * A static "get +N/+0 or more" or "have haste" for creatures that includes some of the bot's (CR 613.4c, 702.10b): "Other creatures you control"
 * (Benalish Marshal), "Other Elf creatures you control" (Elvish Archdruid), or a creature type with no controller, which also pumps the opponent's
 * creatures of that type ("Other Goblins", Goblin King; "Other Merfolk", Lord of Atlantis; CR 105.4). It helps the attack when a bot creature it reaches can
 * attack (a pump) or could attack but for summoning sickness (haste), and, without a controller, the bot has more of them than the opponents.
 */
function pumpsAttack(ctx: Ctx, e: Record<string, unknown>): boolean {
  const affects = e.affects as { ref?: string; filter?: ObjectFilter } | undefined;
  const f = affects?.filter;
  if (affects?.ref !== 'each' || !f || (f.controller !== undefined && f.controller !== 'you') || (f.types && !f.types.includes('Creature'))) return false;
  const mods = e.mods as { power?: number; add?: { keyword?: string }[] }[] | undefined;
  const pump = mods?.some((m) => (m.power ?? 0) > 0) ?? false;
  const haste = mods?.some((m) => m.add?.some((k) => k.keyword === 'haste')) ?? false;
  const mine = creatures(ctx, ctx.me).filter((id) => matches(ctx, id, f));
  const helped = mine.filter((id) => (pump && canTapToAttack(ctx, id)) || (haste && !ctx.view.objects[id]?.tapped && !canTapToAttack(ctx, id)));
  if (helped.length === 0) return false;
  if (f.controller === 'you') return true;
  const theirs = ctx.opps.reduce((n, p) => n + creatures(ctx, p).filter((id) => matches(ctx, id, f)).length, 0);
  return mine.length > theirs;
}

/**
 * An enter trigger that makes the bot sacrifice ("each player sacrifices a creature of their choice", Fleshbag Marauder) where the permanent itself is
 * the bot's least valuable one that fits and no opponent loses anything to it: it is sacrificed for nothing (CR 603.6a, 701.21a). Otherwise `massNet`
 * weighs the trade, the permanent itself counted among the bot's choices.
 */
function sacrificesOnlyItself(ctx: Ctx, s: ReturnType<typeof summarize>, card: ObjectId | null): boolean {
  if (card === null) return false;
  return s.losses.some((l) => l.kind === 'sacrifice' && l.who !== 'opponents' && matches(ctx, card, l.filter)
    && battlefield(ctx, ctx.me).every((id) => !matches(ctx, id, l.filter) || value(ctx, id) >= value(ctx, card))
    && (l.who === 'you' || ctx.opps.every((p) => !battlefield(ctx, p).some((id) => matches(ctx, id, l.filter)))));
}

/**
 * A flash creature whose enter trigger counters a spell ("counter target spell with mana value X or less", Spellstutter Sprite, CR 702.8a, 701.6a):
 * undefined when it has none; otherwise whether that counter has a spell worth countering now (CR 603.3d: with none the trigger does nothing).
 */
function countersOnEnter(ctx: Ctx, abilities: readonly AbilityDef[], card: ObjectId | null): boolean | undefined {
  let found: boolean | undefined;
  for (const a of abilities) {
    if (a.kind !== 'triggered' || !a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true)) continue;
    for (const u of summarize(a.effect).uses) {
      if (u.kind !== 'counter') continue;
      const pick = bestPick(ctx, u, card);
      found = found === true || (pick !== null && pick.score > 0 && counterLimitMet(ctx, u.spec, card));
    }
  }
  return found;
}

/**
 * A flash creature whose enter triggers all target and none has a target worth it now (Restoration Angel with no other non-Angel creature, Snapcaster Mage
 * with no instant or sorcery card in the graveyard; CR 603.3d: the trigger is removed from the stack): kept for the opponent's turn, where it may have one.
 */
function enterTargetsNothing(ctx: Ctx, abilities: readonly AbilityDef[], card: ObjectId | null): boolean {
  let targeted = false;
  for (const a of abilities) {
    if (a.kind !== 'triggered' || !a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true)) continue;
    const s = summarize(a.effect);
    // an untargeted part does something by itself
    if (s.uses.length === 0 || a.effect.targets.length === 0 || s.draws + s.tokens + s.lifeGain + s.oppDamage + s.sweeps.length + s.losses.length > 0) return false;
    for (const u of s.uses) {
      const pick = bestPick(ctx, u, card);
      if (pick !== null && pick.score > 0) return false;
      targeted = true;
    }
  }
  return targeted;
}

/**
 * A noncreature permanent whose only abilities are activated ones with no {T} or {Q} in the cost and no limit on how often they are activated (Goblin
 * Bombardment, Greed): a copy of one the bot already controls adds no activation it could not make with the first (CR 602.1, 602.5b).
 */
function copyAddsNothing(ctx: Ctx, c: Chars, abilities: readonly AbilityDef[]): boolean {
  // an ability that uses up the source (sacrifice or exile it as a cost) or acts on it (it becomes a creature) is one more use per copy
  const usesSource = (a: Activated): boolean => (a.cost.other ?? []).some((p) => (p as { self?: boolean }).self === true)
    || /"ref":"self"/.test(JSON.stringify(a.effect?.steps ?? [], (k, v: unknown) => (k === 'source' ? undefined : v)));
  if (abilities.length === 0 || !abilities.every((a) => a.kind === 'activated' && !a.isMana && !a.isLoyalty && !a.cost.tap && !a.cost.untap && a.limit === undefined && !usesSource(a))) return false;
  return battlefield(ctx, ctx.me).some((id) => ctx.chars(id)?.name === c.name);
}

/**
 * Every ability is a "when ~ enters" or "when ~ leaves the battlefield" trigger (CR 603.6a, 603.6c), or the cost of keeping it (`keepOrSacrifice`):
 * nothing else for the permanent to do. Abilities that only work while the card is being cast do nothing on the battlefield and are left out:
 * flash (CR 702.8a) and a reduction of its own cost (Leyline Binding's "costs {1} less to cast for each basic land type among lands you control", CR 601.2f).
 */
function onlyEnterTargets(abilities: readonly AbilityDef[]): boolean {
  const enterOrLeave = (a: AbilityDef): boolean => a.kind === 'triggered'
    && a.trigger.on.every((e) => e.ev === 'zoneChange' && e.subject?.self === true && (e.to === 'battlefield' || e.from === 'battlefield'));
  // abilities that do nothing on the battlefield without an exiled card: a keyword used only while casting (Cast Out's flash and cycling, Conclave Tribunal's
  // convoke, CR 702.8a, 702.29a, 702.51a) and a static ability about the exiled card ("Your opponents can't cast spells with the same name as the exiled
  // card", Ixalan's Binding, CR 607.2a)
  const idle = (a: AbilityDef): boolean => (a.kind === 'keyword' && (CAST_ONLY_KEYWORDS.has(a.keyword) || /^flash$/i.test(a.keyword))) || (a.kind === 'static' && refersToLinked(a))
    || (a.kind === 'static' && a.effects.length > 0 && a.effects.every((e) => { const r = e as { s?: string; applies?: { self?: boolean } }; return r.s === 'costMod' && r.applies?.self === true; }));
  return abilities.some(enterOrLeave) && abilities.every((a) => enterOrLeave(a) || idle(a) || keepOrSacrifice(a));
}

/** "At the beginning of your first main phase, sacrifice this enchantment unless you pay {E}." (Static Prison): only an upkeep cost of keeping it (CR 118.12). */
function keepOrSacrifice(a: AbilityDef): boolean {
  if (a.kind !== 'triggered' || !a.trigger.on.every((e) => e.ev === 'step')) return false;
  const steps = a.effect.steps as readonly { op: string; else?: readonly { op: string; what?: { ref?: string } }[] }[];
  return steps.length === 1 && steps[0]!.op === 'pay' && (steps[0]!.else ?? []).length === 1 && steps[0]!.else![0]!.op === 'sacrifice' && steps[0]!.else![0]!.what?.ref === 'self';
}

const CAST_ONLY_KEYWORDS = new Set(['flash', 'convoke', 'cycling', 'improvise', 'delve', 'affinity']);

/** Whether a part of an ability definition reads a linked object ({ ref: 'linked' }, CR 607.2a). */
function refersToLinked(x: unknown): boolean {
  if (Array.isArray(x)) return x.some(refersToLinked);
  if (x === null || typeof x !== 'object') return false;
  if ((x as { ref?: unknown }).ref === 'linked') return true;
  return Object.values(x).some(refersToLinked);
}

/**
 * A flash creature with an enter trigger that targets and has a target worth it now (Snapcaster Mage with a spell in the graveyard): cast in its own main
 * phase. A tap that lasts only until its controller's next untap step (Pestermite, CR 502.3) does something in the bot's main phase only when it taps a
 * blocker before the attack (`clearsBlocker`, w 'myMain1'); otherwise the creature waits for the opponent's turn, where the same tap can stop an attacker
 * or keep a land from paying for a spell (CR 702.8a). A power-only cut waits the same way.
 */
function enterTargetsWorth(ctx: Ctx, abilities: readonly AbilityDef[], card: ObjectId | null, w: Window): boolean {
  const tapCounts = w === 'myMain1' && clearsBlocker(ctx, abilities, card);
  return abilities.some((a) => a.kind === 'triggered' && a.effect.targets.length > 0 && a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true)
    && summarize(a.effect).uses.some((u) => {
      if (u.kind === 'tap' && u.polarity === 'harm' && !u.holds && !tapCounts) return false;
      // a power-only cut ("gets -2/-0 until end of turn", Faerie Duelist) kills nothing and matters only in combat (CR 510.1): on the opponent's turn
      if (u.kind === 'debuff' && u.polarity === 'harm' && u.amount >= 0) return false;
      const pick = bestPick(ctx, u, card); return pick !== null && pick.score > 0;
    }));
}

/**
 * A counter target's mana value limit read as the trigger will read it, once the permanent is on the battlefield ("mana value X or less, where X is the
 * number of Faeries you control" counts the entering Faerie, CR 603.3d, 608.2h): whether an opponent's spell on the stack is within it. True when the
 * spec has no counted limit.
 */
function counterLimitMet(ctx: Ctx, spec: TargetSpec, card: ObjectId | null): boolean {
  const mv = spec.kind === 'spell' || spec.kind === 'object' ? (spec.filter as { manaValue?: { op: string; value: unknown } } | undefined)?.manaValue : undefined;
  if (!mv || typeof mv.value === 'number') return true;
  const q = mv.value as { q?: string; of?: { ref?: string; filter?: ObjectFilter } };
  let limit = qty(q as never);
  if (q.q === 'count' && q.of?.ref === 'each' && card !== null && matches(ctx, card, q.of.filter)) limit += 1;
  const within = (n: number): boolean => (mv.op === '<=' ? n <= limit : mv.op === '<' ? n < limit : mv.op === '>=' ? n >= limit : mv.op === '>' ? n > limit : n === limit);
  return ctx.view.zones.stack.some((id) => controller(ctx, id) !== ctx.me && ctx.view.objects[id]?.stack?.kind === 'spell' && within(ctx.chars(id)?.manaValue ?? Infinity));
}

/** Whether a target spec of the permanent's own trigger can name the permanent itself (no "another", CR 115.1d; a type it has). */
/** An effect that only says its target can't block until end of turn (CR 509.1b, 514.2): nothing lost when it lands on the bot's own creature. */
function cantBlockThisTurn(program: Activated['effect']): boolean {
  const steps = (program?.steps ?? []) as readonly { op: string; duration?: { d?: string }; effects?: readonly { s?: string; mode?: string; action?: string }[] }[];
  return steps.length > 0 && steps.every((st) => st.op === 'effect' && st.duration?.d === 'endOfTurn' && (st.effects ?? []).length > 0
    && (st.effects ?? []).every((e) => e.s === 'restrict' && e.mode === 'cant' && e.action === 'block'));
}

function canTargetItself(spec: TargetSpec, c: Chars): boolean {
  if (spec.kind === 'anyTarget') return c.types.some((t) => t === 'Creature' || t === 'Planeswalker' || t === 'Battle');
  if (spec.kind !== 'object') return false;
  const f = spec.filter;
  if (f?.other || f?.controller === 'opponent') return false;
  const zone = f?.zone;
  if (zone !== undefined && zone !== 'battlefield' && !(Array.isArray(zone) && zone.includes('battlefield'))) return false;
  return !f?.types || f.types.some((t) => c.types.includes(t as never));
}

/**
 * Holding a counterspell (CR 701.6) while the opponent still has cards: keep its mana open once the bot has a board. At low life, where one burn spell ends
 * the game (CR 704.5a), always: the opponent's next draw may be that spell. Only a counterspell the bot's mana can pay for now, colors included (CR 601.2g-h):
 * mana kept open for one it can't cast is wasted. `tax`: CR 903.8.
 */
/**
 * A flash creature cast in the opponent's declare attackers step that can't block and kill any creature attacking the bot (Spectral Sailor against
 * Grizzly Bears) does nothing there that it would not do at their end step (CR 702.8a, 513.1), while its mana is what a held counterspell needs for a
 * spell the opponent may still cast in their second main phase (CR 505.1): it waits, and the counterspell keeps its mana.
 */
function attackFlashStrandsCounter(ctx: Ctx, c: Chars, w: Window, tax: number): boolean {
  if (w !== 'oppAttack' || ctx.opps.every((p) => (ctx.view.zones.hand[p] ?? []).length === 0)) return false;
  const power = Math.max(0, ptNumbers(c).power ?? 0);
  const reaches = hasKeyword(c, 'flying') || hasKeyword(c, 'reach');
  const killsOne = (ctx.view.combat?.attackers ?? []).some((a) => a.defendingPlayer === ctx.me && power > 0 && (reaches || !kw(ctx, a.id, 'flying'))
    && (hasKeyword(c, 'deathtouch') || power >= lethalDamage(ctx, a.id)));
  if (killsOne) return false;
  const reserve = heldCounterCost(ctx);
  return reserve !== Infinity && availableMana(ctx, ctx.me) - c.manaValue - tax < reserve;
}

/** The smallest mana value among the counterspells in the bot's hand its mana can pay now (CR 601.2g-h; X counts as 0), or Infinity. */
function heldCounterCost(ctx: Ctx): number {
  let reserve = Infinity;
  const units = manaUnits(ctx);
  for (const h of hand(ctx, ctx.me)) {
    const hc = ctx.chars(h);
    if (!hc) continue;
    const p = programOf(spellAbilityOf(ctx.view.defs[ctx.view.objects[h]?.defId ?? ''], 0));
    if (p && summarize(p).uses.some((u) => u.kind === 'counter') && payable(units, (hc.manaCost ?? []).filter((m) => m.kind !== 'variable'))) reserve = Math.min(reserve, hc.manaValue);
  }
  return reserve;
}

function reserveForCounter(ctx: Ctx, c: Chars, tax = 0): boolean {
  // (not when the opponent's creatures alone are lethal on their next attack: the permanent may be what stops them)
  const low = life(ctx, ctx.me) <= LOW_LIFE_COUNTER && (multi(ctx) ? ctx.opps : [ctx.opp]).every((p) => boardPower(ctx, p) < life(ctx, ctx.me));
  if (!low && creatures(ctx, ctx.me).length < 2) return false;
  // M12-6 (A10): with several opponents, while any of them still has cards
  if (!low && (multi(ctx) ? ctx.opps.every((p) => (ctx.view.zones.hand[p] ?? []).length < 2) : (ctx.view.zones.hand[ctx.opp] ?? []).length < 2)) return false;
  let reserve = Infinity;
  const units = manaUnits(ctx);
  for (const h of hand(ctx, ctx.me)) {
    const hc = ctx.chars(h);
    if (!hc) continue;
    const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[h]?.defId ?? ''], 0);
    const p = programOf(ab);
    // (only a counterspell its mana can pay: Cancel's {U}{U} with one blue source is no reason to hold back, CR 601.2g-h; X counts as 0)
    if (p && summarize(p).uses.some((u) => u.kind === 'counter') && payable(units, (hc.manaCost ?? []).filter((m) => m.kind !== 'variable'))) reserve = Math.min(reserve, hc.manaValue);
  }
  return reserve !== Infinity && availableMana(ctx, ctx.me) - c.manaValue - tax < reserve;
}

/**
 * The bot's land a mana Aura (`manaAura`: Wild Growth, Utopia Sprawl) goes on, among `among` (the legal targets) or all its lands fitting `filter`: an
 * untapped one first, whose extra mana is there this turn (CR 605.1b), then the one with the fewest Auras already on it.
 */
export function manaAuraLand(ctx: Ctx, filter: ObjectFilter | undefined, among?: readonly ObjectId[]): ObjectId | undefined {
  const auras = (id: ObjectId): number => Object.values(ctx.view.objects).filter((o) => o.zone === 'battlefield' && o.attachedTo === id).length;
  const lands = (among ?? battlefield(ctx, ctx.me, 'Land')).filter((id) => controller(ctx, id) === ctx.me && (ctx.chars(id)?.types.includes('Land') ?? false) && (filter === undefined || matches(ctx, id, filter)));
  return lands.sort((a, b) => Number(ctx.view.objects[a]?.tapped ?? false) - Number(ctx.view.objects[b]?.tapped ?? false) || auras(a) - auras(b))[0];
}

/**
 * The filters of the spells or permanents whose cast or arrival sets off a trigger of these abilities that leaves the bot something (a card, a token, life,
 * a counter): "Whenever you cast an enchantment spell, draw a card" (Argothian Enchantress, Sigil of the Empty Throne; CR 603.2) and constellation,
 * "Whenever an enchantment you control enters" (Eidolon of Blossoms, Setessan Champion; CR 603.6a). A zone filter is marked `permanent`.
 */
function payoffFilters(abilities: readonly AbilityDef[]): { f: Record<string, unknown>; permanent: boolean }[] {
  const out: { f: Record<string, unknown>; permanent: boolean }[] = [];
  for (const a of abilities) {
    if (a.kind !== 'triggered' || (a as { interveningIf?: unknown }).interveningIf !== undefined) continue;
    const s = summarize(a.effect);
    if (s.losses.length > 0 || s.lifeGain + s.draws + s.tokens === 0 && !JSON.stringify(a.effect ?? null).includes('"op":"putCounters"')) continue;
    for (const e of a.trigger.on as readonly { ev?: string; player?: string; spell?: Record<string, unknown>; to?: string; from?: unknown; subject?: Record<string, unknown> }[]) {
      if (e.ev === 'cast' && e.player === 'you') out.push({ f: e.spell ?? {}, permanent: false });
      else if (e.ev === 'zoneChange' && e.to === 'battlefield' && e.from === undefined && e.subject && e.subject.self !== true && e.subject.controller === 'you') out.push({ f: e.subject, permanent: true });
    }
  }
  return out;
}

/** Whether casting the card `c` sets off a payoff of `abilities` (`payoffFilters`). */
function setsOff(abilities: readonly AbilityDef[], c: Chars): boolean {
  return payoffFilters(abilities).some(({ f, permanent }) => (!permanent || c.types.some((t) => PERMANENT.includes(t))) && fitsSimple(c, f));
}

/**
 * The cards the bot draws from its own triggers when it casts the card `c` and that card enters: "Whenever you cast an enchantment spell, draw a card"
 * (Argothian Enchantress) and constellation (Eidolon of Blossoms, also its own arrival) on its permanents (CR 603.2, 603.6a). The card's other enter
 * triggers are weighed with it (`etbScore`).
 */
function triggeredDraws(ctx: Ctx, card: ObjectId, c: Chars): number {
  const permanent = c.types.some((t) => PERMANENT.includes(t));
  let n = 0;
  const add = (abilities: readonly AbilityDef[], own: boolean): void => {
    for (const a of abilities) {
      if (a.kind !== 'triggered' || (a as { interveningIf?: unknown }).interveningIf !== undefined) continue;
      const draws = ownDraws(summarize(a.effect));
      if (draws <= 0) continue;
      for (const e of a.trigger.on as readonly { ev?: string; player?: string; spell?: Record<string, unknown>; to?: string; from?: unknown; subject?: Record<string, unknown> }[]) {
        if (!own && e.ev === 'cast' && e.player === 'you' && fitsSimple(c, e.spell)) n += draws;
        else if (permanent && e.ev === 'zoneChange' && e.to === 'battlefield' && e.from === undefined && e.subject && e.subject.self !== true && (e.subject.controller === 'you' || own) && fitsSimple(c, e.subject)) n += draws;
      }
    }
  };
  for (const id of battlefield(ctx, ctx.me)) if (id !== card) add((ctx.chars(id)?.abilities ?? []).map((a) => a.def), false);
  add(c.abilities.map((a) => a.def), true);
  return n;
}

/**
 * A permanent with a payoff for casting or putting onto the battlefield cards like those in hand (`payoffFilters`: Argothian Enchantress, Enchantress's
 * Presence, Eidolon of Blossoms) cast in the bot's main phase ahead of those cards, when every play it could make now is still payable once it is cast:
 * the trigger only sees what comes after it (CR 603.2). Scored just above the best such play; 0 otherwise.
 */
function payoffFirst(ctx: Ctx, id: ObjectId, c: Chars, abilities: readonly AbilityDef[], w: Window, tax: number): number {
  if (weighingFirst || !isMain(w) || tax > 0 || ctx.view.objects[id]?.zone !== 'hand' || payoffFilters(abilities).length === 0) return 0;
  return aheadOfPlays(ctx, id, c, w, (o) => (setsOff(abilities, o) ? o.manaCost ?? [] : null));
}

/** An Aura goes on the bot's best creature (a bonus) or the opponent's best (Pacifism-style), CR 303.4. */
function scoreAura(ctx: Ctx, c: Chars, abilities: readonly AbilityDef[], w: Window, card: ObjectId | null = null): number {
  // a Curse, an Aura that enchants a player (CR 303.4a, 702.5a, 205.3h): cast on an opponent, whom its harm goes to (targets.ts picks which)
  const enchantsPlayer = abilities.some((a) => a.kind === 'keyword' && a.keyword === 'enchant' && (a as { player?: unknown }).player !== undefined);
  if (enchantsPlayer) return c.subtypes.includes('Curse') && ctx.opps.length > 0 ? 30 + c.manaValue : 0;
  const enchant0 = abilities.find((a) => a.kind === 'keyword' && a.keyword === 'enchant');
  if (reanimatingAura(abilities)) {
    const f = enchant0 && enchant0.kind === 'keyword' ? enchant0.filter : undefined;
    const pool = estimatePool(ctx, { id: 'aura', kind: 'object', min: 1, max: 1, text: 'enchant', ...(f ? { filter: f } : {}) }, null);
    const pick = chooseFrom(ctx, { polarity: 'help', kind: 'reanimate', amount: 0, power: 0, yours: true }, pool, 1, 1);
    const first = pick.targets[0];
    if (reanimationWaits(ctx, card, first?.kind === 'object' ? first.id : undefined)) return 0; // Faithless Looting or Entomb goes first
    return pick.targets.length > 0 && pick.score > 1 ? 20 + pick.score + (w === 'myMain1' ? 5 : 0) : 0;
  }
  // Wild Growth, Utopia Sprawl: more mana from one of the bot's lands each turn, like a mana rock (`rockFirst` puts it ahead of the plays it pays for)
  const ramp = manaAura(abilities);
  if (ramp) return manaAuraLand(ctx, enchant0 && enchant0.kind === 'keyword' ? enchant0.filter : undefined) === undefined ? 0 : 20 + c.manaValue + 2 * ramp.units.length;
  const pol = auraPolarity(abilities);
  if (!pol) return 0;
  if (pol.polarity === 'help' && onlyGivesLifelink(abilities) && gainsNoLife(ctx)) return 0; // "Enchanted creature has lifelink" with no life to gain (CR 702.15b, 119.7)
  const enchant = abilities.find((a) => a.kind === 'keyword' && a.keyword === 'enchant');
  const filter = enchant && enchant.kind === 'keyword' ? enchant.filter : undefined;
  const want: Want = { polarity: pol.polarity, kind: pol.polarity === 'help' ? 'attach' : 'restrict', amount: pol.toughness, power: pol.power, stops: pol.stops, stopsAbilities: pol.stopsAbilities, ...(pol.becomes ? { becomes: pol.becomes } : {}), ...(pol.keepsMana ? { keepsMana: pol.keepsMana } : {}), ...(pol.polarity === 'help' ? { attaches: attachGives(abilities) } : {}) };
  const all = estimatePool(ctx, { id: 'aura', kind: 'object', min: 1, max: 1, text: 'enchant', ...(filter ? { filter } : {}) }, null);
  // an Aura that only gives keywords goes on a creature that lacks them (answers.ts skips the others too); an Aura spell targets (CR 303.4a): not a
  // creature whose ward or target tax the bot can't pay (readings.ts)
  const had = card !== null && pol.polarity === 'help' ? hasGrantedKeywords(ctx, card, all.objects) : new Set<ObjectId>();
  const pool = { objects: all.objects.filter((id) => !had.has(id) && !wardBlocks(ctx, id, null)), players: all.players };
  const restricts = chooseFrom(ctx, want, pool, 1, 1);
  // "-2/-2" or "+3/-3" with nothing else (Dead Weight, Boon of Emrakul): also read as removal of a creature it kills (CR 704.5f, 704.5g)
  const shrinks = pol.polarity === 'harm' && pol.shrinks ? chooseFrom(ctx, { ...want, kind: 'debuff' }, pool, 1, 1) : null;
  const pick = shrinks !== null && shrinks.score > restricts.score ? shrinks : restricts;
  if (pick.targets.length === 0 || pick.score <= 0) return 0;
  if (pol.polarity === 'help' && pick.targets.every((t) => t.kind === 'object' && neutralized(ctx, t.id))) return 0; // only a Pacified creature to enchant
  // only a creature sacrificed or exiled at the end step (Ball Lightning) to enchant: the Aura goes with it (CR 704.5m), unless it comes back (Rancor)
  const returns = abilities.some((a) => a.kind === 'triggered' && a.trigger.on.some((e) => e.ev === 'zoneChange' && (e as { to?: string }).to === 'graveyard'));
  if (pol.polarity === 'help' && !returns && pick.targets.every((t) => t.kind === 'object' && leavesAtEndStep(ctx, t.id))) return 0;
  if (pol.polarity === 'harm') return pick.score >= 3 ? 35 + pick.score : 0;
  return 20 + pick.score + (w === 'myMain1' ? 5 : 0);
}

/** An Aura whose only effect is "Enchanted creature has lifelink" (Lifelink, CR 702.15a). */
function onlyGivesLifelink(abilities: readonly AbilityDef[]): boolean {
  const rest = abilities.filter((a) => !(a.kind === 'keyword' && a.keyword === 'enchant'));
  return rest.length > 0 && rest.every((a) => a.kind === 'static' && a.effects.every((e) => {
    const r = e as { s?: string; affects?: { ref?: string }; mods?: { layer?: number; add?: { keyword?: string }[] }[] };
    return r.s === 'continuous' && r.affects?.ref === 'attachedTo' && (r.mods ?? []).length > 0
      && (r.mods ?? []).every((m) => Object.keys(m).every((k) => k === 'layer' || k === 'add') && (m.add ?? []).length > 0 && (m.add ?? []).every((x) => x.keyword === 'lifelink'));
  }));
}

// ---- abilities ------------------------------------------------------------------------------------------------------------------

/** Cost parts the bot pays without thinking twice: tapping, mana, loyalty, counters on the source (CR 118, 602.2b). */
function cheapCost(def: Activated): boolean {
  // "Exile this card from your graveyard" (embalm, eternalize, encore, scavenge; CR 702.128a, 702.129a, 702.141a, 702.97a): the card already in the graveyard is the whole cost
  return (def.cost.other ?? []).every((p) => p.kind === 'tapUntapped' || (p.kind === 'removeCounters' && p.self === true) || (p.kind === 'exileFrom' && p.self === true && p.zone === 'graveyard'));
}

/**
 * "{T}, Remove a counter from a permanent you control" (Power Conduit; CR 118.3, 122.1): free while one of the bot's own permanents the cost may take a
 * counter from has a counter that hurts it (a -1/-1 or stun counter), which the bot then removes (answers.ts).
 */
function freeCounterCost(ctx: Ctx, def: Activated): boolean {
  const other = def.cost.other ?? [];
  const parts = other.filter((p) => p.kind === 'removeCounters' && p.self !== true);
  if (parts.length !== 1 || !other.every((p) => p === parts[0] || p.kind === 'tapUntapped' || (p.kind === 'removeCounters' && p.self === true))) return false;
  const part = parts[0] as Extract<NonNullable<Activated['cost']['other']>[number], { kind: 'removeCounters' }>;
  if (part.count !== 1 || part.among === true || part.all === true || part.anyNumber === true) return false;
  return ownHarmfulCounters(ctx).some((id) => matches(ctx, id, part.filter) && (part.counter === 'any' || (ctx.view.objects[id]?.counters[part.counter] ?? 0) > 0));
}

/**
 * A cost of tapping and life only ("Pay 1 life: ...", Necropotence; "{B}, Pay 2 life: Draw a card.", Greed; CR 118.3, 119.4): whether the bot can spare
 * the life is weighed by the caller (`affordsLife`, `survives`, `burnReach`), and it pays it at most once a turn for each source.
 */
function lifeCost(def: Activated): boolean {
  const other = def.cost.other ?? [];
  return other.some((p) => p.kind === 'payLife') && other.every((p) => p.kind === 'payLife' || p.kind === 'tapUntapped');
}

/**
 * A cost of tapping, removing counters from the source and energy only ("Pay {E}{E}{E}: Create a 1/1 Thopter", Whirler Virtuoso; "{T}, Pay six {E}: ...",
 * Aetherworks Marvel; CR 107.14, 118.3): energy has no other use than such costs, so it is spent when the effect is worth it, down to what a spell in
 * the hand that pays energy itself keeps (`energyKept`).
 */
function energyCost(ctx: Ctx, def: Activated): boolean {
  const other = def.cost.other ?? [];
  if (!other.some((p) => p.kind === 'payEnergy') || !other.every((p) => p.kind === 'payEnergy' || p.kind === 'tapUntapped' || (p.kind === 'removeCounters' && p.self === true))) return false;
  const cost = other.reduce((n, p) => n + (p.kind === 'payEnergy' ? (p as { amount?: number }).amount ?? 1 : 0), 0);
  return energyHad(ctx) - cost >= energyKept(ctx);
}

const energyHad = (ctx: Ctx): number => ctx.view.players.find((p) => p.id === ctx.me)?.counters?.['energy'] ?? 0;

/**
 * The energy a spell in the hand that pays energy for its damage keeps back ("You get {E}{E}{E}, then you may pay any amount of {E}. ~ deals that much
 * damage", Harnessed Lightning, Galvanic Discharge; CR 107.14, 120.3): what the toughest opposing creature or the most loyal planeswalker needs beyond the
 * energy the spell gets itself, and never less than 3 (a later threat); 0 with no such spell in hand. Plus what the bot's permanents ask to stay
 * (Static Prison, `energyUpkeep`).
 */
function energyKept(ctx: Ctx): number {
  return energyForSpells(ctx) + energyUpkeep(ctx);
}

function energyForSpells(ctx: Ctx): number {
  let keep = 0;
  for (const id of hand(ctx, ctx.me)) {
    for (const a of ctx.chars(id)?.abilities ?? []) {
      if (a.def.kind !== 'spell' || !JSON.stringify(a.def.effect ?? null).includes('"payEnergy"')) continue;
      const own = (a.def.effect?.steps ?? []).reduce((n, st) => n + (st.op === 'putCounters' && st.kind === 'energy' && st.on.ref === 'you' && typeof st.count === 'number' ? st.count : 0), 0);
      keep = Math.max(keep, 3);
      for (const opp of ctx.opps) for (const t of battlefield(ctx, opp)) {
        const need = isType(ctx, t, 'Creature') ? lethalDamage(ctx, t) : isType(ctx, t, 'Planeswalker') ? ctx.view.objects[t]?.counters['loyalty'] ?? 0 : 0;
        keep = Math.max(keep, need - own);
      }
    }
  }
  return keep;
}

/**
 * An energy ability whose whole effect ends with the turn (CR 107.14, 514.2): "Pay {E}: This Vehicle gains lifelink until end of turn." (Aethersphere
 * Harvester), "Pay {E}{E}{E}: This creature gets +X/+X until end of turn." Outside a combat its source is in, the energy buys nothing: 0. In that combat,
 * lifelink is worth the life the source's damage gains while the bot's life is low (10 or less); other effects are scored as usual. Undefined for any
 * other ability.
 */
function energyThisTurn(ctx: Ctx, source: ObjectId, def: Activated): number | undefined {
  const steps = def.effect?.steps ?? [];
  if (!energyCost(ctx, def) || steps.length === 0 || !steps.every((st) => st.op === 'effect' && (st as { duration?: { d?: string } }).duration?.d === 'endOfTurn')) return undefined;
  const combat = ctx.view.combat;
  const fighting = (combat?.attackers ?? []).some((x) => x.id === source || x.blockedBy.includes(source)) || (combat?.blockers ?? []).some((b) => b.id === source);
  if (!fighting) return 0;
  const lifelinkOnly = steps.every((st) => st.op === 'effect' && st.effects.every((e) => {
    const r = e as { s?: string; affects?: { ref?: string }; mods?: { add?: { kind?: string; keyword?: string }[] }[] };
    return r.s === 'continuous' && r.affects?.ref === 'self' && (r.mods ?? []).every((m) => Object.keys(m).every((k) => k === 'layer' || k === 'add') && (m.add ?? []).every((a) => a.kind === 'keyword' && a.keyword === 'lifelink'));
  }));
  if (!lifelinkOnly) return undefined;
  if (kw(ctx, source, 'lifelink')) return 0;
  const power = pt(ctx, source).power;
  return power > 0 && life(ctx, ctx.me) <= 10 ? 5 + power : 0;
}

/** The keywords an ability gives its own source until end of turn that stop removal: "It gains hexproof until end of turn." (Bristling Hydra). */
function selfShieldKeywords(def: Activated): string[] {
  const out: string[] = [];
  for (const st of def.effect?.steps ?? []) {
    if (st.op !== 'effect' || (st as { duration?: { d?: string } }).duration?.d !== 'endOfTurn') continue;
    for (const e of st.effects) {
      const r = e as { s?: string; affects?: { ref?: string }; mods?: { add?: { kind?: string; keyword?: string }[] }[] };
      if (r.s !== 'continuous' || r.affects?.ref !== 'self') continue;
      for (const m of r.mods ?? []) for (const a of m.add ?? []) if (a.kind === 'keyword' && ['hexproof', 'shroud', 'indestructible'].includes(a.keyword ?? '')) out.push(a.keyword!);
    }
  }
  return out;
}

/**
 * An energy ability that also shields its source until end of turn ("Pay {E}{E}{E}: Put a +1/+1 counter on this creature. It gains hexproof until end
 * of turn.", Bristling Hydra; CR 107.14, 702.11b, 608.2b): against an opponent's removal on the stack that would take the source, it is used at once
 * (the removal's only target becomes illegal). With nothing to dodge and the source not in a fight, only the energy beyond one more activation is spent:
 * the rest is kept as the shield. Undefined: not such an ability, or scored as usual.
 */
function energyShield(ctx: Ctx, source: ObjectId, def: Activated): number | undefined {
  const energyParts = (def.cost.other ?? []).filter((p) => p.kind === 'payEnergy');
  if (energyParts.length === 0 || (def.cost.mana ?? []).length > 0) return undefined;
  const keywords = selfShieldKeywords(def);
  if (keywords.length === 0) return undefined;
  const plus = (def.effect?.steps ?? []).reduce((n, st) => n + (st.op === 'putCounters' && st.on.ref === 'self' && st.kind === '+1/+1' && typeof st.count === 'number' ? st.count : 0), 0);
  const saved = stackSaveGain(ctx, source, { power: plus, toughness: plus }, keywords);
  if (saved > 0) return 100 + saved;
  const combat = ctx.view.combat;
  if ((combat?.attackers ?? []).some((x) => x.id === source || x.blockedBy.includes(source)) || (combat?.blockers ?? []).some((b) => b.id === source)) return undefined;
  const cost = energyParts.reduce((n, p) => n + ((p as { amount?: number }).amount ?? 1), 0);
  return energyHad(ctx) - cost < cost ? 0 : undefined;
}

/**
 * A sacrifice outlet that deals damage to any target ("Sacrifice a creature: ~ deals 1 damage to any target.", Goblin Bombardment; CR 602.2, 701.21a): its
 * damage, once for each permanent of the bot's it can sacrifice (and, for an outlet with a mana cost, pay the mana for), kills an opponent (CR 704.5a).
 */
function outletLethal(ctx: Ctx, source: ObjectId, def: Activated): boolean {
  const part = (def.cost.other ?? []).find((p) => p.kind === 'sacrifice');
  const mana = def.cost.mana ?? [];
  if (!part || part.kind !== 'sacrifice' || mana.some((m) => m.kind === 'variable') || def.cost.tap || def.sorcerySpeed) return false;
  const s = summarize(def.effect);
  if (s.manual || s.uses.length !== 1) return false;
  const u = s.uses[0]!;
  if (u.kind !== 'damage' || u.polarity !== 'harm' || u.amount <= 0 || !(u.spec.kind === 'anyTarget' || u.spec.kind === 'player' || u.spec.players !== undefined)) return false;
  const another = (part.filter as { other?: boolean } | undefined)?.other === true;
  const fodder = battlefield(ctx, ctx.me).filter((id) => !(another && id === source) && matches(ctx, id, part.filter));
  const n = mana.length === 0 ? fodder.length : activationsPaid(ctx, source, mana, fodder);
  return n > 0 && ctx.opps.some((p) => n * u.amount >= life(ctx, p));
}

/**
 * How many times a sacrifice outlet with a mana cost ("{1}{C}, Sacrifice an Eldrazi: ...", Spawn-Gang Commander) can be activated now: each activation
 * takes one of `fodder` and its mana. A token that sacrifices itself for mana (an Eldrazi Spawn, CR 605.1a) pays mana or is sacrificed, not both, so
 * the other permanents are sacrificed first, the source itself last.
 */
function activationsPaid(ctx: Ctx, source: ObjectId, mana: readonly ManaSymbol[], fodder: readonly ObjectId[]): number {
  const sacMana = selfSacrificeUnitsBy(ctx);
  const rank = (id: ObjectId): number => (id === source ? 2 : sacMana.some((x) => x.id === id) ? 1 : 0);
  const order = [...fodder].sort((a, b) => rank(a) - rank(b));
  const units = manaUnits(ctx);
  for (let k = order.length; k > 0; k--) {
    const used = new Set(order.slice(0, k));
    const extra = sacMana.filter((x) => !used.has(x.id)).flatMap((x) => x.units);
    if (payable([...units, ...extra], Array.from({ length: k }, () => mana).flat())) return k;
  }
  return 0;
}

/**
 * A land's "{T}, Sacrifice ~: Search your library for a ... land card, put it onto the battlefield" (Evolving Wilds; a fetch land with "Pay 1 life", whose
 * life the caller weighs): the land is played to be sacrificed this way (CR 602.2, 701.23). A small score: other plays come first.
 */
function fetchesLand(ctx: Ctx, source: ObjectId, def: Activated): boolean {
  if (!ctx.chars(source)?.types.includes('Land')) return false;
  const c = def.cost;
  if (!c.tap || (c.mana ?? []).length > 0 || c.untap || c.loyalty !== undefined) return false;
  const other = c.other ?? [];
  if (!other.some((p) => p.kind === 'sacrifice' && p.self === true)) return false;
  if (!other.every((p) => (p.kind === 'sacrifice' && p.self === true) || p.kind === 'payLife')) return false;
  const steps = def.effect.steps;
  const search = steps.find((st) => st.op === 'search');
  if (!search || search.op !== 'search' || search.zone !== 'library' || !/"Land"|"(Plains|Island|Swamp|Mountain|Forest)"/.test(JSON.stringify(search.filter))) return false;
  return steps.some((st) => st.op === 'move' && st.to.zone === 'battlefield');
}

/**
 * A landfall permanent of the bot's on the battlefield, in its own main phase with an empty stack: a fetch land is cracked before the spells are cast,
 * so the second land's trigger comes first (Lotus Cobra's mana pays for what is cast next; CR 603.2, 701.23).
 */
function landfallOut(ctx: Ctx, w: Window): boolean {
  if (!isMain(w) || !isMyTurn(ctx) || ctx.view.zones.stack.length > 0) return false;
  return battlefield(ctx, ctx.me).some((p) => { const c = ctx.chars(p); return c != null && hasLandfall(c); });
}

/**
 * Whether a fetch land is better left uncracked for now (CR 701.24a: the shuffle makes the library's top card a new, unseen one): the bot knows its top
 * card (Courser of Kruphix, or left on top after Ponder or a scry) and wants it, and the land fetched now would add no mana for a spell in hand this turn
 * (it enters tapped, it is not the bot's turn, or no spell in hand costs exactly one more than the bot can make). Once the card is drawn the top is
 * unknown again and the land is cracked.
 */
function keepsKnownTop(ctx: Ctx, def: Activated): boolean {
  const top = (ctx.view.zones.library[ctx.me] ?? [])[0];
  const c = top === undefined ? undefined : ctx.chars(top);
  if (!c || keepValue(ctx, top!, battlefield(ctx, ctx.me, 'Land').length) < 3) return false;
  const tapped = def.effect.steps.some((st) => st.op === 'move' && st.to.zone === 'battlefield' && JSON.stringify(st).includes('"tapped":true'));
  if (tapped || !isMyTurn(ctx)) return true;
  const now = availableMana(ctx, ctx.me);
  return !hand(ctx, ctx.me).some((h) => {
    const hc = ctx.chars(h);
    return !!hc && !hc.types.includes('Land') && (hc.manaCost?.length ?? 0) > 0 && hc.manaValue === now + 1;
  });
}

/** The activated ability behind a listed activation; a manual ability (resolved only by hand) is not one the bot uses. */
/**
 * CR 607.2a: an ability every step of which acts on the cards linked to its source ("copy the exiled card", Isochron Scepter; "return the exiled card",
 * Ugin's Labyrinth) does nothing while no card is linked there any more (nothing was imprinted, or the card has left exile). The link is read by its
 * name or, for an ability a copy effect or a grant gave, under that effect's namespace (`<effect id>#<link>`).
 */
function emptyLinkedOnly(ctx: Ctx, source: ObjectId, def: Activated): boolean {
  const steps = (def.effect as { steps?: readonly { what?: { ref?: string; link?: string } }[] }).steps ?? [];
  if (steps.length === 0 || !steps.every((st) => st.what?.ref === 'linked' && typeof st.what.link === 'string')) return false;
  const links = ctx.view.objects[source]?.links ?? {};
  return steps.every((st) => {
    const link = st.what!.link!;
    // a link that holds players or values (a chosen player, a number) is not a card left behind: only an empty card link counts
    return Object.entries(links).every(([key, value]) => (key !== link && !key.endsWith(`#${link}`)) || (!(value.objects ?? []).some((h) => ctx.view.objects[h.id]?.zone === h.zone) && !(value.players?.length ?? 0) && !(value.values?.length ?? 0)));
  });
}

export function activatedDef(ctx: Ctx, source: ObjectId, key: string): Activated | undefined {
  try {
    const def = findAbility(ctx.state, source, key)?.def;
    return def?.kind === 'activated' ? def : undefined;
  } catch { return undefined; }
}

/**
 * A cost that can take nothing from the bot: no mana but {0} or {X} (X = 0 once the mana is spent), or generic mana its own reduction takes off now
 * (CR 601.2f, 602.2b; "costs {1} less to activate for each legendary creature you control"), no tap, and no other part but "remove all (or any number
 * of) counters from this", paid with none once they are gone (CR 118.5, 107.3).
 */
function freeCost(ctx: Ctx, def: Activated): boolean {
  const c = def.cost;
  if (c.tap || c.untap || c.loyalty !== undefined || c.loyaltyX || c.manaOfAttached) return false;
  if (!(c.other ?? []).every((p) => p.kind === 'removeCounters' && p.self === true && (p.all === true || p.anyNumber === true))) return false;
  const mana = c.mana ?? [];
  if (!mana.every((m) => m.kind === 'variable' || m.kind === 'generic')) return false;
  const generic = mana.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : 0), 0);
  return generic === 0 || generic <= ownReduction(ctx, def);
}

/**
 * The generic mana the ability's own unconditional reduction takes off now: a number, or "{N} less for each <permanent> you control" counted on the
 * bot's battlefield. 0 for anything else (a condition, a filter the bot can't check in full), so such an ability is never taken for free.
 */
function ownReduction(ctx: Ctx, def: Activated): number {
  const ch = def.costChange as { kind?: string; generic?: unknown } | undefined;
  if (ch?.kind !== 'reduce' || def.costChangeIf !== undefined) return 0;
  const g = ch.generic as number | { q?: string; op?: string; args?: unknown[]; of?: { ref?: string; filter?: Record<string, unknown> } } | undefined;
  if (typeof g === 'number') return g;
  const count = (q: unknown): number | undefined => {
    const r = q as { q?: string; of?: { ref?: string; filter?: Record<string, unknown> } } | undefined;
    const f = r?.q === 'count' && r.of?.ref === 'each' ? r.of.filter : undefined;
    if (!f || f['controller'] !== 'you' || Object.keys(f).some((k) => !['controller', 'types', 'supertypes', 'subtypes'].includes(k))) return undefined;
    const types = f['types'] as string[] | undefined;
    const supertypes = f['supertypes'] as string[] | undefined;
    const subtypes = f['subtypes'] as string[] | undefined;
    return battlefield(ctx, ctx.me).filter((id) => {
      const x = ctx.chars(id);
      return x !== undefined && x !== null && (!types || types.some((t) => x.types.includes(t as never)))
        && (!supertypes || supertypes.every((t) => x.supertypes.includes(t as never))) && (!subtypes || subtypes.some((t) => x.subtypes.includes(t)));
    }).length;
  };
  if (typeof g === 'object' && g.q === 'math' && g.op === '*' && g.args?.length === 2 && typeof g.args[0] === 'number') return g.args[0] * (count(g.args[1]) ?? 0);
  return count(g) ?? 0;
}

/** The score of one pass of the bot's own untap loop (combos.ts#loopActivation): above attacking with the loop's source. */
const LOOP_PASS = 60;

/**
 * A free ability this source already activated this turn (`turnActivations`, CR 602.2): not activated again. Scored on its own, it would be chosen at
 * every priority after it resolved, and the bot's priority round would never end (CR 117.4; a loop the bot chose, CR 733 shortcuts).
 */
function freeRepeat(ctx: Ctx, source: ObjectId, ability: string, def: Activated): boolean {
  if (!freeCost(ctx, def)) return false;
  // An {X} cost the bot can still pay mana for is a real cost: X = 0 only once no mana is left.
  if ((def.cost.mana ?? []).some((m) => m.kind === 'variable') && availableMana(ctx, ctx.me) > 0) return false;
  return activatedThisTurn(ctx, source, ability);
}

/** Whether this source's ability was already activated this turn (`turnActivations`, CR 602.2). */
function activatedThisTurn(ctx: Ctx, source: ObjectId, ability: string): boolean {
  let key = ability;
  try { key = findAbility(ctx.state, source, ability)?.key ?? ability; } catch { /* the listed key */ }
  return (ctx.state.turnActivations?.[`${source}|${key}`] ?? 0) > 0;
}

/**
 * An ability of this source that already resolved this turn and whose whole effect is "~ becomes ... until end of turn" with nothing that adds up (a card
 * type, subtypes, colors, keywords, a set power and toughness; CR 613.1d-f, 613.4b, 611.2a): a second one gives the permanent what it already has.
 */
/** A modification that a second copy leaves as it was: types and colors, keywords that don't add up, a fixed set power and toughness. */
function sameAgain(m: unknown): boolean {
  const r = m as Record<string, unknown>;
  if (r['layer'] === 4 || r['layer'] === 5) return true;
  if (r['layer'] === '7b') return typeof r['power'] === 'number' && typeof r['toughness'] === 'number';
  if (r['layer'] !== 6 || !Object.keys(r).every((k) => k === 'layer' || k === 'add')) return false;
  // a triggered ability or a keyword that triggers or adds up (rampage, bushido, flanking, ...) counts once per instance (CR 702.2)
  return ((r['add'] as { kind?: string; keyword?: string; amount?: unknown }[] | undefined) ?? []).every((a) => a.kind === 'keyword' && a.amount === undefined && SAME_KEYWORDS.has(a.keyword ?? ''));
}
const SAME_KEYWORDS = new Set(['flying', 'vigilance', 'haste', 'trample', 'reach', 'first strike', 'double strike', 'deathtouch', 'lifelink', 'menace',
  'indestructible', 'hexproof', 'shroud', 'defender', 'fear', 'intimidate', 'shadow', 'horsemanship', 'skulk', 'protection']);

/** Keywords that change only how a creature attacks, blocks or deals combat damage (CR 702.19, 702.7, 702.4, 702.9, 702.17, 702.20, 702.111). */
const COMBAT_ONLY_KEYWORDS = new Set(['trample', 'first strike', 'double strike', 'flying', 'reach', 'vigilance', 'menace', 'skulk', 'fear', 'intimidate', 'shadow', 'horsemanship']);

/**
 * "~ gains trample until end of turn" (Thorn-Thrash Viashino, Firebreathing's cousins; CR 611.2a, 514.2): a keyword that only matters in combat, given once this turn's
 * combat is over (the combat's end, the second main phase, the end step), changes nothing before it ends.
 */
function combatKeywordTooLate(ctx: Ctx, def: Activated): boolean {
  if (!['endCombat', 'main2', 'end', 'cleanup'].includes(ctx.view.turn.step)) return false;
  const steps = def.effect?.steps ?? [];
  if (steps.length === 0 || (def.effect?.targets.length ?? 0) > 0) return false;
  return steps.every((st) => st.op === 'effect' && st.duration?.d === 'endOfTurn' && st.effects.every((e) => e.s === 'continuous' && e.affects.ref === 'self'
    && e.mods.every((m) => {
      const r = m as unknown as Record<string, unknown>;
      return r['layer'] === 6 && Object.keys(r).every((k) => k === 'layer' || k === 'add')
        && ((r['add'] as { kind?: string; keyword?: string }[] | undefined) ?? []).every((x) => x.kind === 'keyword' && COMBAT_ONLY_KEYWORDS.has(x.keyword ?? ''));
    })));
}

/**
 * "Prevent all combat damage that would be dealt to and dealt by ~ this turn" (Deftblade Elite; CR 615.1, 510.1): once this turn's combat is over it
 * prevents nothing, and a second activation in the same turn adds nothing to the first.
 */
function combatPreventionWasted(ctx: Ctx, source: ObjectId, ability: string, def: Activated): boolean {
  const steps = def.effect?.steps ?? [];
  if (steps.length === 0 || (def.effect?.targets.length ?? 0) > 0) return false;
  const self = (r: unknown): boolean => (r as { is?: { ref?: string } } | undefined)?.is?.ref === 'self' || (r as { object?: { is?: { ref?: string } } } | undefined)?.object?.is?.ref === 'self';
  const prevention = steps.every((st) => st.op === 'effect' && st.duration?.d === 'endOfTurn' && st.effects.every((e) => {
    const r = e as unknown as { s?: string; replaces?: { ev?: string; combat?: boolean; source?: unknown; recipient?: unknown }; body?: { b?: string } };
    return r.s === 'replace' && r.replaces?.ev === 'damage' && r.replaces.combat === true && r.body?.b === 'prevent' && (self(r.replaces.source) || self(r.replaces.recipient));
  }));
  if (!prevention) return false;
  if (['endCombat', 'main2', 'end', 'cleanup'].includes(ctx.view.turn.step)) return true;
  let key = ability;
  try { key = findAbility(ctx.state, source, ability)?.key ?? ability; } catch { /* the listed key */ }
  return (ctx.state.turnActivations?.[`${source}|resolved:${key}`] ?? 0) > 0;
}

function sameEffectAgain(ctx: Ctx, source: ObjectId, ability: string, def: Activated): boolean {
  const steps = def.effect?.steps ?? [];
  if (steps.length === 0 || (def.effect?.targets.length ?? 0) > 0) return false;
  const idempotent = steps.every((st) => st.op === 'effect' && st.duration?.d === 'endOfTurn' && st.effects.every((e) => e.s === 'continuous' && e.affects.ref === 'self'
    && e.mods.every(sameAgain)));
  if (!idempotent) return false;
  let key = ability;
  try { key = findAbility(ctx.state, source, ability)?.key ?? ability; } catch { /* the listed key */ }
  return (ctx.state.turnActivations?.[`${source}|resolved:${key}`] ?? 0) > 0;
}

/**
 * A free sacrifice outlet (no mana, no {T}: Viscera Seer, Carrion Feeder, Goblin Bombardment) beside the bot's death drains (Blood Artist, Zulaport
 * Cutthroat; rescue.ts#deathDrain): every permanent of the bot's it can sacrifice, the drain creatures last and the source itself at the very end,
 * drains an opponent, plus the outlet's own damage to any target or a player each time; together they kill that opponent (CR 119.4, 704.5a).
 */
function outletDrainLethal(ctx: Ctx, source: ObjectId, def: Activated): boolean {
  const part = (def.cost.other ?? []).find((p) => p.kind === 'sacrifice');
  if (!part || part.kind !== 'sacrifice' || (def.cost.mana ?? []).length > 0 || def.cost.tap || def.sorcerySpeed) return false;
  if ((def.cost.other ?? []).length !== 1 || (def.onlyIf && asksByHand(def.onlyIf))) return false;
  const s = summarize(def.effect);
  if (s.manual || !safeToDraw(ctx, possibleDraws(s)) || hurtsSelf(ctx, def.effect)) return false;
  const shot = s.uses.length === 1 && s.uses[0]!.kind === 'damage' && s.uses[0]!.polarity === 'harm'
    && (s.uses[0]!.spec.kind === 'anyTarget' || s.uses[0]!.spec.kind === 'player') ? s.uses[0]!.amount : 0;
  const another = (part.filter as { other?: boolean } | undefined)?.other === true;
  const mine = battlefield(ctx, ctx.me);
  const feed = mine.filter((id) => !(another && id === source) && matches(ctx, id, part.filter));
  const drains = (id: ObjectId) => deathDrain(ctx, id, [id]) > 0;
  const order = [...feed.filter((id) => id !== source && !drains(id)), ...feed.filter((id) => id !== source && drains(id)), ...feed.filter((id) => id === source)];
  let alive = [...mine];
  let total = 0;
  for (const id of order) {
    total += shot + deathDrain(ctx, id, alive);
    alive = alive.filter((x) => x !== id);
  }
  return total > order.length * shot && ctx.opps.some((p) => total >= life(ctx, p));
}

/** Whether an activated ability of `source` is a free sacrifice outlet whose sacrifices, with the bot's death drains, kill an opponent (`outletDrainLethal`). */
export function drainsForTheWin(ctx: Ctx, source: ObjectId): boolean {
  return (ctx.chars(source)?.abilities ?? []).some(({ def: a }) => a.kind === 'activated' && a.isMana !== true && outletDrainLethal(ctx, source, a));
}

/**
 * "Sacrifice a creature: ..." (Viscera Seer, Carrion Feeder, Ashnod's Altar; CR 602.2, 701.21a): a cost of one other permanent of the bot's and nothing
 * else but mana, {T} and counters on the source. Undefined for any other ability; otherwise the bot's permanents that cost could take which are about to
 * be lost anyway (rescue.ts#lostAnyway), so that sacrificing them gives up nothing.
 */
function outletFodder(ctx: Ctx, source: ObjectId, def: Activated): ObjectId[] | undefined {
  const c = def.cost;
  if (c.untap || c.loyalty !== undefined || c.loyaltyX || def.isLoyalty) return undefined;
  const other = c.other ?? [];
  const sac = other.filter((p) => p.kind === 'sacrifice');
  if (sac.length !== 1) return undefined;
  const part = sac[0]!;
  if (part.kind !== 'sacrifice' || part.self === true || part.count !== 1) return undefined;
  // a little life as well (Yawgmoth, Thran Physician: "Pay 1 life, Sacrifice another creature"), while the bot can spare it (life.ts#affordsLife)
  const paysLife = (p: (typeof other)[number]): boolean => p.kind === 'payLife' && typeof p.amount === 'number' && p.amount <= 2 && affordsLife(ctx, p.amount, 10);
  if (!other.every((p) => p === part || p.kind === 'tapUntapped' || (p.kind === 'removeCounters' && p.self === true) || paysLife(p))) return undefined;
  const another = (part.filter as { other?: boolean } | undefined)?.other === true;
  const lost = battlefield(ctx, ctx.me).filter((id) => lostAnyway(ctx, id));
  // a death-drain creature (Blood Artist) stays while another creature of the bot's is lost too: alive, it drains for that one as well (rescue.ts#deathDrain)
  const keeps = (id: ObjectId): boolean => deathDrain(ctx, id, [id]) > 0 && lost.some((x) => x !== id && ctx.chars(x)?.types.includes('Creature') === true);
  return lost.filter((id) => !(another && id === source) && matches(ctx, id, part.filter) && !keeps(id));
}

/** The bot's permanents the one sacrifice of `def`'s cost may take that its token brings straight back (combos.ts#returnsWithToken). */
function comesBackFodder(ctx: Ctx, source: ObjectId, def: Activated): ObjectId[] {
  const sac = (def.cost.other ?? []).filter((p) => p.kind === 'sacrifice');
  if (sac.length !== 1 || def.cost.tap || def.cost.untap) return [];
  const part = sac[0]!;
  if (part.kind !== 'sacrifice' || part.self === true || part.count !== 1 || (def.cost.other ?? []).length !== 1) return [];
  return battlefield(ctx, ctx.me).filter((id) => id !== source && matches(ctx, id, part.filter) && returnsWithToken(ctx, id, def));
}

/**
 * A sacrifice outlet with a creature to feed it that is lost anyway (`outletFodder`): its effect for free (the scry, the +1/+1 counter), or what the
 * creature leaves when it dies (persist, a death trigger: rescue.ts#diesValue). A mana ability's mana empties unused at the end of the step (CR 106.4,
 * 500.4), so it is used only for the death. An effect on the source itself does nothing when the source is the one sacrificed (CR 400.7).
 */
function outletScore(ctx: Ctx, source: ObjectId, def: Activated, w: Window, fodder: ObjectId[]): number {
  if (fodder.length === 0) return 0;
  if (def.onlyIf && asksByHand(def.onlyIf)) return 0;
  // an opponent's creature borrowed until end of turn is kept from going back (CR 514.2): worth it even for mana that empties unused
  if (def.isMana) return fodder.some((id) => diesValue(ctx, id) || borrowedSpent(ctx, id)) || sacrificeRewarded(ctx, fodder) ? 5 : 0;
  const s = summarize(def.effect);
  if (s.manual || !safeToDraw(ctx, possibleDraws(s))) return 0;
  // the source of the damage it deals is read as it last existed (CR 608.2h): only an effect done to the source itself is lost with it
  const onSelf = /"ref":"self"/.test(JSON.stringify(def.effect?.steps ?? [], (k, v: unknown) => (k === 'source' ? undefined : v)));
  const usable = fodder.filter((id) => id !== source || !onSelf || diesValue(ctx, id));
  if (usable.length === 0) return 0;
  const eff = scoreProgramWithModes(ctx, def.effect, source, { window: w, sorcery: def.sorcerySpeed === true });
  if (eff < 0 || hurtsSelf(ctx, def.effect)) return 0;
  // an untargeted effect the scorer gives nothing for at this time (scry 1, a counter on the source) is still something, and costs nothing here
  // nor a targeted one with a target worth it the scorer holds for another time (1 damage to a player in the declare blockers step: Goblin Bombardment)
  const something = eff > 0 || ((def.effect?.targets.length ?? 0) === 0 && usefulSummary(s) && s.losses.length === 0)
    || (s.uses.length > 0 && s.uses.every((u) => u.polarity === 'harm' && (bestPick(ctx, u, source)?.score ?? 0) > 0))
    // a card drawn (Yawgmoth, Thran Physician's "up to one target creature ... and draw a card"), whatever its optional target finds
    || (s.draws > 0 && s.losses.length === 0 && (def.effect?.targets ?? []).every((t) => t.min === 0));
  if (!something && !usable.some((id) => diesValue(ctx, id) || borrowedSpent(ctx, id))) return 0;
  return 5 + Math.min(Math.max(eff, 0), 40);
}

/** A mana ability listed at priority that sacrifices a creature lost anyway that leaves something behind when it dies (`outletScore`). */
export function manaOutletUseful(ctx: Ctx, la: LegalAction): boolean {
  const a = la.action;
  if (a.type !== 'activate') return false;
  const def = activatedDef(ctx, a.source, a.ability);
  if (!def?.isMana) return false;
  const fodder = outletFodder(ctx, a.source, def);
  return fodder !== undefined && (fodder.some((id) => diesValue(ctx, id) || borrowedSpent(ctx, id)) || sacrificeRewarded(ctx, fodder));
}

/**
 * A permanent of the bot's whose ability triggers when the bot sacrifices one of `fodder` (Mayhem Devil: "Whenever a player sacrifices a permanent";
 * CR 603.2). The fodder itself counts: its own ability sees its sacrifice (CR 603.10a). A creature dying to the removal aimed at it gives nothing of the kind,
 * so a mana ability's sacrifice (Ashnod's Altar) is worth it for the trigger alone.
 */
function sacrificeRewarded(ctx: Ctx, fodder: readonly ObjectId[]): boolean {
  if (fodder.length === 0) return false;
  return battlefield(ctx, ctx.me).some((id) => (ctx.chars(id)?.abilities ?? []).some(({ def: a }) => a.kind === 'triggered' && a.interveningIf === undefined
    && a.trigger.on.some((e) => e.ev === 'action' && e.verb === 'sacrifice' && (e.actor === undefined || e.actor === 'any' || e.actor === 'you')
      && fodder.some((f) => e.object === undefined || matches(ctx, f, e.object)))));
}

/**
 * "Remove a +1/+1 counter from this creature: It deals 1 damage to any target" (Walking Ballista) aimed at the player it attacks, unblocked,
 * before combat damage: each counter shot is a point of power that combat damage would deal to that player anyway (CR 510.1a, 122.1a), and the creature
 * is lost with its last one (CR 704.5f). The scorer counts the combat damage coming as well, which this damage only moves forward, so it is used only
 * when it finishes the player by itself, or aimed at a creature.
 */
function shrinksAttackerForFace(ctx: Ctx, source: ObjectId, def: Activated, s: ReturnType<typeof summarize>): boolean {
  if (!(def.cost.other ?? []).some((p) => p.kind === 'removeCounters' && p.self === true && p.counter === '+1/+1')) return false;
  const combat = ctx.view.combat;
  if (!combat) return false;
  // still to deal combat damage: before the first damage step, or after the first-strike step for a creature that deals damage in the regular one too (CR 510.4, 702.4b, 702.7b)
  const steps = combat.damageSteps ?? 0;
  if (steps > 1 || (steps === 1 && (!combat.extraDamageStep || (combat.firstStrikers.includes(source) && !hasKeyword(ctx.chars(source)!, 'double strike'))))) return false;
  const att = combat.attackers.find((a) => a.id === source);
  if (!att || att.blockedBy.length > 0 || (att as { blocked?: boolean }).blocked === true) return false;
  const damage = s.uses.filter((u) => u.kind === 'damage');
  if (damage.length === 0 || damage.length !== s.uses.length) return false;
  return damage.every((u) => {
    const pick = bestPick(ctx, u, source);
    return pick !== null && pick.targets.every((t) => t.kind === 'player' && t.id === att.defender && u.amount < life(ctx, t.id));
  });
}

/**
 * "{2}: Target player other than ~'s owner gains control of it" (Crown of Doom; CR 613.1b) on a permanent whose own trigger makes the creatures attacking
 * its controller stronger ("Whenever a creature attacks you ..., it gets +2/+0"): a burden for whoever holds it, handed on to an opponent.
 */
function handsOnBurden(ctx: Ctx, source: ObjectId, def: Activated): boolean {
  const steps = def.effect?.steps ?? [];
  const gives = steps.length === 1 && steps[0]!.op === 'effect' && (steps[0] as { effects?: readonly { s?: string; affects?: { ref?: string }; mods?: readonly { controller?: { ref?: string } }[] }[] }).effects?.some((e) =>
    e.s === 'continuous' && e.affects?.ref === 'self' && (e.mods ?? []).some((m) => m.controller?.ref === 'target')) === true;
  if (!gives) return false;
  return (ctx.chars(source)?.abilities ?? []).some(({ def: a }) => a.kind === 'triggered'
    && a.trigger.on.some((e) => e.ev === 'attacks' && (e as { defender?: unknown }).defender === 'you')
    && a.effect.steps.some((st) => st.op === 'effect' && (st as { effects?: readonly { s?: string; affects?: { ref?: string; role?: string }; mods?: readonly { power?: number }[] }[] }).effects?.some((e) =>
      e.s === 'continuous' && e.affects?.ref === 'event' && e.affects.role === 'attacker' && (e.mods ?? []).some((m) => (m.power ?? 0) > 0)) === true));
}

/** An ability whose every step is "adapt N" of its own creature while that creature has a +1/+1 counter and no "adapts as though it had no counters" mark this turn (CR 701.46a). */
function adaptsInVain(ctx: Ctx, source: ObjectId, program: Activated['effect']): boolean {
  const steps = program?.steps ?? [];
  if (steps.length === 0 || !steps.every((st) => st.op === 'action' && st.action === 'adapt' && ((st as { subject?: { ref?: string } }).subject?.ref ?? 'self') === 'self')) return false;
  if ((ctx.view.objects[source]?.counters?.['+1/+1'] ?? 0) === 0) return false;
  return !(ctx.view.history ?? []).some((h) => h.turn === ctx.view.turn.number && h.ev === 'action' && (h.facts as Record<string, unknown> | undefined)?.['verb'] === 'adaptAsNoCounters');
}

/** "Sacrifice ~: ..." with nothing else but mana and {T} (Seal of Fire, Mogg Fanatic; CR 602.2, 701.21a). */
/** An effect that does anything only "if you haven't cast a spell this turn" (Conduit of Worlds; CR 608.2c): nothing once the bot has cast one. */
function onlyIfNoSpellCast(program: Activated['effect']): boolean {
  const steps = program?.steps ?? [];
  return steps.length === 1 && steps[0]!.op === 'if'
    && JSON.stringify(steps[0]!.cond) === JSON.stringify({ cond: 'not', of: { cond: 'happened', event: { ev: 'cast', player: 'you' }, scope: 'turn' } });
}

/**
 * An ability of a card in the graveyard that creates a token copy of that card for its controller (embalm, eternalize: CR 702.128a, 702.129a; encore, the
 * copy that attacks and is sacrificed at the next end step: CR 702.141a), or that returns the card itself until the next end step (unearth, CR 702.84a).
 * 'temporary' when the effect also sets up a delayed trigger (the sacrifice or the exile).
 */
function selfTokenCopy(program: Activated['effect']): 'lasting' | 'temporary' | undefined {
  let found = false;
  let back = false;
  let delay = false;
  const walk = (steps: readonly { op: string }[]): void => {
    for (const st of steps) {
      const x = st as { op: string; what?: { ref?: string }; result?: string; who?: { ref?: string }; do?: { op: string }[] };
      if (x.op === 'copy' && x.what?.ref === 'self' && x.result === 'token' && x.who?.ref === 'you') found = true;
      if (x.op === 'move' && x.what?.ref === 'self' && (x as { to?: { zone?: string } }).to?.zone === 'battlefield') back = true;
      if (x.op === 'delay') delay = true;
      if (x.op === 'forEach' && x.do) walk(x.do);
    }
  };
  walk(program?.steps ?? []);
  if (back && delay) return 'temporary'; // unearth (CR 702.84a): the card itself returns, exiled at the next end step
  return found ? (delay ? 'temporary' : 'lasting') : undefined;
}

/**
 * A token copy of the source card is worth the creature it copies, as if cast (`scorePermanent`); a creature that is gone at the end of the turn (encore,
 * unearth) only attacks: used before combat in the bot's own turn, and worth half as much (after combat it would only be exiled or sacrificed).
 */
function selfCopyScore(ctx: Ctx, source: ObjectId, copy: 'lasting' | 'temporary', w: Window): number {
  const o = ctx.view.objects[source];
  const def = ctx.view.defs[o?.defId ?? ''];
  if (!o || o.zone !== 'graveyard' || !def) return 0;
  const c = faceChars(def, 0);
  const abilities = def.faces[0]?.abilities ?? [];
  if (copy === 'lasting') return scorePermanent(ctx, c, abilities, w, true, 0, source);
  if (w !== 'myMain1' || !isMyTurn(ctx)) return 0;
  // it only attacks: not when an untapped blocker would kill it for free (any trade is fine, it leaves at the end step anyway), unless it enters with a use
  if (!safeAttack(ctx, fighter(ctx, source), undefined, Number.POSITIVE_INFINITY) && !((etbScore(ctx, c, abilities, source) ?? 0) > 0)) return 0;
  return Math.round(scorePermanent(ctx, c, abilities, 'myMain2', true, 0, source) / 2);
}

function sacrificesOnlySelf(def: Activated): boolean {
  const other = def.cost.other ?? [];
  return other.some((p) => p.kind === 'sacrifice' && p.self === true)
    && other.every((p) => (p.kind === 'sacrifice' && p.self === true) || p.kind === 'tapUntapped' || (p.kind === 'removeCounters' && p.self === true));
}

/** "{1}, Exile ~: ..." (Relic of Progenitus): the permanent itself, exiled from the battlefield, is the only cost besides mana and tapping. */
function exilesOnlySelf(def: Activated): boolean {
  const other = def.cost.other ?? [];
  return !def.isMana && other.some((p) => p.kind === 'exileFrom' && p.self === true && p.zone === 'battlefield')
    && other.every((p) => (p.kind === 'exileFrom' && p.self === true && p.zone === 'battlefield') || p.kind === 'tapUntapped');
}

/** Life at or below which a token's "You gain N life" (Food) is worth cashing in before it is needed to survive. */
const TOKEN_LIFE = 10;

/**
 * A noncreature artifact token made to be cashed in (Clue, Food, Map; CR 111.10b-c, 111.10f, 111.10p): its "sacrifice this" ability is used with mana
 * that would go unused: at the end of the opponent's turn (the bot untaps next, CR 502.3), or, for one activated only as a sorcery (Map, CR 602.5d), in
 * its own main phase when every card in its hand it can pay for now stays payable after it. Life gain only at `TOKEN_LIFE` or less.
 */
function spareToken(ctx: Ctx, source: ObjectId, def: Activated, w: Window): boolean {
  if (!spareTokenKind(ctx, source)) return false;
  if (summarize(def.effect).lifeGain > 0 && life(ctx, ctx.me) > TOKEN_LIFE) return false;
  const units = manaUnits(ctx);
  const cost = (def.cost.mana ?? []).filter((m) => m.kind !== 'variable');
  // spare mana only: a source that sacrifices itself for mana (Treasure, CR 111.10a; Gold) is kept, not spent on another token
  if (!payable(units, cost)) return false;
  // a Food at a life one shown burn spell can take: eaten in the bot's own main phase, before its mana goes elsewhere (score.ts, life.ts#outOfBurnReach)
  if (def.sorcerySpeed !== true && isMain(w) && outOfBurnReach(ctx, summarize(def.effect).lifeGain)) return true;
  if (def.sorcerySpeed !== true) return w === 'oppEnd';
  if (!isMain(w)) return false;
  return handCosts(ctx).every((h) => !payable(units, h) || payableThen(units, cost, [], h));
}

/**
 * A Blood token's rummage ("{1}, {T}, Discard a card, Sacrifice this token: Draw a card.", CR 111.10o): at the end of the opponent's turn, when the card
 * the bot would discard (`cardsToShed`) is a land it can spare, five or more lands being on its battlefield. Scored like a card drawn at that moment.
 */
function bloodRummage(ctx: Ctx, source: ObjectId, def: Activated, w: Window): boolean {
  if (w !== 'oppEnd' || def.isMana || !spareTokenKind(ctx, source)) return false;
  const other = def.cost.other ?? [];
  const discard = other.filter((p) => p.kind === 'discard');
  if (discard.length !== 1 || !other.every((p) => p.kind === 'discard' || p.kind === 'tapUntapped' || (p.kind === 'sacrifice' && p.self === true))) return false;
  const d = discard[0]!;
  if (d.kind !== 'discard' || d.count !== 1 || d.filter !== undefined || d.random === true || !other.some((p) => p.kind === 'sacrifice')) return false;
  const s = summarize(def.effect);
  if (s.draws !== 1 || s.uses.length > 0 || s.other > 0 || !safeToDraw(ctx, 1) || battlefield(ctx, ctx.me, 'Land').length < 5) return false;
  const shed = cardsToShed(ctx, hand(ctx, ctx.me), 1)[0];
  return shed !== undefined && (ctx.chars(shed)?.types.includes('Land') ?? false);
}

/** A noncreature artifact token (Clue, Food, Blood, Map): it is there to be cashed in. */
function spareTokenKind(ctx: Ctx, source: ObjectId): boolean {
  const o = ctx.view.objects[source];
  const c = ctx.chars(source);
  return (o?.kind === 'token' || ctx.view.defs[o?.defId ?? '']?.isToken === true) && (c?.types.includes('Artifact') ?? false) && !c?.types.includes('Creature');
}

/**
 * A land's "sacrifice this: destroy target land" ability (Strip Mine, Wasteland, Ghost Quarter, Field of Ruin, Tectonic Edge; CR 701.8) whose best target
 * is an opponent's utility land (value.ts#utilityLand): a land for a land that does much more than make one mana. Never for a plain land.
 */
function killsUtilityLand(ctx: Ctx, source: ObjectId, def: Activated): boolean {
  if (!ctx.chars(source)?.types.includes('Land')) return false;
  const u = summarize(def.effect).uses.find((x) => x.kind === 'destroy' && x.polarity === 'harm' && x.spec.kind === 'object');
  if (!u) return false;
  const t = bestPick(ctx, u, source)?.targets[0];
  if (t?.kind !== 'object' || controller(ctx, t.id) === ctx.me) return false;
  const c = ctx.chars(t.id);
  return c !== undefined && c !== null && utilityLand(c);
}

/** The most life a removal may pay back for a creature whose own "sacrifice this" ability the bot uses in response instead (`lifeBackOnly`). */
const LIFE_BACK_GIVEN_UP = 2;

function scoreActivate(ctx: Ctx, source: ObjectId, def: Activated, w: Window): number {
  if (bloodRummage(ctx, source, def, w)) return 4;
  if (!eventComing(ctx, def, w)) return 0;
  const spent = ctx.spend;
  const activating = ctx.activating;
  const selfSacrifice = !def.isMana && !cheapCost(def) && sacrificesOnlySelf(def) && !fetchesLand(ctx, source, def);
  const removes = removesOf(source, def.cost.other ?? []);
  ctx.spend = { cost: (def.cost.mana ?? []).filter((m) => m.kind !== 'variable'), ...(selfSacrifice ? { source } : {}), ...(removes ? { removes } : {}) };
  ctx.activating = source;
  try {
    // a "sacrifice this" ability of a permanent that is lost anyway (the target of a removal, CR 608.2b): its effect for free (Mogg Fanatic)
    if (selfSacrifice && ctx.chars(source)?.types.includes('Creature') && lostAnyway(ctx, source)) {
      const free = outletScore(ctx, source, def, w, [source]);
      if (free > 0) return free;
    }
    // ... and one a removal takes paying back only a little life (Swords to Plowshares on Sakura-Tribe Elder): the land is worth more than the life
    const lifeBack = selfSacrifice && ctx.chars(source)?.types.includes('Creature') ? lifeBackOnly(ctx, source) : undefined;
    if (lifeBack !== undefined && lifeBack <= LIFE_BACK_GIVEN_UP) {
      const free = outletScore(ctx, source, def, w, [source]);
      if (free > 0) return free;
    }
    // a Clue or Food token an opponent's spell is about to destroy or exile: cashed in first, in response (CR 111.10b, 111.10f)
    if (selfSacrifice && spareTokenKind(ctx, source) && lostAnyway(ctx, source)) {
      const free = outletScore(ctx, source, def, w, [source]);
      if (free > 0) return free;
    }
    if ((selfSacrifice || exilesOnlySelf(def)) && w === 'response') {
      const answer = graveyardAnswer(ctx, def);
      if (answer > 0) return 100 + answer;
    }
    const score = scoreActivateOf(ctx, source, def, w, selfSacrifice);
    if (selfSacrifice && score > 0 && score < 500 && (spareRock(ctx, source, def, w) || spareToken(ctx, source, def, w))) return score;
    // a "sacrifice this" ability is used for the win, or to stay in the game (500, rescue.ts#savesLife), only: the permanent is gone for good (CR 701.21a, 704.5a);
    // a land that destroys a land (Strip Mine, Ghost Quarter, Field of Ruin) is also traded for an opponent's utility land
    // ... and for a protection that saves the bot's creature clearly worth more from the opponent's removal on the stack (Benevolent Bodyguard)
    return selfSacrifice && score < 500 && !tradesUp(ctx, source, def) && !killsUtilityLand(ctx, source, def) && !savesUp(ctx, source, def) ? 0 : score;
  } finally { ctx.spend = spent; ctx.activating = activating; }
}

/**
 * An ability whose whole effect is a delayed trigger for this turn that waits for an event ("{1}{W}{B}: Whenever you gain life this turn, each opponent
 * loses that much life", Vizkopa Guildmage; CR 603.7a, 603.7c): it does something only if that event still happens this turn. Used before the bot's own
 * attack only, and for "whenever you gain life" only when one of its creatures that can attack has lifelink (CR 702.15b). True for any other ability.
 */
function eventComing(ctx: Ctx, def: Activated, w: Window): boolean {
  const steps = def.effect?.steps ?? [];
  const waits = steps.length > 0 && steps.every((st) => st.op === 'delay' && (st as { when?: { at?: string } }).when?.at === 'event'
    && (st as { duration?: { d?: string } }).duration?.d === 'endOfTurn');
  if (!waits) return true;
  if (w !== 'myMain1') return false;
  const gain = steps.some((st) => { const e = (st as { when?: { event?: { ev?: string; change?: string } } }).when?.event; return e?.ev === 'life' && e.change === 'gain'; });
  return !gain || creatures(ctx, ctx.me).some((id) => canTapToAttack(ctx, id) && kw(ctx, id, 'lifelink'));
}

/** The ability's whole effect is "Untap ~." (CR 701.26a). */
function untapsOnlySelf(def: Activated): boolean {
  const steps = def.effect?.steps ?? [];
  return steps.length > 0 && steps.every((st) => st.op === 'untap' && (st as { what?: { ref?: string } }).what?.ref === 'self');
}

/** Every effect of the program is "target creature can't be blocked" for the turn. */
function evasionOnly(program: Activated['effect']): boolean {
  if (!program || program.steps.length === 0) return false;
  return program.steps.every((st) => st.op === 'effect' && st.effects.length > 0 && st.effects.every((e) => {
    const r = e as { s?: string; mode?: string; action?: string; subject?: { ref?: string } };
    return r.s === 'restrict' && r.mode === 'cant' && r.action === 'beBlocked' && r.subject?.ref === 'target';
  }));
}

/** One of the bot's creatures that could attack now would be stopped by the opponent's blockers (attack.ts#safeAttack). */
function evasionHelps(ctx: Ctx): boolean {
  return creatures(ctx, ctx.me).some((id) => canTapToAttack(ctx, id) && pt(ctx, id).power > 0 && !safeAttack(ctx, fighter(ctx, id)));
}

/**
 * Paying a "can't be blocked" activation before combat (its mana, and the source itself when the cost taps it: Access Tunnel, Rogue's Passage) would leave
 * a spell the bot can cast this turn unpaid, a card in its hand or its commander (CR 903.8, the tax included), whose cast is worth something: the creature
 * or spell stays on the battlefield, the extra damage is one hit.
 */
function evasionCostsCast(ctx: Ctx, source: ObjectId, def: Activated): boolean {
  const mana = def.cost.mana ?? [];
  if (mana.length === 0 && def.cost.tap !== true) return false;
  const units = manaUnits(ctx);
  const left = paidFrom(manaUnits(ctx, def.cost.tap === true ? new Set([source]) : undefined), mana);
  if (left === null) return false;
  const own = (id: ObjectId): boolean => ctx.view.objects[id]?.owner === ctx.me && ctx.view.objects[id]?.kind === 'card';
  for (const id of [...hand(ctx, ctx.me), ...(ctx.view.zones.command ?? []).filter(own)]) {
    const c = ctx.chars(id);
    if (!c || c.types.includes('Land') || !c.manaCost || c.manaCost.length === 0) continue;
    const tax = castTax(ctx, id);
    const cost = [...c.manaCost.filter((m) => m.kind !== 'variable'), ...(tax > 0 ? [{ kind: 'generic' as const, amount: tax }] : [])];
    if (!payable(units, cost) || payable(left, cost)) continue;
    if (scoreCast(ctx, id, 0, 'myMain2') > 0) return true;
  }
  return false;
}

/** Lands after which a mana rock's mana is no longer needed (`spareRock`). */
const SPARE_ROCK_LANDS = 6;

/**
 * A mana rock's "{1}, {T}, Sacrifice ~: Draw a card." (Mind Stone, Commander's Sphere; Horizon Canopy; CR 602.2, 701.21a): a noncreature permanent whose
 * other abilities are all mana abilities, cashed in for its cards at the end of the opponent's turn once the bot's lands alone cast every card in its hand.
 */
function spareRock(ctx: Ctx, source: ObjectId, def: Activated, w: Window): boolean {
  if (w !== 'oppEnd') return false;
  const c = ctx.chars(source);
  if (!c || c.types.includes('Creature')) return false;
  if (!(c.abilities ?? []).every(({ def: d }) => d === def || (d.kind === 'activated' && d.isMana === true))) return false;
  const s = summarize(def.effect);
  if (s.manual || s.draws <= 0 || s.uses.length > 0 || s.losses.length > 0 || s.other > 0) return false;
  // a land that cashes itself in (Horizon Canopy, the Horizon lands) counts as one of the lands: the others left must be enough
  const lands = battlefield(ctx, ctx.me, 'Land').length - (c.types.includes('Land') ? 1 : 0);
  return lands >= SPARE_ROCK_LANDS && hand(ctx, ctx.me).every((h) => (ctx.chars(h)?.manaValue ?? 0) <= lands);
}

/**
 * A "sacrifice this" ability that exiles a graveyard (Tormod's Crypt: "exile target player's graveyard"; Relic of Progenitus: "exile all graveyards") while
 * an opponent's spell or ability on top of the stack would bring back or put to use a card from a graveyard (Reanimate, Unburial Rites): exiling the card
 * first leaves it without its target (CR 608.2b). What that card is worth (targets.ts#graveyardWorth), less, for "all graveyards", what the bot's own
 * graveyard loses with it; 0 otherwise. "Target player's graveyard" counts only a card in an opponent's graveyard (the target goes to the opponent).
 */
function graveyardAnswer(ctx: Ctx, def: Activated): number {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) === ctx.me) return 0;
  const moves = (def.effect?.steps ?? []).filter((st) => st.op === 'move' && st.what.ref === 'each' && st.what.filter?.zone === 'graveyard' && st.to.zone === 'exile');
  if (moves.length === 0) return 0;
  const all = moves.some((st) => st.op === 'move' && st.what.ref === 'each' && st.what.filter?.owner === undefined);
  const aimed = new Set<ObjectId>();
  for (const u of stackSummary(ctx, top).uses) {
    if (u.polarity !== 'help' || (u.kind !== 'reanimate' && u.kind !== 'return')) continue;
    for (const t of chosenTargets(ctx, top, u.spec.id)) {
      const o = t.kind === 'object' ? ctx.view.objects[t.id] : undefined;
      if (o?.zone === 'graveyard' && (all || o.owner !== ctx.me)) aimed.add(t.id);
    }
  }
  // an Aura that returns the creature card it enchants (Animate Dead, Dance of the Dead): as a spell its target is that card (CR 303.4a, 115.1b); its
  // enter trigger returns the card it is attached to. Exiling the card first leaves the spell without its target, or the trigger with nothing to return.
  const info = ctx.view.objects[top]?.stack;
  const aura = info?.kind === 'spell' ? top : info?.kind === 'triggered' ? info.sourceId : undefined;
  if (aura !== undefined && reanimatingAura((ctx.chars(aura)?.abilities ?? []).map((a) => a.def))) {
    const cards = info?.kind === 'spell' ? (info.targets ?? []).flat().flatMap((t) => (t.kind === 'object' ? [t.id] : [])) : [ctx.view.objects[aura]?.attachedTo];
    for (const id of cards) {
      const o = typeof id === 'string' ? ctx.view.objects[id] : undefined;
      if (o?.zone === 'graveyard' && (all || o.owner !== ctx.me)) aimed.add(id as ObjectId);
    }
  }
  if (aimed.size === 0) return 0;
  const worth = [...aimed].reduce((n, id) => n + graveyardWorth(ctx, id), 0);
  const own = all ? (ctx.view.zones.graveyard[ctx.me] ?? []).filter((id) => !aimed.has(id)).reduce((n, id) => n + graveyardWorth(ctx, id), 0) : 0;
  return Math.max(0, worth - own);
}

/**
 * A "sacrifice this" ability whose effect does away with an opponent's permanent clearly worth more than the source (Vampire Hexmage removing every
 * loyalty counter from a planeswalker, CR 704.5i): the trade is worth making. Only a destroy, exile or counter removal that leaves the target dead or
 * gone counts (its pick scores at least the target's whole value).
 */
function tradesUp(ctx: Ctx, source: ObjectId, def: Activated): boolean {
  const s = summarize(def.effect);
  if (s.uses.length !== 1) return false;
  const u = s.uses[0]!;
  if (u.polarity !== 'harm' || !['destroy', 'exile', 'removeCounters'].includes(u.kind)) return false;
  const pick = bestPick(ctx, u, source);
  const hit = pick?.targets.find((t) => t.kind === 'object');
  if (!pick || !hit || hit.kind !== 'object' || controller(ctx, hit.id) === ctx.me) return false;
  // a planeswalker left on the battlefield gains its controller something every turn: gone for a creature of about its worth is a good trade
  const margin = ctx.chars(hit.id)?.types.includes('Planeswalker') ? 0 : 2;
  return pick.score >= value(ctx, hit.id) && value(ctx, hit.id) > value(ctx, source) + margin;
}

/**
 * A "sacrifice this" ability that gives another creature of the bot's protection, hexproof or indestructible (Benevolent Bodyguard, CR 702.16b, 702.11b)
 * while an opponent's spell or ability on the stack would take that creature (CR 608.2b): the trade is worth making when the creature saved is worth
 * clearly more than the source (`saveGain` scores a creature it saves at that creature's whole value).
 */
function savesUp(ctx: Ctx, source: ObjectId, def: Activated): boolean {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) === ctx.me) return false;
  const s = summarize(def.effect);
  if (s.uses.length !== 1) return false;
  const u = s.uses[0]!;
  if (u.polarity !== 'help' || (u.kind !== 'grant' && u.kind !== 'pump')) return false;
  const pick = bestPick(ctx, u, source);
  const hit = pick?.targets.find((t) => t.kind === 'object');
  if (!pick || !hit || hit.kind !== 'object' || hit.id === source || controller(ctx, hit.id) !== ctx.me) return false;
  return pick.score >= value(ctx, hit.id) && value(ctx, hit.id) > value(ctx, source) + 2;
}

/**
 * Whether the opponent's creatures could kill the bot on their next turn without `gone` (two players, CR 506-510): each of the bot's creatures stops
 * the biggest attacker it could block; a creature that never attacks (defender, Pacifism) is left out. Poison is not counted.
 */
function crackBackKills(ctx: Ctx, gone: ReadonlySet<ObjectId>): boolean {
  const hits = creatures(ctx, ctx.opp).filter((id) => !gone.has(id) && !neverAttacks(ctx, id))
    .map((id) => { const f = fighter(ctx, id); return { id, life: toPlayer(f, f.power * (f.double ? 2 : 1)).life }; })
    .sort((a, b) => b.life - a.life);
  const used = new Set<ObjectId>();
  let through = 0;
  for (const h of hits) {
    const b = creatures(ctx, ctx.me).find((x) => !used.has(x) && couldBlock(ctx, x, h.id));
    if (b !== undefined) used.add(b); else through += h.life;
  }
  return through > 0 && through >= life(ctx, ctx.me);
}

/**
 * Whether an ability that removes one of the opponent's creatures (destroy, exile, bounce, steal, damage; an edict takes the creature the opponent would
 * give up, the least valuable one, CR 701.21a) on the bot's own turn turns their next attack from lethal into not lethal.
 */
function savesFromCrackBack(ctx: Ctx, s: ReturnType<typeof summarize>): boolean {
  if (!isMyTurn(ctx) || multi(ctx) || !crackBackKills(ctx, new Set())) return false;
  const theirs = creatures(ctx, ctx.opp);
  const targetable = theirs.filter((id) => !kw(ctx, id, 'hexproof') && !kw(ctx, id, 'shroud'));
  const out: ObjectId[] = [];
  for (const u of s.uses) {
    if (u.polarity !== 'harm') continue;
    if (u.kind === 'sacrifice' && u.filter !== undefined && theirs.length > 0) out.push(theirs.reduce((a, b) => (value(ctx, b) < value(ctx, a) ? b : a)));
    else if (['destroy', 'exile', 'bounce', 'steal'].includes(u.kind)) out.push(...targetable.filter((id) => !(u.kind === 'destroy' && kw(ctx, id, 'indestructible'))));
    else if (u.kind === 'damage' && u.amount > 0) out.push(...targetable.filter((id) => pt(ctx, id).toughness - (ctx.view.objects[id]?.damage ?? 0) <= u.amount && !kw(ctx, id, 'indestructible')));
  }
  return out.some((id) => !crackBackKills(ctx, new Set([id])));
}

/** A top-level "target player mills N cards" (CR 701.17a) with N at least the library of an opponent who is the only one left. */
function millsOut(ctx: Ctx, program: Activated['effect']): boolean {
  if (multi(ctx) || !program) return false;
  const players = new Set(program.targets.filter((t) => t.kind === 'player' && t.players?.who !== 'you').map((t) => t.id));
  const n = libraryCount(ctx, ctx.opp);
  return program.steps.some((st) => st.op === 'mill' && typeof st.who === 'object' && st.who !== null && 'ref' in st.who && st.who.ref === 'target'
    && players.has(st.who.id) && qty(st.count) >= n);
}

/**
 * A loyalty ability that wins the game on the spot (CR 104.2a, 104.3e) against the only opponent: "each opponent who doesn't control a legendary creature
 * or planeswalker loses the game" when that opponent controls none (Nicol Bolas, Dragon-God's -8), or "draw seven cards, then if your library has no
 * cards in it, you win the game" when the draws empty the bot's library (Jace, Wielder of Mysteries' -8). From public information only: the
 * opponent's battlefield and the bot's own library size. Not against an opponent who can't lose, nor when the bot's opponents can't win.
 */
function winsOutright(ctx: Ctx, program: Activated['effect']): boolean {
  if (multi(ctx) || !program) return false;
  const texts = (p: string): string => battlefield(ctx, p).map((id) => ctx.view.defs[ctx.view.objects[id]?.defId ?? '']?.faces.map((f) => f.oracleText ?? '').join('\n') ?? '').join('\n');
  if (/\bYou can't lose the game\b|\bYour opponents can't win the game\b/.test(texts(ctx.opp))) return false;
  const emptyLibrary = (c: unknown): boolean => {
    const r = c as { cond?: string; of?: { cond?: string; of?: { ref?: string; filter?: { zone?: unknown; owner?: unknown } } } };
    return r.cond === 'not' && r.of?.cond === 'exists' && r.of.of?.ref === 'each' && r.of.of.filter?.zone === 'library' && r.of.of.filter.owner === 'you';
  };
  let drawn = 0;
  for (const st of program.steps) {
    if (st.op === 'draw' && st.who.ref === 'you') drawn += qty(st.count);
    if (st.op === 'loseGame') {
      const who = st.who as { ref?: string; who?: string; filter?: ObjectFilter; opponents?: true; none?: true };
      if (who.ref === 'each' && who.who === 'opponent') return true;
      if (who.ref === 'controlsAny' && who.opponents && who.none && !battlefield(ctx, ctx.opp).some((id) => matches(ctx, id, who.filter)
        && (who.filter?.supertypes ?? []).every((t) => (ctx.chars(id)?.supertypes ?? []).includes(t as never)))) return true;
    }
    if (st.op === 'if' && emptyLibrary(st.cond) && st.then.some((t) => t.op === 'winGame' && t.who.ref === 'you') && drawn >= libraryCount(ctx, ctx.me)) return true;
  }
  return false;
}

/**
 * The bot's planeswalker at `after` loyalty dies to the opponent's next attack (their creatures' power, less the biggest ones the bot's own creatures can
 * block), while the biggest plus ability of the same planeswalker lifts it out of reach. Only for abilities that leave the board as it is (no tokens, no
 * creature removed), whose effect on that attack the estimate can't see.
 */
function leavesWalkerToDie(ctx: Ctx, source: ObjectId, s: ReturnType<typeof summarize>, after: number): boolean {
  if (multi(ctx) || s.tokens > 0 || s.sweeps.length > 0 || s.sweepDamage > 0 || s.uses.some((u) => u.polarity === 'harm' && u.spec.kind !== 'player')) return false;
  const now = ctx.view.objects[source]?.counters['loyalty'] ?? 0;
  const plus = Math.max(0, ...(ctx.chars(source)?.abilities ?? []).map(({ def: d }) => (d.kind === 'activated' && (d.cost.loyalty ?? 0) > 0 ? d.cost.loyalty! : 0)));
  if (plus <= 0) return false;
  const powers = creatures(ctx, ctx.opp).filter((id) => !kw(ctx, id, 'defender')).map((id) => pt(ctx, id).power).filter((n) => n > 0).sort((a, b) => b - a);
  const threat = powers.slice(creatures(ctx, ctx.me).length).reduce((n, p) => n + p, 0);
  return threat >= after && threat < now + plus;
}

/**
 * "For each planeswalker you control, you may activate one of its loyalty abilities once this turn as though none of its loyalty abilities have been
 * activated this turn" (The Chain Veil; a rule `additionalActivation` with the keyword `loyalty` until end of turn, CR 606.3, 602.5b): loyalty abilities
 * are activated only in their controller's main phase (CR 606.3), so it is worth something only there, and only with a planeswalker on the bot's
 * battlefield to use it. Undefined for any other ability.
 */
function loyaltyAgainScore(ctx: Ctx, def: Activated, w: Window): number | undefined {
  const steps = def.effect?.steps ?? [];
  const only = steps.length === 1 && steps[0]!.op === 'effect' && (steps[0] as { effects?: readonly { s?: string; rule?: string; keyword?: string }[] }).effects?.every((e) => e.s === 'rule' && e.rule === 'additionalActivation' && e.keyword === 'loyalty') === true;
  if (!only) return undefined;
  if (!isMain(w)) return 0;
  const walkers = battlefield(ctx, ctx.me).filter((id) => ctx.chars(id)?.types.includes('Planeswalker') && (ctx.view.objects[id]?.counters['loyalty'] ?? 0) > 0);
  return walkers.length === 0 ? 0 : 10 + 10 * walkers.length;
}

/** An effect that only harms the opponent's things: removal, damage, bounce (no cards drawn, no tokens, nothing for the bot). */
function onlyHarm(s: ReturnType<typeof summarize>): boolean {
  return s.uses.length > 0 && s.uses.every((u) => u.polarity === 'harm') && s.draws === 0 && s.tokens === 0 && s.lifeGain === 0 && s.other === 0;
}

/**
 * A minus that would use the bot's planeswalker up while a plus of the same planeswalker, activated first, keeps it alive through the same minus: the
 * planeswalker may activate another loyalty ability this turn after this one (Oath of Teferi, The Chain Veil; CR 606.3, 602.5b), read as whether a loyalty
 * ability of it would still be listed with one more activation counted. The plus goes first and the minus follows at the next priority (CR 704.5i).
 */
function plusFirstKeepsWalker(ctx: Ctx, source: ObjectId, def: Activated, now: number): boolean {
  const cost = def.cost.loyalty ?? 0;
  if (cost >= 0 || def.cost.loyaltyX) return false;
  const plus = Math.max(0, ...(ctx.chars(source)?.abilities ?? []).map(({ def: d }) => (d.kind === 'activated' && (d.cost.loyalty ?? 0) > 0 ? d.cost.loyalty! : 0)));
  if (plus <= 0 || now + plus + cost <= 0) return false;
  const key = `${source}|loyalty`;
  const used = ctx.state.turnActivations[key] ?? 0;
  const later = { ...ctx.state, turnActivations: { ...ctx.state.turnActivations, [key]: used + 1 } };
  return legalActions(later, ctx.me).some((x) => x.action.type === 'activate' && x.action.source === source && isLoyaltyKey(ctx, source, x.action.ability));
}
function isLoyaltyKey(ctx: Ctx, source: ObjectId, key: string): boolean {
  const d = findAbility(ctx.state, source, key)?.def;
  return d?.kind === 'activated' && (d.isLoyalty === true || d.cost.loyalty !== undefined);
}

function scoreActivateOf(ctx: Ctx, source: ObjectId, def: Activated, w: Window, selfSacrifice: boolean): number {
  const crew = def.isMana ? undefined : crewPart(def); // crew and saddle (CR 702.122, 702.171): crew.ts
  if (crew) return scoreCrew(ctx, source, crew, w);
  if (!def.isMana && isStation(def)) return scoreStation(ctx, source, w); // station (CR 702.184): station.ts
  const animation = selfAnimation(def); // "this land becomes a 2/2 creature until end of turn" (animate.ts)
  if (animation) return scoreSelfAnimation(ctx, source, def, animation, w);
  // a "can't search libraries" effect (Leonin Arbiter): the land would be sacrificed for nothing; it waits until the effect is gone (CR 701.23a)
  if (!def.isMana && fetchesLand(ctx, source, def) && cantSearchLibraries(ctx.state, ctx.me)) return 0;
  if (!def.isMana && fetchesLand(ctx, source, def) && libraryCount(ctx, ctx.me) > 0 && !keepsKnownTop(ctx, def) && landfallOut(ctx, w)) return 400;
  if (!def.isMana && fetchesLand(ctx, source, def)) return libraryCount(ctx, ctx.me) > 0 && !keepsKnownTop(ctx, def) ? 2 : 0;
  if (!def.isMana && handsOnBurden(ctx, source, def)) return isMain(w) ? 40 : 0;
  // an artifact the token brings straight back (Sword of the Meek for Thopter Foundry, combos.ts#returnsWithToken): a Thopter and a life for each {1}
  // left at the opponent's end step, when the mana would otherwise empty unused (CR 106.4)
  const back = w === 'oppEnd' && !def.isMana ? comesBackFodder(ctx, source, def) : [];
  if (back.length > 0) return outletScore(ctx, source, def, w, back);
  const fodder = outletFodder(ctx, source, def);
  if (fodder !== undefined && outletLethal(ctx, source, def)) return LETHAL;
  if (fodder !== undefined && outletDrainLethal(ctx, source, def)) return LETHAL;
  if (fodder !== undefined) return outletScore(ctx, source, def, w, fodder);
  const cycling = cyclingScore(ctx, source, def, w);
  if (cycling !== undefined) return cycling;
  const fromHand = discardSelfScore(ctx, source, def, w);
  if (fromHand !== undefined) return fromHand;
  const madness = discardOutletScore(ctx, source, def, w);
  if (madness !== undefined) return madness;
  const shield = def.isMana ? undefined : energyShield(ctx, source, def);
  if (shield !== undefined) return shield;
  if (def.isMana || (!cheapCost(def) && !freeCounterCost(ctx, def) && !lifeCost(def) && !energyCost(ctx, def) && !selfSacrifice)) return 0;
  // "{3}: Untap ~." while ~ is untapped (Basalt Monolith): it does nothing, or only gives back the mana tapping ~ paid for it (CR 701.26a), again and again
  if (untapsOnlySelf(def) && ctx.view.objects[source]?.tapped !== true) return 0;
  // "Activate only if ..." that the engine can't check: the controller would have to attest it (CR 602.5b); the bot never attests anything.
  if (def.onlyIf && asksByHand(def.onlyIf)) return 0;
  const again = loyaltyAgainScore(ctx, def, w);
  if (again !== undefined) return again;
  const program = def.effect;
  const s = summarize(program);
  if (s.manual) return 0;
  const lasting = energyThisTurn(ctx, source, def);
  if (lasting !== undefined) return lasting;
  if (onlyIfNoSpellCast(program) && (ctx.state.players.find((p) => p.id === ctx.me)?.turnStats.spellsCast ?? 0) > 0) return 0;
  const copy = ctx.view.objects[source]?.zone === 'graveyard' ? selfTokenCopy(program) : undefined;
  if (copy !== undefined) return selfCopyScore(ctx, source, copy, w);
  // CR 701.37a: monstrosity does nothing to a creature that is already monstrous
  if (ctx.view.objects[source]?.monstrous === true && program?.steps.some((st) => st.op === 'action' && st.action === 'monstrosity')) return 0;
  // CR 701.37a, 107.3a: "Monstrosity X" with mana for X = 0 only makes the creature monstrous with no counters, and it can't become monstrous again later
  if (program?.steps.some((st) => st.op === 'action' && st.action === 'monstrosity' && (st as { n?: { q?: string } }).n?.q === 'X') && largestX(def.cost.mana ?? [], availableMana(ctx, ctx.me)) < 1) return 0;
  // CR 701.46a: "Adapt N" puts counters only on a creature with no +1/+1 counters, so an ability that only adapts does nothing once it has one, unless
  // a mark this turn lets it adapt as though it had none (Biomancer's Familiar)
  if (adaptsInVain(ctx, source, program)) return 0;
  // CR 701.34a: an ability that only proliferates does nothing for the bot while no counter on the battlefield or on a player would help it
  if (program !== undefined && program.steps.length > 0 && program.steps.every((st) => st.op === 'action' && st.action === 'proliferate') && !proliferateHelps(ctx)) return 0;
  // "each player draws", "target player draws": never deck itself (CR 121.4, 704.5b); a targeted draw that decks an opponent is aimed at them (targets.ts)
  // a loyalty ability that wins the game outright, even by drawing the bot's library empty (Jace, Wielder of Mysteries' -8)
  if ((def.isLoyalty || def.cost.loyalty !== undefined) && winsOutright(ctx, program)) return LETHAL;
  if (!safeToDraw(ctx, possibleDraws(s)) && !(safeToDraw(ctx, ownDraws(s)) && s.uses.some((u) => u.kind === 'draw' && (bestPick(ctx, u, source)?.score ?? 0) >= LETHAL))) return 0;
  const o = ctx.view.objects[source];
  // "Regenerate ~" only when it is about to be destroyed; Maze of Ith when an attacker is about to hit (rescue.ts)
  const regen = regenerateScore(ctx, program, source);
  if (regen !== undefined) return regen;
  const flip = transformSaveScore(ctx, program, source); // "Transform this creature" to a face that survives the damage aimed at it (save.ts)
  if (flip !== undefined) return flip;
  const save = saveScore(ctx, program); // "Regenerate target creature": only against a removal on the stack (save.ts)
  if (save !== undefined) return save;
  const teamRegen = teamRegenScore(ctx, program); // "Regenerate each creature you control" (save.ts)
  if (teamRegen !== undefined) return teamRegen;
  const rescue = rescueScore(ctx, program, def.cost.tap === true && (def.cost.mana ?? []).length === 0 && !ctx.chars(source)?.types.includes('Creature'), source);
  if (rescue !== undefined) return rescue;
  // counters removed from a creature that is lost anyway cost nothing (CR 602.2b, 704.5f): their damage is used now, at any target, before it goes
  if (removesOf(source, def.cost.other ?? []) !== undefined && !def.sorcerySpeed && lostAnyway(ctx, source)) {
    const now = scoreProgramWithModes(ctx, program, source, { window: w, sorcery: true });
    if (now > 0) return now;
  }
  if (shrinksAttackerForFace(ctx, source, def, s)) return 0;
  if (def.isLoyalty || def.cost.loyalty !== undefined) {
    // CR 606: one loyalty ability per turn; the bot prefers the ones that keep the planeswalker alive.
    const now = o?.counters['loyalty'] ?? 0;
    const after = now + (def.cost.loyalty ?? 0);
    // "-X" (CR 606.4, 107.3a): read at the largest X the loyalty pays for; the X itself is chosen when it is announced (answers.ts#chooseNumber)
    const eff = scoreProgramWithModes(ctx, program, source, { window: isMain(w) ? 'myMain2' : w, sorcery: true }, def.cost.loyaltyX ? now : 0);
    // a loyalty ability that wins the game outranks every other (CR 104.3a): before combat, a boost that makes the attack lethal counts too
    if (eff >= LETHAL || (w === 'myMain1' && scoreProgramWithModes(ctx, program, source, { window: w, sorcery: true }) >= LETHAL)) return LETHAL;
    // "target player mills N cards" with N at least an opponent's whole library: that player loses at their next draw (CR 121.4, 704.5b)
    if (millsOut(ctx, program)) return LETHAL - 100;
    // a minus that uses the planeswalker up is still worth it when it takes away the attack that would kill the bot next turn (CR 704.5a, 704.5i)
    if (after <= 0 && eff < 30 && !(eff > 0 && savesFromCrackBack(ctx, s))) return 0;
    // with a second loyalty activation this turn, the plus comes first so the same minus leaves the planeswalker on the battlefield (CR 606.3, 704.5i)
    if (after <= 0 && plusFirstKeepsWalker(ctx, source, def, now)) return 1;
    // a removal that uses the planeswalker up, short of saving the bot from the next attack: only for a target worth more than the planeswalker it gives up
    // (Gideon Blackblade at 6 is not spent on a Raging Goblin; CR 704.5i)
    if (after <= 0 && onlyHarm(s) && eff < 30 + value(ctx, source) && !(eff > 0 && savesFromCrackBack(ctx, s))) return 0;
    if (eff <= 0 && (def.cost.loyalty ?? 0) < 0) return 0;
    // a minus that leaves the planeswalker to die to the attack it faces, when a plus keeps it out of reach (CR 306.8, 704.5i)
    if (after < now && eff < 30 && leavesWalkerToDie(ctx, source, s, after)) return 1;
    // "each player discards a card" against an empty hand: the bot's best card for a loyalty counter (a counter is worth about a card point)
    if (eff <= 0 && hurtsSelf(ctx, program, Math.max(0, def.cost.loyalty ?? 0) * 1.5)) return 0;
    return 5 + Math.min(eff, 40) + (def.cost.loyalty ?? 0) * 1.5 + (eff > 0 ? 0 : 1);
  }
  // "Unattach" (reconfigure, CR 702.151a): taking it off the bot's own creature undoes what it paid to attach; only off one that never attacks (Pacified)
  if (program !== undefined && program.steps.length > 0 && program.steps.every((st) => st.op === 'attach' && st.to === null && (st.what as { ref?: string }).ref === 'self')) {
    const on = o?.attachedTo;
    return on !== undefined && creatures(ctx, ctx.me).includes(on) && !neverAttacks(ctx, on) ? 0 : effectScore(ctx, s, source, { window: w, sorcery: true });
  }
  if (s.uses.some((u) => u.kind === 'attach')) {
    // Equip (CR 702.6): onto the best creature, once; moved only when it is wasted where it is (`moveWorthIt`)
    if (!isMain(w)) return 0;
    // with no creature of the bot's left to attack this turn, equipping now only saves next turn's mana: not paid by tapping a creature that could block the
    // opponent's next attack instead (CR 302.6, 502.3, 509.1a; a creature tapped for Springleaf Drum); nor when the one creature to tap is the only one it
    // has, the creature it would equip, which then can neither attack nor block
    if (costTapsCreature(ctx, def.cost.mana ?? []) && (!attackLeft(ctx, w) || untappedCreatureCount(ctx) <= 1)) return 0;
    // the cheapest of the source's attach abilities: Cranial Plating's Equip {1} rather than its "{B}{B}: Attach" (CR 702.6a, 602.1)
    if (cheaperAttach(ctx, source, def)) return 0;
    const mine = creatures(ctx, ctx.me);
    if (o?.attachedTo && mine.includes(o.attachedTo) && !moveWorthIt(ctx, source, o.attachedTo, w)) return 0;
    if (mine.length > 0 && alreadyGiven(ctx, source, program, mine).size === mine.length) return 0; // every creature already has what it gives (again.ts)
    // the Equipment's own draw triggers (Skullclamp: "Whenever equipped creature dies, draw two cards"): not moved when they could empty its library (CR 121.4, 704.5b)
    const triggerDraws = (ctx.chars(source)?.abilities ?? []).reduce((n, ab) => n + (ab.def.kind === 'triggered' ? possibleDraws(summarize(ab.def.effect)) : 0), 0);
    if (!safeToDraw(ctx, triggerDraws)) return 0;
    return effectScore(ctx, s, source, { window: w, sorcery: true });
  }
  // a lasting effect every target it could have already has from this source this turn: nothing new (again.ts)
  if (program?.targets.length === 1) {
    const spec = program.targets[0]!;
    const pool = [...estimatePool(ctx, spec, source).objects, ...((spec.filter as { other?: boolean } | undefined)?.other !== true && matches(ctx, source, spec.filter) ? [source] : [])]; // the source itself may be a target too
    if (pool.length > 0 && alreadyGiven(ctx, source, program, pool).size === pool.length) return 0;
  }
  // "Target creature can't be blocked this turn" (Rogue's Passage, CR 509.1b): only before the bot's own attack, for an attacker blockers would stop
  if (evasionOnly(program) && (w !== 'myMain1' || !evasionHelps(ctx) || evasionCostsCast(ctx, source, def))) return 0;
  // an ability usable once only (exhaust, CR 702.177a, 602.5b) with a part that lasts until end of turn (CR 611.2, 514.2): at the opponent's end step that
  // part is gone before it can matter, so it waits for the bot's own turn
  if (w === 'oppEnd' && def.limit?.per === 'game' && endsThisTurn(program)) return 0;
  // ... and in the bot's own combat, what its +1/+1 counters and keywords change in the source's fight: a win when they make the damage lethal (CR 702.4b)
  if (def.limit?.per === 'game' && endsThisTurn(program) && w === 'myCombat' && isMyTurn(ctx)) {
    const g = onceSelfCombatGain(ctx, source, program);
    if (g >= 2) return 100 + g;
    if (g > 0) return 10 + g; // its counters stay, and the attack hits harder: better spent now than never
  }
  const tapsCreature = def.cost.tap === true && ctx.chars(source)?.types.includes('Creature');
  // A creature that taps for its ability can't attack or block: do it at the end of the opponent's turn, or when it kills something.
  // A boast ability (CR 702.142a) can be activated only in the turn its creature attacked, never at the end of the opponent's turn: scored as at sorcery speed.
  const t = { window: w, sorcery: def.sorcerySpeed === true || (def.keyword === 'boast' && isMyTurn(ctx) && (w === 'myCombat' || w === 'myMain2')), repeatable: def.cost.tap === true && (def.cost.mana ?? []).length === 0 };
  const score = scoreProgramWithModes(ctx, program, source, t);
  // ... unless it is about to be lost anyway (the target of a removal, CR 608.2b): its ability is used now, as at the end of the opponent's turn, before it goes
  if (tapsCreature && w !== 'oppEnd' && lostAnyway(ctx, source)) return Math.max(score, scoreProgramWithModes(ctx, program, source, { ...t, window: 'oppEnd' }));
  if (tapsCreature && w !== 'oppEnd' && score < 25 && !(def.sorcerySpeed === true && score > 0 && spareAfterCombat(ctx, source, w))) return 0;
  const ladder = pumpLadderScore(ctx, source, def, w); // several pumps to win a block (pumpladder.ts)
  if (ladder > score) return ladder;
  if (score <= 0 && spareSelfPump(ctx, source, def, s, w)) return 3;
  // the same with an {X} pump (Kessig Wolf Run), read at the X the spare mana pays (an {X} cost is otherwise read at X = 0, a pump of nothing)
  if (score <= 0) { const x = spareXPump(ctx, source, def, w); if (x > 0 && pumpsPower(program, x)) return 3; }
  return score;
}

/** The program gives a target creature +N/+0 or more at this X ("target creature gets +X/+0", CR 107.3a). */
function pumpsPower(program: Activated['effect'], x: number): boolean {
  return summarize(program, x).uses.some((u) => u.kind === 'pump' && u.polarity === 'help' && u.power > 0);
}

/** The mana a card in the bot's hand that it could still cast this turn needs: the largest mana value of those it can pay for now (spareSelfPump). */
function handManaNeed(ctx: Ctx): number {
  const have = availableMana(ctx, ctx.me);
  return hand(ctx, ctx.me).reduce((n, id) => { const c = ctx.chars(id); return c && !c.types.includes('Land') && c.manaValue <= have ? Math.max(n, c.manaValue) : n; }, 0);
}

/**
 * The X of an "{X}...: target creature gets +X/+0 ..." ability (Kessig Wolf Run; CR 107.3a, 602.2b) the bot pays in its own combat once blockers are
 * declared, for an unblocked attacker, from the mana no card in hand still needs (as firebreathing, `spareSelfPump`): the scorer reads an {X} cost at
 * X = 0, which makes such an ability look like it does nothing. A source that taps for mana and taps to activate pays none of its own cost. 0 outside that
 * window, with no unblocked attacker, with an attack already lethal, or when no X of 1 or more is left over.
 */
export function spareXPump(ctx: Ctx, source: ObjectId, def: Activated, w: Window): number {
  const mana = def.cost.mana ?? [];
  if (w !== 'myCombat' || !isMyTurn(ctx) || ctx.view.turn.step !== 'declareBlockers' || (ctx.view.combat?.damageSteps ?? 0) > 0) return 0;
  if (mana.filter((m) => m.kind === 'variable').length !== 1 || (def.cost.other ?? []).length > 0) return 0;
  const hits = (ctx.view.combat?.attackers ?? []).filter((a) => controller(ctx, a.id) === ctx.me && a.defendingPlayer !== undefined && a.defendingPlayer !== ctx.me);
  if (!hits.some((a) => !a.blocked) || hits.some((a) => lethalTo(ctx, a.defendingPlayer!, total(combatHits(ctx, a.defendingPlayer!, stackBoosts(ctx)))))) return 0;
  const selfMana = def.cost.tap === true && (ctx.chars(source)?.abilities ?? []).some((a) => a.def.kind === 'activated' && a.def.isMana === true) ? 1 : 0;
  return largestX(mana, availableMana(ctx, ctx.me) - selfMana - handManaNeed(ctx));
}

/** A step of the program that lasts until end of turn ("It gains double strike until end of turn", CR 611.2). */
function endsThisTurn(program: Activated['effect']): boolean {
  return (program?.steps ?? []).some((st) => st.op === 'effect' && (st as { duration?: { d?: string } }).duration?.d === 'endOfTurn');
}

/** The combat gain (targets.ts#pumpGain) of the +1/+1 counters an ability puts on its source and the keywords it gives the source until end of turn. */
function onceSelfCombatGain(ctx: Ctx, source: ObjectId, program: Activated['effect']): number {
  let n = 0;
  const keywords: string[] = [];
  for (const st of program?.steps ?? []) {
    const x = st as { op: string; on?: { ref?: string }; kind?: string; count?: unknown; duration?: { d?: string }; effects?: { s?: string; affects?: { ref?: string }; mods?: { add?: { kind?: string; keyword?: string }[] }[] }[] };
    if (x.op === 'putCounters' && x.on?.ref === 'self' && x.kind === '+1/+1' && typeof x.count === 'number') n += x.count;
    if (x.op === 'effect' && x.duration?.d === 'endOfTurn') {
      for (const e of x.effects ?? []) if (e.s === 'continuous' && e.affects?.ref === 'self') for (const m of e.mods ?? []) for (const a of m.add ?? []) if (a.kind === 'keyword' && a.keyword) keywords.push(a.keyword);
    }
  }
  return n === 0 && keywords.length === 0 ? 0 : pumpGain(ctx, source, { power: n, toughness: n }, keywords);
}

/**
 * "Discard a card: ..." (Wild Mongrel, Anje Falkenrath, Merchant of the Vale; CR 602.2, 701.9a) when the card the bot would discard (hand.ts#cardsToShed)
 * has madness and the mana left after the ability's own cost pays its madness cost (CR 702.35a): the discard casts that card cheaply, so the activation is
 * worth that card's cast now. In the bot's main phases, or at the end of the opponent's turn for an instant. Without a madness card, used when the bot's
 * discard payoffs make up for the card (own.ts#discardPayoff). Undefined for any other ability, or when neither holds.
 */
function discardOutletScore(ctx: Ctx, source: ObjectId, def: Activated, w: Window): number | undefined {
  if (def.isMana || def.isLoyalty || def.cost.untap || def.cost.loyalty !== undefined) return undefined;
  const other = def.cost.other ?? [];
  const discard = other.filter((p) => p.kind === 'discard');
  if (discard.length !== 1 || !other.every((p) => p.kind === 'discard' || p.kind === 'tapUntapped')) return undefined;
  const d = discard[0]!;
  if (d.kind !== 'discard' || d.count !== 1 || d.random === true || d.self === true || d.filter !== undefined) return undefined;
  if (!isMain(w) && w !== 'oppEnd') return undefined;
  const s = summarize(def.effect);
  if (s.manual || !safeToDraw(ctx, possibleDraws(s))) return undefined;
  const units = manaUnits(ctx);
  const own = (def.cost.mana ?? []).filter((m) => m.kind !== 'variable');
  const shed = cardsToShed(ctx, hand(ctx, ctx.me), 1, true)[0];
  if (shed === undefined) return undefined;
  const c = ctx.chars(shed);
  if (!c || !payable(units, own)) return undefined;
  const cost = c.keywords.find((k) => k.keyword === 'madness')?.cost?.mana;
  if (cost === undefined || !payableThen(units, own, [], cost) || (w === 'oppEnd' && !c.types.includes('Instant'))) {
    // no madness cast: worth it only when the bot's "whenever you discard" permanents give back more than the card is worth, the ability's own draws
    // counted (Anje Falkenrath with Archfiend of Ifnir out: a -1/-1 counter on each of the opponent's creatures for a card that is replaced)
    const net = discardPayoff(ctx) + possibleDraws(s) * 3 - value(ctx, shed);
    return net > 2 && (w === 'oppEnd' || isMain(w)) ? net : undefined;
  }
  const before = ctx.casting;
  const spent = ctx.spend;
  ctx.casting = shed;
  ctx.spend = { cost: [...own, ...cost.filter((m) => m.kind !== 'variable')], card: shed };
  let worth: number;
  // an outlet that taps (Anje Falkenrath) is used before combat, while it is untapped: the card is weighed as cast after combat
  const as: Window = w === 'myMain1' && def.cost.tap === true ? 'myMain2' : w;
  try { worth = scoreCastOf(ctx, shed, 0, as); } finally { ctx.casting = before; ctx.spend = spent; }
  return worth > 0 ? worth + 1 : undefined;
}

/**
 * "{cost}, Discard this card: ..." from the hand (channel, bloodrush; CR 602.2, 207.2c): the card is spent like a spell cast. A land's ability (channel)
 * is used when it is worth what a spell doing the same would be and the land isn't needed as a land drop: five or more lands in play, or another land in
 * the hand. Any other card's (bloodrush) only when it is worth more than casting the card (a boost that wins the game). Undefined for any other ability.
 */
function discardSelfScore(ctx: Ctx, source: ObjectId, def: Activated, w: Window): number | undefined {
  if (def.isMana || ctx.view.objects[source]?.zone !== 'hand') return undefined;
  const other = def.cost.other ?? [];
  const self = (p: (typeof other)[number]): boolean => p.kind === 'discard' && (p as { self?: boolean }).self === true;
  if (!other.some(self) || !other.every((p) => self(p) || p.kind === 'tapUntapped')) return undefined;
  if (def.onlyIf && asksByHand(def.onlyIf)) return 0;
  const s = summarize(def.effect);
  if (s.manual || !safeToDraw(ctx, possibleDraws(s))) return 0;
  const score = scoreProgramWithModes(ctx, def.effect, source, { window: w, sorcery: def.sorcerySpeed === true });
  const isLand = (id: ObjectId): boolean => ctx.chars(id)?.types.includes('Land') === true;
  if (!isLand(source)) return score > 0 && score > scoreCast(ctx, source, 0, 'myMain2') ? score : 0;
  const spare = battlefield(ctx, ctx.me).filter(isLand).length >= 5 || hand(ctx, ctx.me).some((id) => id !== source && isLand(id));
  return spare ? score : 0;
}

/**
 * A creature's sorcery-speed {T} ability (outlast, CR 702.107a; CR 602.5d) can never wait for the opponent's end step: in the bot's postcombat main phase,
 * a creature that stayed home taps for it when the opponents' creatures could not deal lethal damage on their next attack even without it as a blocker
 * (CR 506.1, 509.1a, 510.1a; it untaps in the bot's next untap step, CR 502.3).
 */
function spareAfterCombat(ctx: Ctx, source: ObjectId, w: Window): boolean {
  if (w !== 'myMain2' || !isMyTurn(ctx)) return false;
  const threat = Math.max(0, ...(multi(ctx) ? ctx.opps : [ctx.opp]).map((p) => creatures(ctx, p).reduce((n, id) => n + Math.max(0, pt(ctx, id).power), 0)));
  return threat < life(ctx, ctx.me) && ctx.view.objects[source]?.tapped !== true;
}

/** How many untapped creatures the bot has. */
const untappedCreatureCount = (ctx: Ctx): number => creatures(ctx, ctx.me).filter((id) => ctx.view.objects[id]?.tapped !== true).length;

/** Another attach ability of the same source that costs less mana and no other cost (Cranial Plating's Equip {1} beside its "{B}{B}: Attach ..."). */
function cheaperAttach(ctx: Ctx, source: ObjectId, def: Activated): boolean {
  const mana = (d: Activated): number => (d.cost.mana ?? []).reduce((n, m) => n + (m.kind === 'generic' ? m.amount : m.kind === 'variable' ? 0 : 1), 0);
  const mine = mana(def);
  return (ctx.chars(source)?.abilities ?? []).some(({ def: d }) => d !== def && d.kind === 'activated' && !d.isMana && (d.cost.other ?? []).length === 0 && d.cost.tap !== true
    && mana(d) < mine && summarize(d.effect).uses.some((u) => u.kind === 'attach'));
}

/**
 * Equipment already on the bot's creature moves (CR 702.6a, 301.5c) only when it is wasted there: its carrier never attacks (a wall, a Pacified creature)
 * and another creature can, or, before combat, it gives haste (CR 702.10b) that a creature which came under the bot's control this turn needs while the
 * carrier did not; and only when the best creature for it is not the carrier.
 */
function moveWorthIt(ctx: Ctx, source: ObjectId, carrier: ObjectId, w: Window): boolean {
  const others = creatures(ctx, ctx.me).filter((id) => id !== carrier);
  if (others.length === 0) return false;
  const want = withGives(ctx, { polarity: 'help', kind: 'attach', amount: 0, power: 0 }, source);
  const fresh = (id: ObjectId): boolean => ctx.view.objects[id]?.controlledSinceTurn === ctx.view.turn.number;
  const wasted = neverAttacks(ctx, carrier) && others.some((id) => !neverAttacks(ctx, id));
  const haste = want.attaches?.haste === true && w === 'myMain1' && !fresh(carrier) && others.some((id) => fresh(id) && !ctx.view.objects[id]?.tapped && !neverAttacks(ctx, id));
  if (!wasted && !haste) return false;
  const t = chooseFrom(ctx, want, { objects: [carrier, ...others], players: [] }, 1, 1).targets[0];
  return t?.kind === 'object' && t.id !== carrier;
}

/**
 * Cycling and typecycling from the hand (CR 702.29a, 702.29e): a card the bot can't use soon is traded for a new one at the end of the opponent's turn,
 * when the mana would go unused anyway (CR 513): a spell whose mana value is beyond the lands it has and the lands in its hand plus one more draw, or a
 * land once it has six or more. Never when the draw would leave the library too thin (CR 121.4, 704.5b). Undefined for any other ability.
 */
function cyclingScore(ctx: Ctx, source: ObjectId, def: Activated, w: Window): number | undefined {
  if (def.prov?.by !== 'keyword' || def.prov.id !== 'cycling' || ctx.view.objects[source]?.zone !== 'hand') return undefined;
  if (w !== 'oppEnd' || !safeToDraw(ctx, 1)) return 0;
  const c = ctx.chars(source);
  if (!c) return 0;
  const isLand = (id: ObjectId): boolean => ctx.chars(id)?.types.includes('Land') === true;
  const inPlay = battlefield(ctx, ctx.me).filter(isLand).length;
  const inHand = hand(ctx, ctx.me).filter((id) => id !== source && isLand(id)).length;
  // a permanent of its own that pays off each cycle or discard (Drake Haven, Archfiend of Ifnir, Lightning Rift): the end of the opponent's turn turns spare
  // cards into that payoff; a land is still kept while lands are few, and a card that is itself such a payoff and castable soon is cast instead
  if (cyclePayoffs(ctx, source) > 0) {
    if (c.types.includes('Land')) return inPlay >= 5 ? 3 : 0;
    return isCyclePayoff(c) && c.manaValue <= inPlay + inHand + 1 ? 0 : 3;
  }
  if (c.types.includes('Land')) return inPlay >= 6 ? 3 : 0;
  if (c.manaValue > inPlay + inHand + 1) return 3;
  return c.types.includes('Creature') && graveyardPlan(ctx, source) && life(ctx, ctx.me) > 5 ? 2 : 0;
}

/**
 * The bot plays for a spell that puts every creature card of its graveyard onto the battlefield (Living End, Living Death; CR 608.2c): it holds one, has
 * one suspended (CR 702.62a), or holds a cascade spell (CR 702.85a) beside a creature card with cycling, the cards such a deck is built from (its Living
 * End is found by cascade, CR 702.85c). Then a creature card cycled at the end of an opponent's turn is a creature on the battlefield later, whatever it
 * costs to cast.
 */
function graveyardPlan(ctx: Ctx, cycler: ObjectId): boolean {
  const own = Object.values(ctx.view.objects).filter((o) => o.owner === ctx.me && o.kind === 'card' && (o.zone === 'hand' || o.zone === 'exile'));
  return own.some((o) => {
    const def = ctx.view.defs[o.defId];
    if (!def) return false;
    if (o.zone === 'hand' && o.id !== cycler && faceChars(def, 0).keywords.some((k) => k.keyword === 'cascade')) return true;
    if (o.zone === 'exile' && !(o.counters?.time ?? 0)) return false;
    const ab = spellAbilityOf(def, 0);
    const steps = ab && ab.kind !== 'manual' ? programOf(ab)?.steps ?? [] : [];
    return steps.some((st) => st.op === 'sacrificeChoice' && (st as { mode?: string }).mode === 'all') && steps.some((st) => st.op === 'move'
      && (st as { what?: { filter?: { zone?: string; types?: string[] } } }).what?.filter?.zone === 'graveyard'
      && ((st as { what?: { filter?: { types?: string[] } } }).what?.filter?.types ?? []).includes('Creature'))
      && steps.some((st) => st.op === 'move' && (st as { to?: { zone?: string } }).to?.zone === 'battlefield');
  });
}

/** A triggered ability "Whenever you cycle or discard a card" or "Whenever a player cycles a card" (CR 702.29c, 701.9a), not one of the cycled card itself. */
function isCyclePayoff(c: Chars): boolean {
  return c.abilities.some(({ def: d }) => d.kind === 'triggered' && d.trigger.on.some((e) => {
    const r = e as { ev?: string; verb?: string; actor?: string; object?: { self?: boolean } };
    return r.ev === 'action' && (r.verb === 'cycle' || r.verb === 'discard') && (r.actor === 'you' || r.actor === 'any') && r.object?.self !== true;
  }));
}

/** The permanents the computer controls with a cycle-or-discard payoff (other than the card being cycled). */
function cyclePayoffs(ctx: Ctx, source: ObjectId): number {
  return battlefield(ctx, ctx.me).filter((id) => { const c = ctx.chars(id); return id !== source && c !== null && c !== undefined && isCyclePayoff(c); }).length;
}

/**
 * Firebreathing on an attacker whose extra power reaches the player (CR 611.2, 510.1a: unblocked, or blocked with trample, CR 702.19b), after blockers
 * are declared and before combat damage, paid with mana only and only from mana no card in hand that the bot could still cast this turn needs: the
 * damage is a gain, while the mana would otherwise empty unused at the end of the step (CR 500.4). None once the attack is already lethal.
 */
function spareSelfPump(ctx: Ctx, source: ObjectId, def: Activated, s: Summary, w: Window): boolean {
  if (w !== 'myCombat' || (s.selfPump?.power ?? 0) <= 0 || def.cost.tap === true || (def.cost.other ?? []).length > 0) return false;
  const cost = (def.cost.mana ?? []).reduce((n, m) => n + (m.kind === 'generic' ? m.amount ?? 0 : m.kind === 'variable' ? 0 : 1), 0);
  if (cost === 0 || (ctx.view.combat?.damageSteps ?? 0) > 0) return false;
  const a = ctx.view.combat?.attackers.find((x) => x.id === source);
  if (!a || a.defendingPlayer === ctx.me || a.defendingPlayer === undefined || (a.blocked && !kw(ctx, source, 'trample'))) return false;
  // the attack is lethal already with the pumps on the stack: more would change nothing (CR 704.5a)
  if (lethalTo(ctx, a.defendingPlayer, total(combatHits(ctx, a.defendingPlayer, stackBoosts(ctx))))) return false;
  const left = availableMana(ctx, ctx.me) - cost;
  const needed = hand(ctx, ctx.me).reduce((n, id) => { const c = ctx.chars(id); return c && !c.types.includes('Land') && c.manaValue <= availableMana(ctx, ctx.me) ? Math.max(n, c.manaValue) : n; }, 0);
  return left >= needed;
}

/**
 * A spell whose effect begins "If you had a land enter the battlefield under your control this turn, ... instead" (landfall on an instant or sorcery,
 * Searing Blaze; CR 207.2c) while no land of the bot's has entered this turn (conditions.ts#holdsNow): cast now it does the weaker part.
 */
function landfallBranchMissed(ctx: Ctx, id: ObjectId, face: number): boolean {
  const d = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  const c = d ? faceChars(d, face) : undefined;
  if (!d || !c || !(c.types.includes('Instant') || c.types.includes('Sorcery'))) return false;
  const ab = spellAbilityOf(d, face);
  const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
  return (program?.steps ?? []).some((st) => {
    if (st.op !== 'if' || (st.else ?? []).length === 0) return false;
    const cond = st.cond as { cond?: string; event?: { ev?: string; to?: string; subject?: { types?: string[]; controller?: string } } };
    const e = cond.event;
    if (cond.cond !== 'happened' || e?.ev !== 'zoneChange' || e.to !== 'battlefield' || !(e.subject?.types ?? []).includes('Land') || e.subject?.controller !== 'you') return false;
    if (holdsNow(ctx, st.cond as Condition) !== false) return false;
    // the weaker part is cast anyway when the life it gains keeps the bot in the game (Rest for the Weary against a lethal attack)
    const gain = (st.else ?? []).reduce((n, o) => n + (o.op === 'gainLife' && typeof (o as { amount?: unknown }).amount === 'number' ? (o as { amount: number }).amount : 0), 0);
    return !savesLife(ctx, gain);
  });
}

