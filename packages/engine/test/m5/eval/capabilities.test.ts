/**
 * WP4: the capability tables (design 5.2). A discriminator of the model is a capability exactly when its table has an entry, and the tables cover the
 * model: adding a condition, quantity or reference to types/ability.ts without an evaluator is a compile error here, then a test failure.
 */
import { describe, expect, it } from 'vitest';
import { CARDS_HANDLERS } from '../../../src/effects/handlers/cards';
import { ENGINE_CAPABILITIES } from '../../../src/index';
import { COND_EVALUATORS, DUR_EVALUATORS, QTY_EVALUATORS } from '../../../src/effects/eval';
import { REF_RESOLVERS, resolvePlayers, resolveObjs, readInfo } from '../../../src/effects/refs';
import { OP_HANDLERS } from '../../../src/effects/handlers';
import { recheckAll } from '../../../src/effects/ctx';
import { evalCond, evalQty } from '../../../src/effects/eval';
import type { Condition, ObjRef, PlayerRef, Quantity, TargetSpec } from '../../../src/index';
import { SUPPORTED_FILTER_FIELDS } from '../../../src/rules/filter';
import { synth, spellAbility } from '../helpers';
import { chosenObject, ctxOn, find, putOnStack, scenario } from './helpers';

const CONDITIONS: Record<Condition['cond'], boolean> = {
  all: true, any: true, not: true, compare: true, exists: true, matches: true, turnOf: true, wasCast: true, happened: true, did: true, designation: true, chosen: true, ask: true,
  completedDungeon: true, // MX4 (CR 309.7)
  classLevel: true, eventFlag: true, // M6-0 (m6 design 5, M6-0): evaluated and advertised at once; each fails closed outside its context
  beheld: true, // FAST5X E11 (CR 701.4b)
  asCast: true, // FAST5X E17 (CR 601.2i)
  firstNamedResolution: true, // FAST5X E26 (CR 702.192a)
  controlledSinceUpkeep: true, // CMD3 (CR 702.30a, echo)
  controlledSinceTurnStart: true, // edh-c-110 (CR 302.6, 400.7; Rocket Launcher)
  firstCombat: true, // Standard round 4, r4-trig (CR 500.8, 505.1a)
  firstTime: true, someMatch: true, // Standard round 5, r5-trig (CR 603.4, 603.2c)
  prime: true, // std-rx1
  graveyardPos: true, // edhe7
  exploitedThat: true, // edh-j-744 (CR 702.110b)
  share: true, // std-cardcopy-1 (CR 205.2a, 105.2)
  firstSpellCast: true, // trek-2 (CR 601.2i, 707.10)
  putBySource: true, // edh-perms-9 (CR 608.2, 603.4): "if it wasn't put onto the battlefield with this ability"
  unplayed: true, // edh-j-346 (CR 406.3, 400.7): "if the player hasn't played the card"
  playerIs: true, // edh-players-18 (CR 102.3): "if the player is your opponent"
  hasPlayer: true, // edh-e-62 (CR 603.4): "if a player has more life than each other player"
  otherOpponentNotAttacked: true, // edh-next-53 (CR 506.2, 508.1b): "that player has another opponent who isn't being attacked"
  attackedYouLastTurn: true, // edh-d-45 (CR 506.1, 508.1): "a player attacked you during their last turn"
  eventDied: true, // edh-next-97 (CR 700.4): "if it didn't die" after a leave-the-battlefield trigger
  eventSacrificed: true, // edh-f-5 (CR 701.21a): "if it wasn't sacrificed" after a put-into-a-graveyard trigger
  spellWouldDestroy: true, // edh-m-2 (CR 608.2, 701.8a): "counter target spell if it would destroy a land you control"
  spellCouldTarget: true, // edh-f-10 (CR 115.1, 603.4): "if you control one or more other creatures that spell could target"
  allChose: true, // edh-next-120 (CR 608.2d)
  choicesMatch: true, // edh-k-43 (CR 608.2d)
  eventCrewers: true, // edh-d-89 (CR 702.122e): "if it was crewed by exactly two creatures" after "becomes crewed"
  eventSticker: true, // edh-j-9 (CR 123.1): "if it's an art sticker" after "whenever you place a sticker"
  eventClashWon: true, // edh-h-10 (CR 701.30c): "if you won" inside "whenever you clash"
  sharesColorWithProduced: true, // edh-j-414 (CR 106.3, 105.2): "shares a color with the mana that land produced"
};
const QUANTITIES: Record<Exclude<Quantity, number>['q'], boolean> = {
  linkedValuesOf: true, // edh-k-34 (CR 607.2d)
  X: true, var: true, count: true, countPlayers: true, stat: true, life: true, zoneSize: true, counters: true, devotion: true, distinct: true, happenedCount: true, spellsBefore: true, eventExcess: true /* edh-top-15 */, eventAmount: true,
  resultCount: true, targetCount: true, spellTargetCount: true, dieResult: true, speed: true, age: true, level: true, turnNumber: true, cardsDrawnThisTurn: true, spellsCastThisTurn: true,
  lifeGainedThisTurn: true, attractionsVisitedThisTurn: true /* edh-j-319 */, math: true, live: true, ask: true, casterSpellsCastThisTurn: true /* edh-next-12 */, casterControlledCount: true /* edh-c-73 */,
  kickCount: true, preventedAmount: true, faceUpX: true, // M6-0 (m6 design 5, M6-0)
  commanderCasts: true, // M11-0 (m11 design 4.5): exact in every game (0 outside Commander, CR 903.8)
  commanderIdentitySize: true, // pc-statics-2 (CR 903.4): read by effects/eval.ts (a cost's amount is read when it is paid); unknown identity is not guessed
  lifeLostThisTurn: true, colorsSpent: true, // FAST4 T34
  spellManaSpent: true, // FAST5X E9 (increment, CR 702.191a)
  partySize: true, // FAST5 T38 (CR 700.8)
  completedDungeons: true, // edh-j-356 (CR 309.7, 201.2): read by effects/eval.ts and statics/match.ts
  symbolsAmong: true, // edh-c-37 (CR 107.4, 202.1)
  keywordsHad: true, // edh-next-145 (CR 702.1, 608.2h): read as a resolving effect is created (the static evaluator does not read it: a static ability with it stays manual)
  basePower: true, // std-rx29 (CR 208.1, 613.4)
  asCast: true, // edh-next-126 (CR 601.2i): recorded as the spell became cast (actions/cast-checks.ts)
  mostSharingCreatureType: true, // r5-cost (CR 205.3m)
  mostByController: true, lifeLostTotal: true, // edh-cast-3 (CR 109.4, 119.3)
  spellColorsSpent: true, // FAST5 T51 (CR 601.2h)
  manaSpent: true, // FAST5 T42
  excessDamage: true, // FAST5X E16 (CR 120.4a, 608.2c)
  countersRemoved: true, // std-rx14 (CR 122.1, 608.2c)
  damageDealt: true, // std-rx20 (CR 120.3, 608.2c)
  unspentMana: true, // FAST5X E19 (CR 106.4)
  startingLife: true, // FAST5 T60 (CR 103.4)
  playersLost: true, // edhn95 (CR 104.3)
  turnsBegun: true, // Standard round 9, std-r9 (CR 500.7): PlayerState.turnsBegun
  modesChosen: true, // Standard round 3, r3-trig (CR 700.2, 601.2b)
  loyaltyRemoved: true, // Standard round 3, r3-trig (CR 606.4)
  resolvedThisTurn: true, // FAST5X E17 (CR 608.2, 400.7)
  activatedThisTurn: true, // edh-c-89 (CR 602.5b)
  descendedThisTurn: true, // FAST5X E22 (CR 700.11)
  groupedOrGuessedThisTurn: true, // edh-j-674 (CR 608.2d, 700.3): The Celestial Toymaker
  graveyardUsesThisTurn: true, // edh-d-108 (CR 601.2, 602.2, 404.1): Laboratory Drudge
  attacksThisTurn: true, // edh-combat-5 (CR 508.1)
  lifeLost: true, // M12-3 (CR 119.3, 608.2c)
  votes: true, // M12-3 (CR 701.38a-b)
  dieResultHighest: true, // edh-d-49 (CR 706.2, 603.2c)
  dieResultOther: true, diceResults: true, // edh-mana-keywords-10 (CR 706.2, 608.2h)
  stickerVowels: true, // edh-next-147 (CR 123.6e)
  stickerLetters: true, // edh-j-9 (CR 123.6)
  storedDiceSame: true, // edh-j-664 (CR 706.2)
  stickerCount: true, // edh-j-355 (CR 123.1)
  stickerTotal: true, // edh-k-47 (CR 123.8)
  opponentsAttacked: true, // M12-3 (CR 702.121a)
  unlockedDoors: true, // cloud std-dsk (CR 709.5c, 709.5j)
  happenedDistinct: true, // CLOUD std-tmt (CR 205.2a, 608.2h)
  chosenNumber: true, // CLOUD std-misc (CR 608.2d, 607.2d)
  manaSymbols: true, // Standard round 5, r5-trig (CR 107.4, 202.1)
  spellTargetTotal: true, costCount: true, // std-costs-1 (CR 601.2f, 601.2b)
  countersPut: true, // trek-6 (CR 122.6, 608.2c)
  mostSharingName: true, // edh-replace-4 (CR 201.2)
  happenedPlayers: true, // edh-players-9 (CR 102.3, 121.1, 120.2a)
  extraTurnsBegun: true, // trek-18 (CR 500.7): PlayerState.extraTurnsBegun
  symbolsSpent: true, // edh-e-144 (CR 601.2h, 106.1): whole groups of that much mana of one color spent to cast this spell
  costSymbols: true, // edhj381 (CR 107.4, 601.2f; Drought): advertised so the cost modifiers that read it are accepted; its value comes from the cost-change callers (actions/cast.ts#modifiedPlan, actions/activate.ts#costChangeOf)
  snowSpent: true, // edh-zones-26 (CR 107.4h, 601.2h): the snow mana among the mana spent to cast this spell
  timesMutated: true, // edh-next-33 (CR 702.140d)
  permanentsToGraveyardThisTurn: true, // edh-d-3 (CR 702.69a): gravestorm
  votesFor: true, // edhd27 (CR 701.38a-b)
  spellX: true, // edh-d-31 (CR 107.3e): the X of the spell a cast trigger names
  targetsOf: true, // edh-next-143 (CR 115.9a): the targets of the event spell (effects/eval.ts)
  chosenColorsOf: true, // edh-d-45 (CR 105.1, 607.2d): cost modifiers only (statics/costmods.ts), the effect evaluator names it undetermined
  activationManaPays: true, // edh-j-675 (CR 107.4, 602.2b): the cost of a card in hand could be paid by some of the mana spent on the activation (Illusionary Mask)
  activationManaFrom: true, // edh-next-129 (CR 602.2b, 106.3): the mana from Treasures spent on the activation (Mr. House)
  sharedCardTypes: true, // edh-d-90 (CR 601.2f, 205.2a): cost modifiers only (statics/costmods.ts), the effect evaluator names it undetermined
  manaProduced: true, // edh-d-90 (CR 106.3, 605.3b): the triggering mana ability's mana (effects/eval.ts)
  upkeepManaPaid: true, // edh-m-4 (CR 702.24a, 106.1): the mana of the given colors that paid the triggering cumulative upkeep (effects/eval.ts)
  untappedLandsAtTurnStart: true, // edh-b-29 (CR 500.1, 110.5): TurnStats.untappedLandsAtTurnStart
  keywordAmount: true, // edh-b-29 (CR 702.45a-b): the numbers of an object's instances of a keyword, added
  greatestDamageThisTurn: true, // edh-h-23 (CR 120.3, 608.2h; Impact Resonance): read from the turn's history
  draftNoted: true, // edh-n-8 (CR 113.6n): always 0
  notedExileManaValue: true, // edhj388 (CR 202.3, 611.3a): read from the turn history
  castVia: true, // edh-j-110 (CR 601.2b, 702.35a): 1 when the spell was cast for the named alternative cost
};
const REFS: Record<ObjRef['ref'] | PlayerRef['ref'], true> = {
  otherOf: true, // std-rx30
  youAnd: true, // edh-f-20 (Infernal Offering): "you and that player" as one group
  self: true, target: true, bound: true, event: true, attachedTo: true, linked: true, each: true, subject: true, topCards: true, union: true, fixed: true,
  you: true, controllerOf: true, ownerOf: true, anOpponent: true, active: true, defending: true, iterating: true,
  costSacrificed: true, // FAST3 T18
  costTapped: true, // T35
  convokers: true, // edh-mana-keywords-8
  chose: true, // edh-players-13
  choseNumber: true, // edh-next-120
  costBeheld: true, costReturned: true, // std-rx28 (CR 701.4a, 702.188a)
  costExiled: true, // FAST5X E13
  costDiscarded: true, // CLOUD C8
  otherOpponents: true, // M6-12: myriad (CR 702.116a)
  voters: true, // M12F (CR 701.38a)
  costChosen: true, // FAST5X E1: gift's chosen opponent (CR 702.174a)
  seat: true, // M12-1: "the player to your left / right" (m12 design D6; CR 101.4, 103.1)
  withLife: true, // edh-next-72
  controlsAny: true, // edh-perms-13: "each player who controls an artifact" (CR 109.4, 101.4)
  controlsMost: true, // C6: "each player who controls the most creatures" (CR 109.4, 101.4)
  grantor: true, // r4-static: the granting object of a granted ability (statics/mods.ts#withGrantor)
  enchantedPlayer: true, // std-rr: "enchanted player", the player the source Aura is attached to (CR 303.4, 702.5a)
  eachWho: true, // std-combat-1: "each opponent who attacked you ... this turn" (CR 608.2c, 508.1)
  costChosenObject: true, // std-costs-2: what a chooseObject additional cost chose (CR 601.2b)
  costRevealed: true, // p2-refs-1 (CR 601.2b, 701.20a)
  costMilled: true, // edh-j-328 (CR 701.17a, 400.7j)
  costMoved: true, // edh-j-409 (CR 118.3, 400.7j)
  otherAttacker: true, // edhj337 (CR 508.1, 506.4)
  pair: true, // edh-top-2: soulbond's pair (CR 702.95b)
  attackedBySource: true, // edh-players-17 (CR 506.3, 508.1)
  attacked: true, // edh-combat-6 (CR 506.2, 506.3)
  votedFor: true, // edh-players-17 (CR 701.38a)
  randomOpponent: true, // trek-17: "a random opponent"
  monarch: true, // edh-d-10: "the monarch" (CR 726.1)
  initiative: true, // edh-next-82: "the player who has the initiative" (CR 727.1)
  costUnattachedFrom: true, // edh-j-513 (CR 701.3d, 608.2h): the permanent an unattach cost's object was attached to
  costUnattached: true, // edh-next-141 (CR 701.3d): what an unattach cost unattached
  costUntapped: true, // edh-j-415 (CR 701.26b): what an untap cost untapped
  mostLife: true, // edh-d-85
  extremePlayer: true, // edh-e-62
  coinSide: true, // edh-e-62
  sacrificedThisWay: true, // edh-j-404
  grantCaster: true, // edh-next-146: "the player who cast ¤" (CR 601.2a, 611.2c), fixed by effects/handlers/lasting.ts as a spell's effect is created
  teammates: true, // edh-h-57 (CR 102.3, 810.2): "each of your teammates" (effects/refs.ts): nobody, the engine plays no team format
  lastDamageController: true, // edhn10 (CR 120.1, 109.4): "the controller of the last red instant or sorcery spell that dealt damage to you this turn" (effects/refs.ts)
  controlsMore: true, // edh-b-29 (CR 109.4, 102.2)
  controlsCount: true, // edh-j-385 (CR 109.4, 101.4)
  controlsMoreThanEach: true, // edh-j-347 (CR 109.4, 102.2)
  hostOf: true, // edh-b-34 (CR 303.4, 301.5)
};

describe('the capability tables cover the model', () => {
  it('every condition is advertised; the table has nothing else', () => {
    expect(Object.keys(COND_EVALUATORS).sort()).toEqual(Object.entries(CONDITIONS).filter(([, on]) => on).map(([k]) => k).sort());
  });
  it('every quantity is advertised (dieResult since WP15: the rollDie handler keeps the result); the table has nothing else', () => {
    expect(Object.keys(QTY_EVALUATORS).sort()).toEqual(Object.entries(QUANTITIES).filter(([, on]) => on).map(([k]) => k).sort());
  });
  it('every reference name has a resolver', () => {
    expect(Object.keys(REF_RESOLVERS).sort()).toEqual(Object.keys(REFS).sort());
  });
  it('durations are WP15\'s: every form of Duration but asLongAs is advertised, as core/durations.ts ends it (test/m5/lasting/ pins each one)', () => {
    // not asLongAs: design 3.7 wants it judged live, the build judges it at priority checks (effects/eval.ts, WP15 review)
    expect(Object.keys(DUR_EVALUATORS).sort()).toEqual(['asLongAs.anyExiled' /* edh-j-611: a delayed trigger lasting while any captured card is in exile (triggers/delayed.ts#expired) */, 'asLongAs.monarch' /* edh-b-46: its one form, "<one player> is the monarch" (model/cap-walk.ts#isOnePlayerMonarch; Garland, Royal Kidnapper, CR 611.2b, 726.1) */, 'duringNextCombat' /* edh-d-88: "during that player's next combat" (Razorfield Ripper's reselection, CR 506.1) */, 'duringNextTurn' /* std-control-1: "during that turn" of the next turn, CR 611.2a */, 'endOfCombat', 'endOfCombatNextTurn' /* edh-d-104: until end of combat on your next turn (CR 611.2a, 500.5a) */, 'endOfNextStep' /* edh-h-15: until the end of your next upkeep (core/durations.ts#expireAtStepEnd, CR 611.2a, 500.5) */, 'endOfNextTurn' /* FAST5X E29 */, 'endOfTurn', 'permanent', 'remainsExiled' /* FAST5X E29 */, 'throughNextUntap' /* MX5 */, 'until', 'untilExiledWith' /* r5-dig */, 'untilNextStep', 'untilNextTurn', 'whileObject' /* std-rx32 */, 'whileSource']);
  });
});

describe('ENGINE_CAPABILITIES is built from those tables (design 5.2)', () => {
  it('cond:*, q:*, ref:*, filter:* and the durations of WP15 appear; ops only with their handlers', () => {
    for (const [c, on] of Object.entries(CONDITIONS)) expect(ENGINE_CAPABILITIES.has(`cond:${c}`), c).toBe(on);
    for (const [q, on] of Object.entries(QUANTITIES)) expect(ENGINE_CAPABILITIES.has(`q:${q}`), q).toBe(on);
    for (const r of Object.keys(REFS)) expect(ENGINE_CAPABILITIES.has(`ref:${r}`), r).toBe(true);
    for (const f of SUPPORTED_FILTER_FIELDS) expect(ENGINE_CAPABILITIES.has(`filter:${f}`), f).toBe(true);
    expect([...ENGINE_CAPABILITIES].filter((c) => c.startsWith('dur:')).sort()).toEqual(Object.keys(DUR_EVALUATORS).map((d) => `dur:${d}`).sort());
    expect([...ENGINE_CAPABILITIES].filter((c) => c.startsWith('op:') && !Object.hasOwn(OP_HANDLERS, c.slice(3).split('.')[0]!))).toEqual([]); // ops (and M6-2's and M6-3's op value forms) come only with their handlers (WP10-WP15)
    expect(ENGINE_CAPABILITIES.has('feature:history')).toBe(true); // registered by the package that WRITES the history (WP8)
  });
});

describe('evaluation reads the state and never changes it (engine code is pure, docs/ARCHITECTURE.md)', () => {
  it('references, quantities, conditions, last known information and the legality check leave the state untouched', () => {
    const creature: TargetSpec = { id: 't0', kind: 'object', filter: { types: ['Creature'] }, min: 1, max: 1, text: 'target creature' };
    const poke = synth({ name: 'Test Poke', cost: '{R}', type: 'Instant', abilities: [spellAbility('x', [creature])] });
    const s = scenario(['Grizzly Bears', 'Hill Giant'], { p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] }, defs: [poke] });
    const spell = putOnStack(s, { name: 'Test Poke', targets: [[chosenObject(find(s, 'Hill Giant', 'battlefield', 'p2'))]] });
    const before = JSON.stringify(s);
    const cx = ctxOn(s, spell, { targets: [creature], steps: [] });
    resolveObjs(cx, { ref: 'each', filter: { types: ['Creature'] } });
    resolvePlayers(cx, { ref: 'each', who: 'player' });
    readInfo(cx, cx.source);
    recheckAll(cx);
    evalQty(cx, { q: 'math', op: '+', args: [{ q: 'count', of: { ref: 'each', filter: {} } }, { q: 'stat', stat: 'power', of: { ref: 'target', id: 't0' } }] });
    evalCond(cx, { cond: 'exists', of: { ref: 'each', filter: { types: ['Creature'], controller: 'opponent' } } });
    expect(JSON.stringify(s)).toBe(before);
  });
});
