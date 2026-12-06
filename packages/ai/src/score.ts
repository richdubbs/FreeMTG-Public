/**
 * How much the bot wants to put a spell or ability on the stack right now: the best use of its targets (targets.ts) and of its other effects, weighed by the
 * moment (windows.ts). Zero means "not now". Instants wait for the moment they are best at (removal on attackers, tricks after blocks, the opponent's end
 * step); counterspells wait for a spell worth countering.
 */
import { manaSources, type Chars, type ObjectFilter, type ObjectId, type PlayerId, type TargetChoice } from '@openmtg/engine';
import { availableMana, battlefield, gainsNoLife, canTapToAttack, controller, creatures, hand, isMyTurn, isType, kw, LETHAL, lethalDamage, life, millsOut, multi, poison, pt, safeToDraw, stackTop, step, type Ctx } from './context';
import { blockedForFree, boostedAttackWorthIt } from './attack';
import { cardsToShed, discardEase } from './hand';
import { ownDraws, programOf, qty, summarize, type Summary, type TargetUse } from './intent';
import { chosenTargets, spellAbilityOf, stackAbility } from './source';
import { landWipeEdge, lossesNet, sweepsNet } from './own';
import { lostAnyway, savesLife, takenByTop } from './rescue';
import { outOfBurnReach } from './life';
import { lifeSetsNet, wardBlocks } from './readings';
import { boostWinsOpenAttack, handBurn, lethalLine, matchesFor, type Boosts } from './stakes';
import { chooseFrom, estimatePool, fightSetupGain, massBoostWins, pumpGain, selfPumpGain, stackSaveGain, wantOf, type Pick, wantFrom, withGives } from './targets';
import { neutralized, value } from './value';
import { damageBonus, spellDamageLoss, spellSource } from './boosters';
import { loopPiece } from './combos';
import { isCombatTrick, isMain, type Window } from './windows';
import { answersTrick } from './tricks';
import { reanimationWaits } from './reanimator';
import { selfPumpRepeats } from './block-tricks';

/** A spell worth a counterspell (targets.ts#stackThreat): a three-mana creature, or removal aimed at a real creature. */
const COUNTER_WORTH = 10;

export interface Timing {
  window: Window;
  /** Only at sorcery speed (CR 307.1): sorceries, most permanents, loyalty abilities. */
  sorcery: boolean;
  /** An ability the bot can use again next turn for free ({T}: deal 1 damage): worth using at the end of the opponent's turn for even a little. */
  repeatable?: boolean;
  /** The colors of the spell being weighed from the hand (no source object yet): for damage bonuses to sources of a color (boosters.ts#damageBonus). */
  colors?: readonly string[];
  /** The characteristics of the spell being weighed from the hand: the source of its damage (protection from its color prevents it, CR 702.16e). */
  spell?: Chars;
}

const HARM_THRESHOLD: Partial<Record<Window, number>> = { myMain1: 4.5, oppAttack: 3, oppEnd: 2 };

/** The score of a summarized effect, or 0 when the bot should not use it now. */
export function effectScore(ctx: Ctx, s: Summary, sourceId: ObjectId | null, t: Timing): number {
  if (s.manual && s.uses.length === 0 && s.draws + s.tokens + s.lifeGain + s.oppDamage + s.sweepDamage + s.sweeps.length === 0) return 0; // nothing but text to resolve by hand
  if (!safeToDraw(ctx, ownDraws(s))) return 0; // never deck itself (CR 121.4, 704.5b), "each player draws" included
  // never mill itself out (CR 701.17a, 121.4): the cards it mills and draws leave its library as safe as a draw would
  if ((s.selfMill ?? 0) > 0 && !safeToDraw(ctx, ownDraws(s) + s.selfMill!)) return 0;
  // the top cards it reveals or looks at and takes (Fact or Fiction's five) leave the library like draws (CR 121.4, 704.5b)
  if ((s.selfTop ?? 0) > 0 && !safeToDraw(ctx, Math.max(ownDraws(s), s.selfTop!))) return 0;
  // "each opponent mills eight cards" that empties every opponent's library: each loses at their next draw (CR 704.5b, 104.2a)
  if (oppMillsOut(ctx, s, sourceId)) return LETHAL;
  const w = t.window;
  let score = 0;
  for (const raw of s.uses) {
    const u = sizedByPower(ctx, s.uses, raw, sourceId);
    const pick = bestPick(ctx, u, sourceId, t.colors);
    if (pick === null) return 0;
    if (randomTargetBackfires(ctx, u)) return 0;
    // "up to one target ..." with nothing worth choosing (CR 115.1, 601.2c): no target is chosen and the rest of the effect still happens
    if (pick.targets.length === 0 && qty(u.spec.min) === 0) continue;
    const sc = useScore(ctx, s, u, pick, t);
    if (sc >= LETHAL) return LETHAL;
    // a side target that only hurts the opponent a little (tap their land, mill them) is no reason to hold a spell whose other parts are worth it
    if (sc <= 0 && sideHarm(u, pick, s)) continue;
    // a boost to the creature whose power sets another target's damage ("gets +1/+0. It deals damage equal to its power", Assert Perfection): that damage is its worth
    if (sc <= 0 && u.polarity === 'help' && s.uses.some((v) => v.amountOf === u.spec.id)) continue;
    // the bot's own land a land-for-land spell destroys too ("target land you control and target land you don't control", Boom): the land it misses
    // least, counted against the opponent's land
    if (sc <= 0 && ownLandToo(s, u)) { score += pick.score; continue; }
    if (sc <= 0) return 0;
    score += sc;
  }
  // Effects without targets.
  if (s.draws > 0) {
    score +=s.draws * (t.sorcery ? (w === 'myMain2' || w === 'myMain1' ? 6 : 0) : (w === 'oppEnd' ? 6 : 0));
  }
  if (s.tokens > 0) {
    const each = 2 + s.tokenPower / Math.max(1, s.tokens) * 1.5;
    score += s.tokens * each * (t.sorcery ? 1 : (w === 'oppEnd' || w === 'oppAttack' ? 1 : 0));
  }
  // life that keeps the bot in the game now (CR 119.3, 704.5a): worth casting at once
  if (s.lifeGain > 0 && !t.sorcery && savesLife(ctx, s.lifeGain)) score += 500;
  // at a life one burn spell the opponent has shown can take (CR 120.3a, 704.5a), life that lifts the bot out of that reach is gained in its own main
  // phase, before its mana goes to a sorcery-speed play and none is left for it on the opponent's turn
  else if (s.lifeGain > 0 && !t.sorcery && isMain(w) && outOfBurnReach(ctx, s.lifeGain)) score += 80;
  else if (s.lifeGain > 0 && !gainsNoLife(ctx)) score += s.lifeGain * (life(ctx, ctx.me) <= 8 ? 0.6 : 0.2) * (t.sorcery || w === 'oppEnd' ? 1 : 0);
  // "~ gets +1/+0 until end of turn" (CR 611.2): a combat trick on the source itself, a win when it makes the attack lethal (targets.ts#pumpGain)
  if (s.selfPump && sourceId !== null && isCombatTrick(w) && creatures(ctx, ctx.me).includes(sourceId)) {
    let g = ctx.spend?.source === undefined && ctx.spend?.card === undefined && ctx.spend?.cost !== undefined ? selfPumpGain(ctx, sourceId, s.selfPump, ctx.spend.cost) : pumpGain(ctx, sourceId, s.selfPump);
    // used again and again with the mana the bot has ("{B}: +1/+1", Frozen Shade): what all those boosts win together (block-tricks.ts)
    const k = g >= 2 ? 1 : selfPumpRepeats(ctx, sourceId, s.selfPump);
    if (k > 1) g = Math.max(g, pumpGain(ctx, sourceId, { power: k * s.selfPump.power, toughness: k * s.selfPump.toughness }));
    if (g >= 2) score += 100 + g;
  }
  // "Permanents you control gain hexproof and indestructible" (CR 702.11b, 702.12b): what it saves from removal on the stack
  for (const m of s.massBoosts ?? []) {
    // before combat, a boost to the bot's creatures that makes the attack on an opponent with no blockers lethal (Overrun; stakes.ts#boostWinsOpenAttack)
    if (w === 'myMain1' && m.power > 0) {
      const extra: Boosts = new Map(creatures(ctx, ctx.me).filter((id) => matchesFor(ctx, id, m.filter, ctx.me)).map((id) => [id, { power: m.power, toughness: m.toughness }]));
      if (boostWinsOpenAttack(ctx, extra)) return LETHAL;
    }
    const saved = massBoostGain(ctx, m);
    if (isCombatTrick(w) && massBoostWins(ctx, m, m.filter)) score += 100 + Math.max(50, saved);
    else if (isCombatTrick(w) && saved >= 2) score += 100 + saved;
  }
  // CR 119.5, 704.5a: a life total that becomes a number (readings.ts): never one that loses the bot the game
  if (s.lifeSets.length > 0) {
    const net = lifeSetsNet(ctx, s.lifeSets);
    if (net === 'loses') return 0;
    if (net === 'wins') return LETHAL;
    score += net;
  }
  if (s.oppDamage > 0 && multi(ctx)) {
    // M12-6 (A7): "each opponent" with several opponents: it wins only when it kills every one of them (CR 104.2a); each opponent hit counts
    if (ctx.opps.every((p) => s.oppDamage >= life(ctx, p))) return LETHAL;
    score += s.oppDamage * 0.6 * ctx.opps.length * (t.sorcery || w === 'oppEnd' ? 1 : 0);
  } else if (s.oppDamage > 0) {
    if (s.oppDamage >= life(ctx, ctx.opp)) return LETHAL;
    score += s.oppDamage * 0.6 * (t.sorcery || w === 'oppEnd' ? 1 : 0);
  }
  // "each opponent gets a poison counter" (CR 122.1f): ten or more lose the game (CR 704.5c), with the bot's combat still to come (lethalLine)
  if (s.oppPoison) {
    const left = (p: PlayerId): number => 10 - poison(ctx, p);
    if (ctx.opps.every((p) => s.oppPoison! >= left(p)) || (!multi(ctx) && lethalLine(ctx, ctx.opp, { life: s.oppDamage, poison: s.oppPoison }))) return LETHAL;
    score += s.oppPoison * 0.8 * ctx.opps.length * (t.sorcery || w === 'oppEnd' ? 1 : 0);
  }
  // CR 104.3a, 104.4a, 120.3: damage to each player that kills every opponent and not the bot wins (Earthquake, Hurricane); for an X, the bot picks
  // the X between the two (answers.ts chooseNumber)
  if (s.eachPlayerDamage && s.eachPlayerDamage.amount > 0) {
    const need = Math.max(...ctx.opps.map((p) => life(ctx, p)));
    if (need <= s.eachPlayerDamage.amount && life(ctx, ctx.me) > (s.eachPlayerDamage.x ? need : s.eachPlayerDamage.amount)) return LETHAL;
  }
  // a sweep counts every object its filter hits, the bot's own lands, artifacts and enchantments too (CR 701.8a; own.ts)
  if (s.sweeps.length > 0 || s.sweepDamage > 0) {
    const net = s.sweeps.length > 0 ? sweepsNet(ctx, s, ctx.me, sourceId ?? t.spell ?? null) + landWipeEdge(ctx, s.sweeps) : sweepNet(ctx, s.sweepDamage);
    // a sweep the bot may decline (its own "you may" or "when you do", CR 603.5, 603.12) is no reason to hold the rest of the spell
    const declinable = s.sweeps.length > 0 && s.sweeps.every((w) => w.optional === true);
    if (net < 4 && !declinable) return 0;
    if (!declinable && loneSmallTarget(ctx, s)) return 0;
    if (net >= 4) score += net;
  }
  // "each player sacrifices / discards" (CR 701.21a, 701.9a): the bot's own share counts against it
  // a loss inside the bot's own "you may" (CR 603.5, 608.2d) is declined on resolution when it does not pay off (answers.ts#mayDo): not counted against the spell
  const forced = s.losses.filter((l) => l.optional !== true);
  if (forced.length > 0) score += lossesNet(ctx, { ...s, losses: forced });
  // a boost for this turn only, cast at sorcery speed (Overrun): nothing after combat, and before combat only when a creature would attack with it (attack.ts)
  // (a grant to cards in another zone, "each instant and sorcery card in your graveyard gains flashback" of Past in Flames, is not one)
  const onBattlefield = (z: unknown): boolean => z === undefined || z === 'battlefield' || (Array.isArray(z) && z.includes('battlefield'));
  const turnBoosts = t.sorcery ? (s.massBoosts ?? []).filter((m) => m.thisTurn === true && onBattlefield((m.filter as { zone?: unknown }).zone)) : [];
  const idle = turnBoosts.length > 0 && !(w === 'myMain1' && boostedAttackWorthIt(ctx, (id) => {
    const on = turnBoosts.filter((m) => matchesFor(ctx, id, m.filter, ctx.me));
    return on.length === 0 ? null : { power: on.reduce((n, m) => n + m.power, 0), toughness: on.reduce((n, m) => n + m.toughness, 0), keywords: on.flatMap((m) => m.keywords) };
  })) ? turnBoosts.length : 0;
  // "Your opponents can't cast spells this turn" (Silence, CR 101.2) is nothing by itself: cast ahead of another spell of the bot's (plays.ts#lockFirst)
  if (onlyOppCastLock(s)) return score;
  // a creature's boost to itself ends with the turn (CR 611.2, 514.2): at the opponent's end step it is wasted mana (Frozen Shade, Shivan Dragon)
  // a coin flip the bot would not survive losing (CR 705.2, 704.5a): half the time it loses the game
  if (s.flipLossLife !== undefined && life(ctx, ctx.me) <= s.flipLossLife) return 0;
  // the same for a boost to a group that ends with the turn (Brave the Elements) and a bare choice that only feeds it ("Choose a color", CR 105.4);
  // a coin flip that costs the bot something when lost is no idle use: half the time it only hurts (Frenetic Efreet sacrificed for nothing, CR 705.2)
  if (s.other > idle && s.uses.length === 0 && s.flipLoss !== true) score += 0.5 * (t.sorcery ? 1 : (w === 'oppEnd' && s.other > (s.boosts ?? 0) + (s.choices ?? 0) ? 1 : 0));
  return s.losses.length > 0 && score <= 0 ? 0 : score;
}

/** A destruction aimed only at a land of the bot's own, in a spell that also destroys an opponent's land (Boom; CR 701.8a). */
export function ownLandToo(s: Summary, u: TargetUse): boolean {
  const own = (v: TargetUse): boolean => (v.spec as { filter?: ObjectFilter }).filter?.controller === 'you';
  const land = (v: TargetUse): boolean => v.kind === 'destroy' && v.polarity === 'harm' && v.spec.kind === 'object' && ((v.spec as { filter?: ObjectFilter }).filter?.types ?? []).includes('Land');
  return land(u) && own(u) && s.uses.some((v) => v !== u && land(v) && !own(v));
}

/** All the effect does beyond its counted parts is "your opponents can't cast spells this turn" (Silence, CR 101.2, 514.2). */
export function onlyOppCastLock(s: Summary): boolean {
  return (s.oppCastLocks ?? 0) > 0 && s.other === s.oppCastLocks && s.uses.length === 0;
}

/**
 * What a boost to every creature of the bot's it names gains: the creatures it saves from the stack and the fights it wins (targets.ts#pumpGain), or,
 * `savesOnly`, only the creatures it saves from the stack.
 */
export function massBoostGain(ctx: Ctx, m: NonNullable<Summary['massBoosts']>[number], savesOnly = false): number {
  const gain = savesOnly ? stackSaveGain : pumpGain;
  return battlefield(ctx, ctx.me).filter((id) => matchesFor(ctx, id, m.filter, ctx.me)).reduce((n, id) => n + (isCreatureId(ctx, id) ? gain(ctx, id, m, m.keywords) : 0), 0);
}

/**
 * A harmful use of an opponent's object or the opponent that is a side part of a spell that does something else too: a second, minor target ("tap target
 * land") or a target its other effects come with ("Target player mills two cards. Draw a card."). Its small gain neither holds the spell back nor is a
 * reason to cast it alone. Never a counterspell's target, and never a pick of the bot's own things (`pick.score` above 0).
 */
function sideHarm(u: TargetUse, pick: Pick | null, s: Summary): boolean {
  if (u.polarity !== 'harm' || u.kind === 'counter' || (pick !== null && pick.score <= 0)) return false;
  // a fight or bite's damage is the spell's main part, and the bot's own fighter is no other part (Rabid Bite)
  if (u.fightWith !== undefined || u.amountOf !== undefined) return false;
  const others = s.uses.filter((v) => v !== u && v.fighter === undefined);
  const rest = s.draws + s.tokens + s.lifeGain + s.oppDamage + (s.other > 0 ? 1 : 0);
  return others.length > 0 || rest > 0;
}

/**
 * "deals damage equal to its power" where "it" is another target of the same effect (Felling Blow, Infectious Bite, Lie in Wait; CR 120.3, 208.3): the
 * damage is the power of the object the bot would choose for that target, or has chosen (`chosen`), with the +1/+1 counters the effect puts on it first.
 */
export function sizedByPower(ctx: Ctx, uses: readonly TargetUse[], u: TargetUse, sourceId: ObjectId | null, chosen?: (specId: string) => readonly TargetChoice[]): TargetUse {
  if (u.amountOf === undefined) return u;
  const of = uses.find((v) => v.spec.id === u.amountOf);
  const picked = chosen?.(u.amountOf) ?? [];
  const targets = picked.length > 0 ? picked : of ? bestPick(ctx, of, sourceId)?.targets ?? [] : [];
  const powers = targets.flatMap((x) => (x.kind === 'object' ? [pt(ctx, x.id).power] : []));
  if (powers.length === 0) return u;
  const counters = of?.kind === 'counters' && of.polarity === 'help' ? of.amount : 0;
  const pumped = of?.kind === 'pump' && of.polarity === 'help' ? of.power : 0; // "gets +1/+0 until end of turn" first (Clear Shot)
  return { ...u, amount: Math.max(...powers) + counters + pumped };
}

/**
 * A harmful effect whose target is "chosen at random" (CR 601.2c, `random`; Goblin Test Pilot: "any target chosen at random"): the game picks among the legal
 * targets, the bot's own creatures, the bot itself and the source included, so the bot's best target is not what happens. It is not worth it when at least half
 * of what it may land on is the bot's own.
 */
function randomTargetBackfires(ctx: Ctx, u: TargetUse): boolean {
  if (u.spec.random !== true || u.polarity !== 'harm') return false;
  const pool = estimatePool(ctx, u.spec, null); // the source itself is a legal target too
  const all = pool.objects.length + pool.players.length;
  const own = pool.objects.filter((id) => controller(ctx, id) === ctx.me).length + pool.players.filter((p) => p === ctx.me).length;
  return all > 0 && own * 2 >= all;
}

export function bestPick(ctx: Ctx, u: TargetUse, sourceId: ObjectId | null, colors?: readonly string[]): Pick | null {
  // "deals that much damage plus 2 instead" to an opponent or their permanent (Torbran): the damage as it will be dealt
  const bonus = u.kind === 'damage' && u.polarity === 'harm' && u.perSource === undefined && u.fightWith === undefined
    ? damageBonus(ctx, colors ?? (sourceId !== null ? ctx.chars(sourceId)?.colors : undefined)) : 0;
  // "that much damage minus 1" of a spell (Benevolent Unicorn): taken off each recipient's part; a part it brings to 0 gets no bonus either, as the
  // recipient's controller applies the reduction first then (CR 616.1, 120.8: no damage is dealt)
  const loss = u.kind === 'damage' && u.polarity === 'harm' && u.perSource === undefined && u.fightWith === undefined && spellSource(ctx, sourceId) ? spellDamageLoss(ctx) : 0;
  const divided = u.spec.divide !== undefined;
  // divided damage is weighed as if all of it went to one target; the split itself takes `lossEach` off each part (targets.ts#dividedDamage)
  if (loss > 0) u = { ...u, amount: u.amount - loss <= 0 ? 0 : u.amount + (divided ? 0 : bonus) - loss };
  else if (bonus > 0) u = { ...u, amount: u.amount + bonus };
  // "Remove a +1/+1 counter from this: it deals 1 damage to any target" (Walking Ballista) on a creature lost anyway: every counter it has is shot, one
  // activation at a time (CR 602.2), so the damage of all of them together is what a creature target takes (CR 120.3); a player is aimed at one shot at a time
  const volley = u.kind === 'damage' && u.polarity === 'harm' && sourceId !== null ? volleyOf(ctx, sourceId) : 1;
  if (volley > 1) u = { ...u, amount: u.amount * volley };
  const min = qty(u.spec.min);
  const maxRaw = u.spec.max === 'any' ? 99 : qty(u.spec.max);
  const all = estimatePool(ctx, u.spec, sourceId);
  // CR 702.21a: not a target whose ward the bot can't pay (readings.ts)
  const pool = { ...all, objects: all.objects.filter((id) => !wardBlocks(ctx, id, sourceId)) };
  if (pool.objects.length + pool.players.length < min) return null;
  const want = withGives(ctx, wantFrom(ctx, u, sourceId), sourceId);
  if (loss > 0 && divided) want.lossEach = loss;
  const card = sourceId ?? ctx.casting; // a spell is scored with no source: the card being cast
  if (u.kind === 'mill' && card !== undefined) want.amount *= stormCopies(ctx, card); // Brain Freeze: every copy aimed at the same player
  const pick = chooseFrom(ctx, want, pool, min, Math.max(min, maxRaw));
  return pick.targets.length < min ? null : pick;
}

/**
 * How many times a source whose ability costs "remove N counters from ~" (`r`, by default the cost being weighed, ctx.spend.removes) can use it before
 * its counters are gone, when the source is lost anyway (rescue.ts#lostAnyway); else 1.
 */
export function volleyOf(ctx: Ctx, sourceId: ObjectId, r = ctx.spend?.removes): number {
  if (r === undefined || r.source !== sourceId || r.count < 1 || !lostAnyway(ctx, sourceId)) return 1;
  return Math.max(1, Math.floor((ctx.view.objects[sourceId]?.counters[r.counter] ?? 0) / r.count));
}

/**
 * Storm (CR 702.40a): a spell in the bot's hand, cast now, is copied once for each spell cast before it this turn, by any player: the spell and its copies.
 * 1 for anything else.
 */
export function stormCopies(ctx: Ctx, sourceId: ObjectId): number {
  if (ctx.view.objects[sourceId]?.zone !== 'hand' || !kw(ctx, sourceId, 'storm')) return 1;
  return 1 + ctx.state.players.reduce((n, p) => n + p.turnStats.spellsCast, 0);
}

/**
 * The untargeted mills of every opponent that empty every opponent's library (CR 701.17a, 704.5b): of a spell with kicker, the kicked one only when the
 * bot can pay the kicker as well (it pays an optional cost it can afford, answers.ts), else the unkicked one.
 */
function oppMillsOut(ctx: Ctx, s: Summary, sourceId: ObjectId | null): boolean {
  const mills = s.oppMills ?? [];
  if (mills.length === 0) return false;
  const kicks = mills.some((m) => m.kicked !== undefined) && kickerAffordable(ctx, sourceId ?? ctx.casting ?? null);
  return mills.some((m) => (m.kicked === undefined || m.kicked === kicks) && ctx.opps.every((p) => millsOut(ctx, p, m.n, m)));
}

/** The bot can pay both the mana cost of the card `id` and its kicker (CR 702.33a, 601.2f) with the mana it has. */
function kickerAffordable(ctx: Ctx, id: ObjectId | null): boolean {
  const c = id === null ? undefined : ctx.chars(id);
  if (!c) return false;
  const units = (cost: readonly { kind: string; amount?: number }[] | undefined): number => (cost ?? []).reduce((n, m) => n + (m.kind === 'generic' ? m.amount ?? 0 : m.kind === 'variable' ? 0 : 1), 0);
  const kicker = c.abilities.map((a) => a.def).find((d) => d.kind === 'keyword' && d.keyword === 'kicker') as { cost?: { mana?: { kind: string; amount?: number }[] } } | undefined;
  if (!kicker) return false;
  return availableMana(ctx, ctx.me) >= c.manaValue + units(kicker.cost?.mana);
}

function useScore(ctx: Ctx, s: Summary, u: TargetUse, pick: Pick, t: Timing): number {
  const w = t.window;
  if (pick.score >= LETHAL) return waitOutCounter(ctx, u, pick, t) ? 0 : LETHAL;
  if (u.kind === 'counter') {
    // hold counterspells for spells that matter, unless this one would be discarded at the bot's next cleanup anyway
    if (w !== 'response' || (pick.score < COUNTER_WORTH && !(pick.score > 0 && shedAnyway(ctx, ctx.casting)))) return 0;
    if (s.unlessPay !== undefined && availableMana(ctx, payer(ctx, pick)) >= s.unlessPay) return 0; // they would just pay (CR 118.12a)
    return 200 + pick.score;
  }
  if (u.polarity === 'help') {
    // a copy of a spell on the stack (Twincast, CR 707.10): only while that spell is there, so in any window (targets.ts#copyGain)
    if (u.kind === 'copySpell') return pick.score > 0 ? 10 + pick.score : 0;
    // life or a prevention shield that keeps the bot in the game (targets.ts#playerScore)
    if ((u.kind === 'gainLife' || u.kind === 'prevent') && pick.score >= 50) return 500;
    // a prevention shield that saves the bot's creature from damage on the stack; otherwise it is kept
    if (u.kind === 'prevent') return isCombatTrick(w) && pick.score >= 2 ? 100 + pick.score : 0;
    if (u.keywords?.includes('blink')) {
      // exile and return at once (targets.ts#blinkScore): a save from what is on the stack now, or, at sorcery speed or the end of the opponent's turn
      // (an instant kept until then can still save), a creature's "enters" abilities again or an opponent's token gone
      const saves = pick.targets.some((x) => x.kind === 'object' && stackSaveGain(ctx, x.id, { power: 0, toughness: 0 }, ['blink']) > 0);
      if (saves && isCombatTrick(w)) return 100 + pick.score;
      return pick.score >= 2 && (t.sorcery || w === 'oppEnd') ? 3 + pick.score : 0;
    }
    // the boost of a pump-then-fight spell (Savage Swipe, Primal Might): the fight's target weighs it (targets.ts#fightNet). With no fight it wins (no
    // creature to fight "up to one" of, targets.ts#helpEffect scores the boost alone), the boost is judged as any pump: a combat trick or nothing
    if ((u.kind === 'pump' || u.kind === 'grant') && u.fighter && pick.score > 0.5) return 1;
    // a pump in the bot's main phase that lets a fight spell still in its hand win (Giant Growth, then Prey Upon)
    if (u.kind === 'pump' && isMain(w)) {
      const id = pick.targets.find((x) => x.kind === 'object');
      if (id?.kind === 'object' && fightSetupGain(ctx, id.id, { power: u.power, toughness: u.amount }) > 0) return 30 + pick.score;
    }
    if (u.kind === 'pump' || u.kind === 'grant') {
      // A temporary boost is a combat trick, or saves a creature from damage on the stack.
      return isCombatTrick(w) && pick.score >= 2 ? 100 + pick.score : 0;
    }
    if (u.kind === 'reanimate') {
      const first = pick.targets.find((x) => x.kind === 'object');
      if (reanimationWaits(ctx, ctx.casting ?? null, first?.kind === 'object' ? first.id : undefined)) return 0; // Faithless Looting or Entomb goes first
    }
    if (u.kind === 'return' || u.kind === 'reanimate') return pick.score > 1 && (t.sorcery || w === 'oppEnd') ? 15 + pick.score : 0;
    // "Put a +1/+1 counter on target creature you control. It gains hexproof" (Snakeskin Veil): saves it from what is on the stack, as a pump does
    if (u.kind === 'counters' && isCombatTrick(w) && pick.targets.some((x) => x.kind === 'object'
      && stackSaveGain(ctx, x.id, { power: u.plusCounters ?? 0, toughness: u.plusCounters ?? 0 }, u.keywords ?? []) > 0)) return 100 + pick.score;
    if (u.kind === 'attach' || u.kind === 'counters') return (t.sorcery || isMain(w)) && pick.score > 0.5 ? 20 + pick.score : 0;
    // an instant that makes a player draw ("target player draws X cards", Stroke of Genius) waits for the end of the opponent's turn, as untargeted draws do
    if (u.kind === 'draw' && !t.sorcery) return pick.score > 0 && w === 'oppEnd' ? 3 + pick.score : 0;
    return pick.score > 0 && (t.sorcery || w === 'oppEnd' || isMain(w)) ? 3 + pick.score : 0;
  }
  // Harm: aimed at the opponent's best thing.
  const hitsObject = pick.targets.some((x) => x.kind === 'object');
  if (!hitsObject) {
    // Only players: burn to the face, discard. Instants wait for the end step.
    if (pick.score <= 0) return 0;
    if (t.sorcery) return smallXShot(ctx, u) ? 0 : 5 + pick.score;
    if (w === 'myMain2' && shedAnyway(ctx, ctx.casting)) return 5 + pick.score; // used now rather than discarded at this turn's cleanup
    if (w === 'response' && discardedAnyway(ctx, ctx.casting)) return 5 + pick.score; // used now rather than discarded to the opponent's spell
    if (w !== 'oppEnd') return 0;
    return pick.score >= (t.repeatable || lostAfterThisTurn(ctx) ? 0.1 : 2.5) || burnPlan(ctx, u, pick) || (u.kind === 'damage' && spareBurn(ctx)) || faceOnly(u) ? 5 + pick.score : 0;
  }
  // damage to the bot's own creature for its "whenever this is dealt damage" trigger (pinging Ripjaw Raptor draws, Sun-Crowned Hunters deals 3 to an
  // opponent; targets.ts#enrageGain): timed as damage to the opponent's face is, a repeatable pinger at the end of the opponent's turn
  if (u.kind === 'damage' && pick.targets.every((x) => x.kind === 'object' && controller(ctx, x.id) === ctx.me)) {
    if (pick.score <= 0) return 0;
    if (t.sorcery) return 5 + pick.score;
    if (w !== 'oppEnd') return 0;
    return pick.score >= (t.repeatable || lostAfterThisTurn(ctx) ? 0.1 : 2.5) ? 5 + pick.score : 0;
  }
  // a creature an Aura already keeps from attacking and blocking (Pacifism, value.ts) with no ability left to use is not worth a removal spell, unless the
  // card would otherwise be discarded at the bot's next cleanup (CR 402.2, 514.1); bouncing it would even free it from the Aura (CR 303.4c, 704.5m)
  if (pick.targets.every((x) => x.kind === 'object' && idleNeutralized(ctx, x.id)) && !shedAnyway(ctx, ctx.casting)) return 0;
  // returning the bot's own card to its hand in response to the opponent's removal aimed at it (CR 608.2b; rescue.ts#takenByTop)
  if (w === 'response' && u.kind === 'bounce' && pick.score > 0 && pick.targets.some((x) => x.kind === 'object' && takenByTop(ctx, x.id))) return 100 + pick.score;
  // removal on the opponent's creature that their pump or Aura on the stack is aimed at: the creature goes and their spell does nothing (CR 608.2b)
  if (w === 'response' && pick.score >= 3 && ['damage', 'destroy', 'exile', 'bounce', 'debuff'].includes(u.kind) && pick.targets.some((x) => x.kind === 'object' && answersTrick(ctx, x.id))) return 250 + pick.score;
  if (t.sorcery) return pick.score >= 2.5 ? 30 + pick.score : 0;
  // tapping an attacking creature doesn't remove it from combat (CR 506.4), and an untapped one that doesn't attack no longer matters this turn
  if (w === 'oppAttack' && u.kind === 'tap') return 0;
  const upkeepTap = upkeepTapScore(ctx, u, pick);
  if (upkeepTap !== undefined) return upkeepTap;
  // a piece of a loop its controller can start now (combos.ts): at the first chance, in any window, before the loop runs (CR 732.2)
  if (pick.targets.some((x) => x.kind === 'object' && controller(ctx, x.id) !== ctx.me && loopPiece(ctx, x.id))) return 45 + pick.score;
  if (w === 'oppAttack') {
    // Prefer the attackers: removal is best spent on a creature that is about to hit. M12-6: with several opponents, about to hit the bot (CR 506.2).
    const hitsMe = (a: { defendingPlayer: string }): boolean => !multi(ctx) || a.defendingPlayer === ctx.me;
    const atMe = (ctx.view.combat?.attackers ?? []).filter(hitsMe).map((a) => a.id);
    // every attacker coming at the bot is one of its untapped creatures blocks, kills and survives: those blocks are left to do it (CR 509.1a, 510.1)
    const free = blockedForFree(ctx, atMe);
    if (atMe.every((id) => free.has(id))) return 0;
    const attacking = pick.targets.some((x) => x.kind === 'object' && atMe.includes(x.id));
    return attacking && pick.score >= 3 ? 40 + pick.score : 0;
  }
  // an instant the bot would discard at this turn's cleanup (CR 514.1): spent on any worthwhile target now
  if (w === 'myMain2' && pick.score >= 0.5 && shedAnyway(ctx, ctx.casting)) return 25 + pick.score;
  // tapping the opponent's creature in their upkeep (Icy Manipulator, Gideon's Lawkeeper): it can't attack this turn (CR 508.1a) and stays tapped through
  // the bot's next turn, as it untaps only in its controller's untap step (CR 502.3); better than the same tap at their end step
  if (u.kind === 'tap' && w === 'other' && !isMyTurn(ctx) && step(ctx) === 'upkeep' && pick.targets.some((x) => x.kind === 'object' && couldAttack(ctx, x.id))) {
    return pick.score >= (HARM_THRESHOLD.oppEnd ?? 2) ? 25 + pick.score : 0;
  }
  const threshold = HARM_THRESHOLD[w];
  if (threshold === undefined) return 0;
  // A full hand at the end of the opponent's turn, or an exiled card that can't be played after this turn: use it rather than lose it.
  const relaxed = w === 'oppEnd' && (hand(ctx, ctx.me).length >= 7 || lostAfterThisTurn(ctx)) ? 0.5 : threshold;
  return pick.score >= relaxed ? 25 + pick.score : 0;
}

/**
 * Burn that wins (CR 704.5a) cast from the hand at instant speed while the opponent holds cards and two untapped mana that can make blue (a counterspell,
 * CR 701.6a) waits: on the bot's own turn until the opponent's, then until they tap low, cast a spell, attack or reach their end step. Countered at their
 * end step, they stay tapped through the bot's next turn (CR 502.3). Two-player only.
 */
function waitOutCounter(ctx: Ctx, u: TargetUse, pick: Pick, t: Timing): boolean {
  if (multi(ctx) || t.sorcery || u.kind !== 'damage' || ctx.casting === undefined || !pick.targets.every((x) => x.kind === 'player')) return false;
  if (!isMyTurn(ctx) && ['oppEnd', 'oppAttack', 'oppBlock', 'response'].includes(t.window)) return false;
  return hand(ctx, ctx.opp).length > 0 && blueOpen(ctx, ctx.opp) >= 2;
}

/** The opponent's untapped mana, counted only when one of its sources can make blue. */
function blueOpen(ctx: Ctx, player: PlayerId): number {
  try {
    if (!manaSources(ctx.state, player).some((src) => src.modes.some((m) => m.units.flat().includes('U')))) return 0;
  } catch { return 0; }
  return availableMana(ctx, player);
}

/** An opponent's untapped creature that can attack this turn: not summoning sick, some power, no defender (CR 302.6, 702.3b). */
function couldAttack(ctx: Ctx, id: ObjectId): boolean {
  return controller(ctx, id) !== ctx.me && isType(ctx, id, 'Creature') && canTapToAttack(ctx, id) && pt(ctx, id).power > 0 && !kw(ctx, id, 'defender');
}

/** An opponent's creature kept from attacking and blocking by an Aura (`neutralized`) that has no activated ability other than a mana ability (CR 605.1a). */
function idleNeutralized(ctx: Ctx, id: ObjectId): boolean {
  if (controller(ctx, id) === ctx.me || !isType(ctx, id, 'Creature') || !neutralized(ctx, id)) return false;
  return !(ctx.chars(id)?.abilities ?? []).some((a) => a.def.kind === 'activated' && !a.def.isMana);
}

/**
 * More burn in the bot's hand ("deals N damage to any target", CR 120.3) than the opponent has creatures, plus one kept back: the extra is spent on the
 * opponent's face at the end of their turn instead of waiting for creatures that may never come (CR 704.5a: every point brings the win closer).
 */
function spareBurn(ctx: Ctx): boolean {
  if (multi(ctx)) return false;
  // with a storm spell in hand (CR 702.40a) the other burn is kept for the chain on the bot's own turn (storm.ts)
  const has = (id: ObjectId, k: string): boolean => (ctx.view.defs[ctx.view.objects[id]?.defId ?? '']?.faces[0]?.abilities ?? []).some((a) => a.kind === 'keyword' && a.keyword === k);
  if (hand(ctx, ctx.me).some((id) => has(id, 'storm'))) return false;
  // a madness card (CR 702.35a) is not spare burn: it waits to be discarded and cast for its madness cost
  const burn = hand(ctx, ctx.me).filter((id) => {
    if (has(id, 'madness')) return false;
    const program = programOf(spellAbilityOf(ctx.view.defs[ctx.view.objects[id]?.defId ?? ''], 0));
    return summarize(program).uses.some((u) => u.kind === 'damage' && u.polarity === 'harm' && ['anyTarget', 'objectOrPlayer'].includes(u.spec.kind));
  }).length;
  return burn > creatures(ctx, ctx.opp).length + 1;
}

/**
 * A tap in the opponent's upkeep (Icy Manipulator, Gideon's Lawkeeper, Frost Breath): the creature it taps stays tapped through that turn's combat, so
 * it can't attack (CR 302.6, 508.1a). Worth it on a creature of the active player's that could attack and that none of the bot's untapped creatures
 * blocks, kills and survives (attack.ts#blockedForFree). Undefined outside the opponent's upkeep or for any other use.
 */
function upkeepTapScore(ctx: Ctx, u: TargetUse, pick: Pick): number | undefined {
  if (u.kind !== 'tap' || isMyTurn(ctx) || step(ctx) !== 'upkeep') return undefined;
  const active = ctx.view.turn.activePlayer;
  const attackers = pick.targets.flatMap((x) => (x.kind === 'object' && controller(ctx, x.id) === active && isType(ctx, x.id, 'Creature')
    && canTapToAttack(ctx, x.id) && !kw(ctx, x.id, 'defender') && pt(ctx, x.id).power > 0 ? [x.id] : []));
  if (attackers.length === 0) return 0;
  const free = blockedForFree(ctx, attackers);
  if (attackers.every((id) => free.has(id))) return 0;
  return pick.score >= 2 ? 25 + pick.score : 0;
}

/**
 * An exiled card the bot may play only until the end of this turn ("Until end of turn, you may play those cards", Act on Impulse; "until the end of your
 * next turn" on that next turn, CR 611.2a, 514.2): no lasting permission (adventure, foretell, plot) lets it wait for the opponent's end step, and
 * a card not played by then is lost to the bot, so an instant's harm is worth using for even a little.
 */
export function exilePermitEndsThisTurn(ctx: Ctx, id: ObjectId): boolean {
  let ending = false;
  for (const e of ctx.view.continuousEffects ?? []) {
    const f = e.effect as { s?: string; action?: string; of?: { is?: { ref?: string; objects?: { id: ObjectId }[] } } };
    if (f.s !== 'permit' || (f.action !== 'play' && f.action !== 'cast') || !(f.of?.is?.objects ?? []).some((h) => h.id === id)) continue;
    const endsNow = e.duration.d === 'endOfTurn' || (e.duration.d === 'endOfNextTurn' && e.startedTurn < ctx.view.turn.number);
    if (!endsNow) return false;
    ending = true;
  }
  return ending;
}

/** The card being cast is exiled with a permission that ends this turn, on the bot's own turn (`exilePermitEndsThisTurn`). */
function lostAfterThisTurn(ctx: Ctx): boolean {
  return ctx.casting !== undefined && isMyTurn(ctx) && ctx.view.objects[ctx.casting]?.zone === 'exile' && exilePermitEndsThisTurn(ctx, ctx.casting);
}

/**
 * Damage or life loss that can never be aimed at a creature ("target player or planeswalker", Flames of the Blood Hand, CR 115.1): holding it waits
 * for nothing, so at the end of the opponent's turn it goes at the face, as a face-only sorcery does in the bot's main phase.
 */
/**
 * A spell with {X} in its mana cost aimed only at a player for less than 3 damage or life loss that doesn't win (CR 107.3, 120.3): the card grows with the
 * bot's mana, so it is kept for a bigger X or a creature (Fireball for 1), unless the bot would discard it at its next cleanup anyway (CR 514.1).
 */
function smallXShot(ctx: Ctx, u: TargetUse): boolean {
  if (u.kind !== 'damage' && u.kind !== 'loseLife') return false;
  const c = ctx.casting !== undefined ? ctx.chars(ctx.casting) : null;
  if (!(c?.manaCost ?? []).some((m) => m.kind === 'variable')) return false;
  return u.amount < 3 && !shedAnyway(ctx, ctx.casting);
}

function faceOnly(u: TargetUse): boolean {
  if (u.kind !== 'damage' && u.kind !== 'loseLife') return false;
  if (u.spec.kind === 'player') return true;
  // "target player or planeswalker" (Skullcrack), or an object spec whose filter leaves creatures out
  const types = u.spec.kind === 'anyTarget' ? undefined : (u.spec as { filter?: ObjectFilter }).filter?.types;
  return types !== undefined && types.length > 0 && !types.includes('Creature');
}

/**
 * Burn at a player's face at the end of their turn when the rest of the bot's burn in hand finishes them (CR 120.3a, 704.5a): holding it for a creature
 * gains nothing once the race is on, and the bot untaps next.
 */
function burnPlan(ctx: Ctx, u: TargetUse, pick: Pick): boolean {
  if (u.kind !== 'damage' && u.kind !== 'loseLife') return false;
  const p = pick.targets.find((x) => x.kind === 'player' && x.id !== ctx.me);
  return p !== undefined && u.amount > 0 && life(ctx, p.id) <= u.amount + handBurn(ctx, ctx.casting);
}

/**
 * CR 402.2, 514.1: the card in the bot's hand would be discarded at its next cleanup step anyway: two-player, the hand, with the draw of its next turn
 * when it is the opponent's turn, less a land it can play and the other spells it could cast by then (a counterspell aside: those wait), is over seven,
 * and the cards the bot would discard (`cardsToShed`) include a copy of it. False with several opponents (more spells to answer before that cleanup) and
 * when one of its permanents changes the maximum hand size (Reliquary Tower, Spellbook): the bot does not read it.
 */
function shedAnyway(ctx: Ctx, id: ObjectId | undefined): boolean {
  const o = id !== undefined ? ctx.view.objects[id] : undefined;
  if (!o || o.zone !== 'hand' || o.owner !== ctx.me || multi(ctx)) return false;
  const mine = ctx.view.zones.battlefield.filter((p) => controller(ctx, p) === ctx.me);
  if (mine.some((p) => /maximum hand size/i.test(ctx.view.defs[ctx.view.objects[p]?.defId ?? '']?.faces.map((f) => f.oracleText ?? '').join('\n') ?? ''))) return false;
  const cards = hand(ctx, ctx.me);
  const land = cards.some((h) => ctx.chars(h)?.types.includes('Land'));
  const lands = battlefield(ctx, ctx.me, 'Land').length + (land ? 1 : 0);
  const counters = (h: ObjectId): boolean => {
    const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[h]?.defId ?? ''], 0);
    return summarize(ab && ab.kind !== 'manual' ? programOf(ab) : undefined).uses.some((u) => u.kind === 'counter');
  };
  const castable = cards.filter((h) => { const c = ctx.chars(h); return h !== id && c && !c.types.includes('Land') && c.manaValue <= lands && !counters(h); }).length;
  const excess = cards.length + (isMyTurn(ctx) ? 0 : 1) - (land ? 1 : 0) - castable - 7;
  if (excess <= 0) return false;
  return cardsToShed(ctx, cards, excess).some((h) => ctx.view.objects[h]?.defId === o.defId);
}

/**
 * How many cards the opponent's spell or ability on top of the stack makes the bot discard, the bot choosing which (CR 701.9a, 701.9b): "target player
 * discards two cards" aimed at the bot (Mind Rot), "each opponent discards a card". 0 for none, or for a discard the opponent chooses or that is at random.
 */
function discardComing(ctx: Ctx): number {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) === ctx.me) return 0;
  const program = programOf(stackAbility(ctx, top));
  const x = ctx.view.objects[top]?.stack?.x ?? 0;
  let n = 0;
  for (const st of program?.steps ?? []) {
    const d = st as { op?: string; who?: { ref?: string; id?: string; who?: string }; count?: unknown; filter?: unknown; mode?: string };
    if (d.op !== 'discard' || d.filter !== undefined || (d.mode !== undefined && d.mode !== 'choose') || !d.who) continue;
    const count = d.count === 'hand' ? Infinity : qty(d.count as never, x);
    const me = d.who.ref === 'target' ? chosenTargets(ctx, top, d.who.id ?? '').some((t) => t.kind === 'player' && t.id === ctx.me)
      : (d.who.ref === 'each' && (d.who.who === 'opponent' || d.who.who === 'player')) || (d.who.ref === 'anOpponent' && !multi(ctx));
    if (me) n += count;
  }
  return n;
}

/**
 * In response to the opponent's discard (`discardComing`): a card in the bot's hand it would discard anyway, because its hand is no bigger than the
 * discard or the card is among the ones it would choose to lose (`cardsToShed`). Cast in response, the card is used instead of lost (CR 117.7, 405.5).
 */
export function discardedAnyway(ctx: Ctx, id: ObjectId | undefined): boolean {
  const o = id !== undefined ? ctx.view.objects[id] : undefined;
  // a card that is better discarded (madness, flashback: CR 702.35a, 702.34a) is not saved this way
  if (!o || o.zone !== 'hand' || o.owner !== ctx.me || discardEase(ctx, id!) > 0) return false;
  const n = discardComing(ctx);
  if (n <= 0) return false;
  const cards = hand(ctx, ctx.me);
  if (cards.length <= n) return true;
  return cardsToShed(ctx, cards, n, true).some((h) => h === id);
}

/**
 * A "destroy all creatures" sweep (Wrath of God) while the only opponent has one creature, the bot none, and that creature would take more than four
 * attacks to kill the bot: one card for a whole wipe, which keeps for a bigger board. A damage sweep (Pyroclasm, an X) is cheaper and left alone.
 */
function loneSmallTarget(ctx: Ctx, s: Summary): boolean {
  if (multi(ctx) || s.sweepDamage !== Infinity || creatures(ctx, ctx.me).length > 0) return false;
  // a miracle card the bot's mana could not cast in full is cast now or never (CR 702.94a): it does not keep for a bigger board
  const casting = ctx.casting !== undefined ? ctx.chars(ctx.casting) : null;
  if (casting && casting.keywords.some((k) => k.keyword === 'miracle') && availableMana(ctx, ctx.me) < casting.manaValue) return false;
  const theirs = creatures(ctx, ctx.opp);
  return theirs.length === 1 && life(ctx, ctx.me) > 4 * Math.max(0, pt(ctx, theirs[0]!).power);
}

/** Net value of a board sweep: the opponent's creatures it kills minus the bot's own (CR 704.5g; Infinity = destroy all). */
export function sweepNet(ctx: Ctx, damage: number): number {
  const dies = (id: string): boolean => !kw(ctx, id, 'indestructible') && (damage === Infinity || lethalDamage(ctx, id) <= damage);
  const sum = (ids: string[]): number => ids.filter(dies).reduce((n, id) => n + value(ctx, id), 0);
  // M12-6 (A9): with several opponents, every opponent's creatures it kills
  const theirs = multi(ctx) ? ctx.opps.flatMap((p) => creatures(ctx, p)) : creatures(ctx, ctx.opp);
  return sum(theirs) - sum(creatures(ctx, ctx.me)) * 1.2;
}

/**
 * M12-6 (A8): who would pay an "unless" cost of a counterspell (CR 118.12a): two-player, the opponent; with several opponents, the controller of the
 * targeted spell, or the opponent with the most mana when the bot can't tell.
 */
function payer(ctx: Ctx, pick: Pick): PlayerId {
  if (!multi(ctx)) return ctx.opp;
  for (const t of pick.targets) {
    const c = t.kind === 'object' ? controller(ctx, t.id) : null;
    if (c !== null && ctx.opps.includes(c)) return c;
  }
  return [...ctx.opps].sort((a, b) => availableMana(ctx, b) - availableMana(ctx, a))[0]!;
}

export const isCreatureId = (ctx: Ctx, id: ObjectId): boolean => isType(ctx, id, 'Creature');
