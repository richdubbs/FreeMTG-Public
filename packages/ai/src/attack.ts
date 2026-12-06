/**
 * Declaring attackers (CR 508.1). A creature attacks when no blocker the opponent has can kill it for free, or when the trade is fair; everything attacks when
 * the attack is lethal through the best blocks; and enough creatures stay home that the opponent's next attack is not lethal.
 */
import { attackLifeCost, blockSlots, selfAttackLifeCost } from './selfharm';
import { blockDenial, cantActAlone, hasQuality, type DeclareAttackersDecision, type ObjectFilter, type ObjectId, type PlayerId, type ManaSymbol } from '@openmtg/engine';
import { availableMana, canTapToAttack, combatPower, commanderDamageLeft, controller, creatures, gainsNoLife, hand, isType, kw, lethalDamage, life, multi, poison, pt, type Ctx, boardPower } from './context';
import { fight, fighter, toPlayer, type Fighter } from './fight';
import { handCosts, manaUnits, manaUnitsBy, payable } from './mana';
import { heldPumps, heldReach, matchesFor, payableTogether } from './stakes';
import { programOf, summarize } from './intent';
import { borrowedThisTurn, leavesAtEndStep, removesAttackers } from './rescue';
import { spellAbilityOf } from './source';
import { keywordValue, neverAttacks, value, ultimateOf } from './value';
import { heldCastPump } from './castpay';
import type { Unit } from './mana';

/** A protection attackers would gain before blocks (Mother of Runes on one, Brave the Elements on each white one): their ids and the quality ("color:G"). */
export type Grant = { ids: readonly ObjectId[]; quality: string };

/**
 * Could `blocker` block `attacker` as far as the bot can tell (flying needs flying or reach, CR 702.9b, 702.17b)? The engine's own block rules answer the
 * rest of CR 509.1b: fear, intimidate, skulk, landwalk, protection, "can't be blocked" and "can't block". The engine decides for real at the block.
 * `grant`: a protection the attacker is counted as having too when it is one of the grant's.
 */
export function couldBlock(ctx: Ctx, blocker: ObjectId, attacker: ObjectId, grant?: Grant): boolean {
  if (kw(ctx, attacker, 'flying') && !kw(ctx, blocker, 'flying') && !kw(ctx, blocker, 'reach')) return false;
  if (kw(ctx, attacker, 'shadow') !== kw(ctx, blocker, 'shadow')) return false;
  if (kw(ctx, attacker, 'horsemanship') && !kw(ctx, blocker, 'horsemanship')) return false;
  // CR 702.16f: an attacker with protection from a quality can't be blocked by a creature with it
  const b = ctx.chars(blocker);
  const prot = (ctx.chars(attacker)?.keywords ?? []).flatMap((k) => (k.keyword === 'protection' && typeof k.quality === 'string' ? [k.quality] : []));
  if (grant?.ids.includes(attacker)) prot.push(grant.quality);
  if (b && prot.some((q) => hasQuality({ colors: b.colors, types: b.types, subtypes: b.subtypes, supertypes: b.supertypes, manaValue: b.manaValue, onBattlefield: true }, q))) return false;
  return !cantBeBlockedBy(ctx, blocker, attacker);
}

/**
 * CR 509.1b: a "can't be blocked" effect on the attacker ("target creature can't be blocked this turn", Rogue's Passage), or any other restriction the
 * engine's block rules hold against this pair, asked of the engine with the blocker as if it were an untapped creature (it may untap or animate before
 * it blocks). Unknown objects can block.
 */
function cantBeBlockedBy(ctx: Ctx, blocker: ObjectId, attacker: ObjectId): boolean {
  const bo = ctx.view.objects[blocker];
  const ao = ctx.view.objects[attacker];
  const bc = ctx.chars(blocker);
  const ac = ctx.chars(attacker);
  if (!bo || !ao || !bc || !ac || bo.zone !== 'battlefield') return false;
  const asCreature = bc.types.includes('Creature') ? bc : { ...bc, types: [...bc.types, 'Creature' as const] };
  try { return blockDenial(ctx.state, { ...bo, tapped: false, phasedOut: false }, asCreature, ao, ac, bc.controller) !== null; } catch { return false; }
}

/**
 * A player's untapped creatures that can block this combat: one that "can't block alone" (Craven Hulk, CR 506.5, 509.1b) blocks only with another
 * creature, so it does not count when it is the only one.
 */
export function openBlockers(ctx: Ctx, player: PlayerId): ObjectId[] {
  const open = creatures(ctx, player).filter((id) => !ctx.view.objects[id]?.tapped);
  if (open.length !== 1) return open;
  try { return cantActAlone(ctx.state, 'block', open[0]!) ? [] : open; } catch { return open; }
}

/**
 * The bot's creature could block this attacker alone (CR 509.1a; not one with menace, CR 702.111b), destroy it and survive, by the combat estimate: first
 * strike and double strike (CR 702.7b, 702.4b; a double striker's two hits add up), deathtouch (CR 702.2b) and indestructible (CR 702.12b).
 */
export function winsBlock(ctx: Ctx, b: ObjectId, attacker: ObjectId): boolean {
  if (!couldBlock(ctx, b, attacker) || kw(ctx, attacker, 'menace')) return false;
  const o = fight(fighter(ctx, attacker), [fighter(ctx, b)]);
  return o.attackerDies && !o.killed.includes(b);
}

/**
 * The attackers coming at the bot that its untapped creatures can each block alone, kill and survive (`winsBlock`), one blocker each (CR 509.1a): the
 * strongest attacker first, each taking the first such blocker left.
 */
export function blockedForFree(ctx: Ctx, attackers: readonly ObjectId[]): Set<ObjectId> {
  const free = creatures(ctx, ctx.me).filter((b) => !ctx.view.objects[b]?.tapped);
  const out = new Set<ObjectId>();
  for (const a of [...attackers].sort((x, y) => pt(ctx, y).power - pt(ctx, x).power)) {
    const at = free.findIndex((b) => winsBlock(ctx, b, a));
    if (at < 0) continue;
    out.add(a);
    free.splice(at, 1);
  }
  return out;
}

/** "Whenever ~ attacks and isn't blocked" (CR 508.1m, 509.5): a reason to attack even with no power (Swamp Mosquito, Coral Fighters). */
export function paysUnblocked(ctx: Ctx, id: ObjectId): boolean {
  return (ctx.chars(id)?.abilities ?? []).some((ab) => ab.def.kind === 'triggered'
    && (ab.def.trigger?.on ?? []).some((t) => t.ev === 'attacksUnblocked' && (t as { attacker?: { self?: boolean } }).attacker?.self === true));
}

const hits = (f: Fighter): number => f.power * (f.double ? 2 : 1);

/** "All creatures able to block ~ do so" on the creature itself (Taunting Elf) or from an Aura or Equipment attached to it (Lure; CR 509.1c). */
function lures_(ctx: Ctx, id: ObjectId): boolean {
  const pulls = (other: ObjectId, ref: string): boolean => (ctx.chars(other)?.abilities ?? []).some(({ def: a }) => a.kind === 'static' && a.effects.some((e) => {
    const r = e as { s?: string; subject?: { ref?: string; filter?: { types?: string[] } & Record<string, unknown> }; mode?: string; action?: string; other?: { is?: { ref?: string } } };
    return r.s === 'restrict' && r.mode === 'mustIfAble' && r.action === 'block' && r.subject?.ref === 'each' && Object.keys(r.subject.filter ?? {}).every((k) => k === 'types') && r.other?.is?.ref === ref;
  }));
  if (pulls(id, 'self')) return true;
  return Object.keys(ctx.view.objects).some((o) => ctx.view.objects[o]?.attachedTo === id && pulls(o, 'attachedTo'));
}

/**
 * Auras attached to the player `p` that trigger when `p` is attacked (CR 303.4e, 508.1, 603.2): Curse of Opulence's Gold token, Curse of Shallow Graves'
 * Zombie, Curse of Bounty's untap. Each rewards whoever attacks the enchanted player, so attacking `p` gains the bot something the others do not.
 */
function attackedPays(ctx: Ctx, p: PlayerId): number {
  let n = 0;
  for (const id of ctx.view.zones.battlefield) {
    if (ctx.view.objects[id]?.attachedTo !== p) continue;
    n += (ctx.chars(id)?.abilities ?? []).filter((ab) => ab.def.kind === 'triggered'
      && (ab.def.trigger?.on ?? []).some((t) => t.ev === 'attacks' && (t as { defender?: { ref?: string } }).defender?.ref === 'enchantedPlayer')).length;
  }
  return n;
}


/**
 * The most of these hits the opponent's untapped creatures can stop: each blocks one attacker it could block, or as many as it can block (CR 509.1a,
 * 702.9b); a trampler's damage is not stopped (CR 702.19b). The biggest hits first, each kept when the blockers can still be matched to every hit kept
 * (augmenting paths): the largest total any blocks can stop.
 */
function stoppedBy(ctx: Ctx, blockers0: readonly ObjectId[], atks0: readonly { f: Fighter; hit: number }[], grant?: Grant): number {
  // "All creatures able to block ~ do so" (Lure, Taunting Elf; CR 509.1c): each creature able to block such an attacker blocks it, so it stops that
  // attacker (a trampler's damage still gets through) and no other
  const lures = atks0.filter((a) => lures_(ctx, a.f.id));
  const lured = new Set(blockers0.filter((b) => blockSlots(ctx, b) === 1 && lures.some((a) => couldBlock(ctx, b, a.f.id))));
  const blockers = blockers0.filter((b) => !lured.has(b));
  const held = lures.filter((a) => !a.f.trample && blockers0.some((b) => lured.has(b) && couldBlock(ctx, b, a.f.id))).reduce((n, a) => n + a.hit, 0);
  if (lures.length > 0) return held + stoppedBy(ctx, blockers, atks0.filter((a) => !lures.includes(a)), grant);
  const atks = atks0;
  // a blocked trampler still assigns lethal damage to its blocker before the rest goes through (CR 702.19b; 1 with deathtouch, CR 702.19c): what the
  // biggest blocker that could take it stops, after the attackers without trample are blocked
  const absorbs = (a: { f: Fighter; hit: number }): number => {
    if (!a.f.trample) return a.hit;
    const most = Math.max(0, ...blockers.filter((b) => couldBlock(ctx, b, a.f.id, grant)).map((b) => (kw(ctx, a.f.id, 'deathtouch') ? 1 : lethalDamage(ctx, b))));
    return Math.min(a.hit, most);
  };
  const plain = atks.filter((a) => !a.f.trample && a.hit > 0).sort((a, b) => b.hit - a.hit);
  const tramplers = atks.filter((a) => a.f.trample && a.hit > 0 && absorbs(a) > 0).sort((a, b) => absorbs(b) - absorbs(a));
  const order = [...plain, ...tramplers];
  const placed = blockMatch(ctx, blockers, order.map((a) => a.f), atks.length, grant);
  return order.reduce((n, a, i) => n + (placed[i] ? absorbs(a) : 0), 0);
}

/** The most of these attackers (in this order of preference) the blockers can block at once, each blocker blocking one or as many as it can (CR 509.1a). */
function blockMatch(ctx: Ctx, blockers: readonly ObjectId[], order: readonly Fighter[], most: number, grant?: Grant): boolean[] {
  return matchBlocks(ctx, blockers.flatMap((b) => Array.from({ length: Math.min(blockSlots(ctx, b), most) }, () => b)), order.map((a) => a.id), grant);
}

/**
 * Which of these attackers (in this order of preference) the blocker slots can block at once (augmenting paths). An attacker with menace takes two
 * blockers (CR 702.111b): it counts as blocked only when both its places are filled.
 */
function matchBlocks(ctx: Ctx, slots: readonly ObjectId[], attackers: readonly ObjectId[], grant?: Grant): boolean[] {
  const need = attackers.flatMap((id, i) => (kw(ctx, id, 'menace') ? [i, i] : [i]));
  const can = need.map((i) => slots.map((b) => couldBlock(ctx, b, attackers[i]!, grant)));
  const owner: (number | undefined)[] = slots.map(() => undefined);
  const place = (i: number, seen: boolean[]): boolean => {
    for (let j = 0; j < slots.length; j++) {
      if (!can[i]![j] || seen[j]) continue;
      seen[j] = true;
      if (owner[j] === undefined || place(owner[j]!, seen)) { owner[j] = i; return true; }
    }
    return false;
  };
  const placed = need.map((_, k) => place(k, slots.map(() => false)));
  return attackers.map((_, i) => need.every((x, k) => x !== i || placed[k]));
}

/**
 * Whether this attacker attacks on its own: no blocker among `blockers` that could block it (menace needs two, CR 702.111b) kills it for free or in a
 * trade worth less than it (`slack`: how much worse a trade it accepts).
 */
export function safeAttack(ctx: Ctx, f: Fighter, blockers: readonly ObjectId[] = openBlockers(ctx, ctx.opp), slack = life(ctx, ctx.opp) <= 6 ? 1.5 : 0, noPowerOk = false): boolean {
  if (f.power <= 0 && !paysUnblocked(ctx, f.id) && !noPowerOk) return false;
  let possible = blockers.filter((b) => couldBlock(ctx, b, f.id));
  if (kw(ctx, f.id, 'menace') && possible.length < 2) possible = []; // CR 702.111b
  for (const b of possible) {
    const bf = fighter(ctx, b);
    const o = fight(f, [bf]);
    if (!o.attackerDies) continue;
    if (!o.killed.includes(b)) return false; // blocked and killed for free
    if (bf.value < f.value - slack) return false; // a bad trade
  }
  return true;
}

/**
 * Attacks on a player with an attack cost (CR 508.1h; Propaganda, Ghostly Prison) that a candidate may also make besides its free ones, for a lethal split
 * only (several opponents): `players` per creature, and whether the bot can pay the taxes of a set of attacks (`fits`).
 */
export interface TaxedFinish { players: ReadonlyMap<ObjectId, readonly PlayerId[]>; fits: (attacks: readonly { attacker: ObjectId; defender: PlayerId }[]) => boolean }

export function chooseAttacks(ctx: Ctx, d: DeclareAttackersDecision, taxed?: TaxedFinish): { attacker: ObjectId; defender: PlayerId | ObjectId }[] {
  if (multi(ctx)) return chooseAttacksMulti(ctx, d, taxed); // M12-6: two or more opponents; a two-player game never gets there (m12 design D16)
  const oppLife = life(ctx, ctx.opp);
  const blockers = openBlockers(ctx, ctx.opp);
  const cands = d.candidates.map((c) => ({ c, f: fighter(ctx, c.id), defender: c.defenders.includes(ctx.opp) ? ctx.opp : c.defenders[0]! }));
  const slack = oppLife <= 6 ? 1.5 : 0;

  /** Could one of the opponent's untapped creatures block it and kill it without dying (CR 509.1a, 510.1)? */
  const freeBlockKills = (f: Fighter): boolean => {
    let possible = blockers.filter((b) => couldBlock(ctx, b, f.id));
    if (kw(ctx, f.id, 'menace') && possible.length < 2) possible = []; // CR 702.111b
    return possible.some((b) => { const o = fight(f, [fighter(ctx, b)]); return o.attackerDies && !o.killed.includes(b); });
  };
  // a creature borrowed until end of turn goes back at the cleanup whatever happens (CR 514.2): blocked and killed, it costs the bot nothing
  const wants = (f: Fighter): boolean => safeAttack(ctx, f, blockers, slack) || (borrowedThisTurn(ctx, f.id) && hits(f) > 0);

  // A pump spell in hand with the mana for it (Giant Growth): one attacker that every single blocker would beat may still attack when the pump wins each
  // of those fights (it lives and kills the blocker), and the two strongest blockers together can't kill it for nothing. The bot casts the pump after
  // blocks only when it wins the fight (targets.ts); unblocked, it is kept.
  const pumps = heldPumps(ctx, new Set(cands.map((x) => x.c.id)));
  const spare = manaUnits(ctx, new Set(cands.map((x) => x.c.id)));
  const withTrick = (f: Fighter): boolean => {
    if (f.power <= 0) return false;
    let possible = blockers.filter((b) => couldBlock(ctx, b, f.id));
    if (kw(ctx, f.id, 'menace') && possible.length < 2) possible = [];
    if (possible.length === 0) return false;
    const bfs = possible.map((b) => fighter(ctx, b));
    const own = ownPumps(ctx, f.id, spare);
    return [...pumps, ...own].some((p) => {
      const up: Fighter = { ...f, power: f.power + p.power, toughness: f.toughness + p.toughness, trample: f.trample || p.trample };
      const singles = bfs.every((bf) => {
        const o = fight(up, [bf]);
        return !o.attackerDies && o.killed.includes(bf.id);
      });
      if (!singles) return false;
      const pair = [...bfs].sort((a, b) => b.power - a.power).slice(0, 2);
      if (pair.length < 2) return true;
      const o = fight(up, pair);
      return !o.attackerDies || o.killed.length > 0;
    });
  };

  // Lethal through the best blocks: each potential blocker stops one attacker, or as many as it can block (CR 509.1a), the biggest ones. Lethal is life
  // to 0 (CR 704.5a) or ten poison counters from infect and toxic (CR 702.90b, 702.164c, 704.5c).
  const unblocked = (pick: (h: { life: number; poison: number }) => number): number => {
    const each = cands.map((x) => pick(toPlayer(x.f, hits(x.f))));
    return each.reduce((n, v) => n + v, 0) - stoppedBy(ctx, blockers, cands.map((x, i) => ({ f: x.f, hit: each[i]! })));
  };
  let alpha = cands.length > 0 && (unblocked((h) => h.life) + pumpReach(ctx, cands.map((x) => x.c.id), blockers) + attackDrain(ctx, cands.map((x) => x.c.id)) >= oppLife || unblocked((h) => h.poison) >= 10 - poison(ctx, ctx.opp)
    || lethalWithReach(ctx, cands.map((x) => x.f), blockers));
  if (alpha && fragileAlpha(ctx, cands)) alpha = false;

  // M11-3 (m11 design 7): CR 903.10a, 704.6c: a commander whose hit would bring its commander damage to the variant's limit wins if unblocked, so it attacks
  // like a lethal attack would. Only in a variant with that rule (`commanderDamageLeft` is null otherwise: Brawl, Duel Commander, any other game).
  // Not into an untapped creature that blocks and kills it for free: the opponent just blocks, and the commander leaves the battlefield for nothing.
  const commanderKill = (x: (typeof cands)[number]): boolean => {
    const left = x.defender === ctx.opp ? commanderDamageLeft(ctx, x.c.id, ctx.opp) : null;
    return left !== null && hits(x.f) > 0 && hits(x.f) >= left && !freeBlockKills(x.f);
  };
  // dead on board whatever stays home: holding back only loses, so everything that can deal damage attacks
  const last = !alpha && deadOnBoard(ctx);
  let attacking = cands.filter((x) => x.c.mustAttack || alpha || wants(x.f) || commanderKill(x) || (last && hits(x.f) > 0));
  if (!alpha && !last) {
    // one pump covers one fight: the most valuable creature it lets attack
    const trick = cands.filter((x) => !attacking.includes(x) && withTrick(x.f)).sort((a, b) => b.f.value - a.f.value)[0];
    if (trick) attacking = [...attacking, trick];
  }
  const paid = survivesAttackTriggers(ctx, attacking, (x) => x.defender);
  if (last) attacking = paid;
  // an alpha strike the triggers cut short is no longer lethal: the rest attack only as they would on their own
  attacking = alpha && paid.length < attacking.length ? keepDefense(ctx, paid.filter((x) => x.c.mustAttack || wants(x.f) || commanderKill(x)), cands.map((x) => x.c.id)) : paid;
  if (!alpha && !last) attacking = keepDefense(ctx, attacking, cands.map((x) => x.c.id));
  // More attackers than the opponent can block (CR 509.1a): the creatures that would not attack on their own join when what gets past every block is at
  // least half the opponent's life, the crack-back still covered.
  if (!alpha && !last) {
    const extra = cands.filter((x) => !attacking.includes(x) && x.defender === ctx.opp && toPlayer(x.f, hits(x.f)).life > 0);
    if (extra.length > 0) {
      const wide = keepDefense(ctx, survivesAttackTriggers(ctx, [...attacking, ...extra], (x) => x.defender), cands.map((x) => x.c.id));
      if (wide.length > attacking.length && swarmPays(ctx, wide.map((x) => x.f), attacking.map((x) => x.f), blockers, oppLife)) attacking = wide;
    }
  }
  if (!alpha && !last) attacking = keepManaHome(ctx, attacking, (x) => x.c.mustAttack === true || commanderKill(x));
  if (!alpha && !last) attacking = guardWalkers(ctx, attacking);
  if (!alpha && !last) attacking = keepTapperHome(ctx, attacking, (x) => x.c.mustAttack === true || commanderKill(x));
  if (!alpha && !last) attacking = guardDesignation(ctx, attacking, cands.map((x) => x.c.id));
  if (!alpha && !last) attacking = takeDesignation(ctx, attacking, cands, blockers);
  if (!alpha && !last) attacking = attacking.filter((x) => x.c.mustAttack === true || commanderKill(x) || !pingsAsMuch(ctx, x.c.id, hits(x.f)));
  if (!alpha && !last) attacking = attacking.filter((x) => x.c.mustAttack === true || commanderKill(x) || !tokensAsMuch(ctx, x.c.id, hits(x.f)));
  // A creature sacrificed or exiled at the next end step whatever it does (Hellspark Elemental, Ball Lightning, an unearthed creature, Urabrask's Forge's
  // Horror token; CR 603.7) keeps nothing by staying home and can't block on the opponent's turn: it attacks whenever it can deal damage
  if (!alpha && !last) {
    const doomed = cands.filter((x) => !attacking.includes(x) && x.defender === ctx.opp && hits(x.f) > 0 && x.c.onlyAlone !== true && x.c.onlyWith === undefined && leavesAtEndStep(ctx, x.c.id));
    if (doomed.length > 0) attacking = survivesAttackTriggers(ctx, [...attacking, ...doomed], (x) => x.defender);
  }
  if (!last && attacking.length > 1 && knownAttackerSweep(ctx)) attacking = oneIntoSweep(attacking);
  // "Can't attack alone" (CR 506.5, 508.1c): the only attacker would be refused, so another creature goes with it when no blocker kills that one for free
  // or in a bad trade (an Ornithopter with no power counts) and the crack-back stays survivable; with none, no attack at all
  if (attacking.length === 1 && attacking[0]!.c.onlyWithOthers === true) {
    const lone = attacking[0]!;
    const partner = cands.filter((x) => x !== lone && x.c.onlyAlone !== true && x.c.onlyWith === undefined && safeAttack(ctx, x.f, blockers, slack, true))
      .sort((a, b) => a.f.value - b.f.value)
      .find((x) => last || keepDefense(ctx, [lone, x], cands.map((y) => y.c.id)).length === 2);
    if (!partner) return [];
    attacking = [lone, partner];
  }
  // "Can only attack alone" (CR 506.5, 508.1c): with other attackers it stays home
  if (attacking.length > 1) attacking = attacking.filter((x) => x.c.onlyAlone !== true);
  // "Can't attack unless a creature with greater power also attacks" (CR 508.1c; Okk): without one of its partners in the attack it stays home
  for (let again = true; again;) {
    const ids = new Set(attacking.map((x) => x.c.id));
    const keep = attacking.filter((x) => x.c.onlyWith === undefined || x.c.onlyWith.filter((id) => ids.has(id)).length >= (x.c.onlyWithCount ?? 1)); // onlyWithCount: "unless at least two other creatures attack" (Orcish Conscripts)
    again = keep.length !== attacking.length;
    attacking = keep;
  }
  // (dropping it may leave a lone creature that can't attack alone: no attack at all then)
  if (attacking.length === 1 && attacking[0]!.c.onlyWithOthers === true) return [];
  const defenders = alpha ? new Map<ObjectId, ObjectId>() : finishers(ctx, d, attacking.filter((x) => !commanderKill(x)));
  return attacking.map((x) => ({ attacker: x.c.id, defender: defenders.get(x.c.id) ?? x.defender }));
}

/**
 * A boost to the bot's creatures for this turn cast before combat (Overrun, Triumph of the Hordes, CR 611.2a): whether, boosted, any creature that can
 * attack this turn would attack (as `chooseAttacks` weighs each one), or all of them together would be lethal. Two players only (true otherwise).
 */
export function boostedAttackWorthIt(ctx: Ctx, boostOf: (id: ObjectId) => { power: number; toughness: number; keywords: readonly string[] } | null, entering: readonly ObjectId[] = []): boolean {
  if (multi(ctx)) return true;
  // a boost that gives haste lets this turn's creatures attack too (CR 702.10b, 302.6), the creature spell bringing it among them (`entering`)
  const ready = (id: ObjectId): boolean => canTapToAttack(ctx, id) || (boostOf(id)?.keywords.includes('haste') === true && (entering.includes(id) || ctx.view.objects[id]?.tapped === false));
  const fs = [...creatures(ctx, ctx.me), ...entering].filter((id) => ready(id) && !kw(ctx, id, 'defender')).flatMap((id) => {
    const b = boostOf(id);
    if (!b) return [];
    const f = fighter(ctx, id, b);
    const added = [...new Set(b.keywords)].filter((k) => !kw(ctx, id, k));
    const worth = f.value + b.power * 1.5 + b.toughness + added.reduce((n, k) => n + keywordValue(k), 0); // as `value` reads it once boosted
    return [{ ...f, value: worth, trample: f.trample || b.keywords.includes('trample'), infect: f.infect || b.keywords.includes('infect') }];
  });
  if (fs.length === 0) return false;
  const blockers = openBlockers(ctx, ctx.opp);
  const slack = life(ctx, ctx.opp) <= 6 ? 1.5 : 0;
  return fs.some((f) => safeAttack(ctx, f, blockers, slack)) || lethalThrough(ctx, fs, 0);
}

/**
 * What creature `id` can do to itself after blocks with the mana `units` (CR 602.2, 611.2, 702.108a): its own pump ability ("{B}: ~ gets +1/+1 until end
 * of turn", Nantuko Shade; Rootwalla's once each turn) as many times as the mana pays, and its "whenever you cast" pumps (prowess) from target-free
 * instants in hand (castpay.ts#heldCastPump). Each is one way to win a block; they are not added together.
 */
function ownPumps(ctx: Ctx, id: ObjectId, units: readonly Unit[]): { power: number; toughness: number; trample: boolean }[] {
  const out: { power: number; toughness: number; trample: boolean }[] = [];
  for (const { def } of ctx.chars(id)?.abilities ?? []) {
    if (def.kind !== 'activated' || def.isMana || def.cost.tap || def.cost.untap || (def.cost.other ?? []).length > 0 || def.cost.loyalty !== undefined || def.sorcerySpeed) continue;
    const mana = def.cost.mana ?? [];
    if (mana.length === 0 || mana.some((m) => m.kind === 'variable')) continue;
    const s = summarize(def.effect);
    const p = s.selfPump;
    if (!p || p.power <= 0 || s.uses.length > 0 || s.manual) continue;
    const max = def.limit?.per === 'turn' ? def.limit.max : 20;
    let k = 0;
    while (k < max && payable(units, Array.from({ length: k + 1 }, () => mana).flat())) k++;
    if (k > 0) out.push({ power: k * p.power, toughness: k * p.toughness, trample: false });
  }
  const cast = heldCastPump(ctx, id, units);
  if (cast) out.push({ ...cast, trample: false });
  return out;
}

/**
 * Firebreathing ("{R}: ~ gets +1/+0 until end of turn", Shivan Dragon, Frozen Shade; CR 602.2, 611.2) on an attacker none of the opponent's untapped
 * creatures could block: the most extra damage the bot's untapped mana pays for with one such ability (CR 510.1a). Infect damage is poison, not life.
 */
function pumpReach(ctx: Ctx, attackers: readonly ObjectId[], blockers: readonly ObjectId[]): number {
  const units = manaUnits(ctx);
  let best = 0;
  for (const id of attackers) {
    if (kw(ctx, id, 'infect') || blockers.some((b) => couldBlock(ctx, b, id))) continue;
    for (const { def } of ctx.chars(id)?.abilities ?? []) {
      if (def.kind !== 'activated' || def.isMana || def.cost.tap || def.cost.untap || (def.cost.other ?? []).length > 0 || def.cost.loyalty !== undefined || def.sorcerySpeed || def.limit !== undefined) continue;
      const mana = def.cost.mana ?? [];
      if (mana.length === 0 || mana.some((m) => m.kind === 'variable')) continue;
      const power = summarize(def.effect).selfPump?.power ?? 0;
      if (power <= 0) continue;
      let k = 0;
      while (k < 20 && payable(units, Array.from({ length: k + 1 }, () => mana).flat())) k++;
      best = Math.max(best, k * power);
    }
  }
  return best;
}

/**
 * Two players: whether an all-out attack at the opponent is lethal with what the bot's instants in hand add after blocks (`heldReach`): burn at the
 * player, a pump on an attacker the blockers leave unblocked (only when they can't block them all), a team pump on every attacker it boosts. The best
 * blocks are counted with the boosted hits; the cards together must be payable with the mana sources that don't attack (CR 508.1f). Life only: an attack
 * with infect or toxic is left to the plain test.
 */
function lethalWithReach(ctx: Ctx, fs: readonly Fighter[], blockers: readonly ObjectId[]): boolean {
  if (fs.length === 0 || fs.some((f) => toPlayer(f, hits(f)).poison > 0)) return false;
  const attackers = new Set(fs.map((f) => f.id));
  const cards = heldReach(ctx, attackers).slice(0, 6);
  if (cards.length === 0) return false;
  const anyFree = blockMatch(ctx, blockers, fs.filter((f) => hits(f) > 0 && !f.trample), fs.length).some((b) => !b) || fs.some((f) => f.trample && hits(f) > 0);
  let best = false;
  for (let mask = 1; mask < 1 << cards.length && !best; mask++) {
    const pick = cards.filter((_, i) => mask & (1 << i));
    if (!payableTogether(ctx, pick, attackers)) continue;
    const up = fs.map((f) => {
      const team = pick.flatMap((c) => c.team).filter((t) => matchesFor(ctx, f.id, t.filter, ctx.me));
      return { ...f, power: f.power + team.reduce((n, t) => n + t.power, 0), trample: f.trample || team.some((t) => t.trample) };
    });
    const each = up.map((f) => toPlayer(f, hits(f)).life);
    const free = anyFree || up.some((f) => f.trample && hits(f) > 0);
    const through = each.reduce((n, v) => n + v, 0) - stoppedBy(ctx, blockers, up.map((f, i) => ({ f, hit: each[i]! })));
    const extra = pick.reduce((n, c) => n + c.burn + (free ? c.pump : 0), 0);
    best = through + extra >= life(ctx, ctx.opp);
  }
  return best;
}

/**
 * CR 402.3, 701.20: a card the bot has seen in the opponent's hand (a look or a reveal it remembers; its view shows only those) that removes every attacker
 * (Settle the Wreckage), at instant speed (CR 304.1, 702.8a), with no more mana value than the opponent's untapped mana could pay.
 */
function knownAttackerSweep(ctx: Ctx): boolean {
  const open = availableMana(ctx, ctx.opp);
  return hand(ctx, ctx.opp).some((id) => {
    const c = ctx.chars(id);
    if (!c || c.manaValue > open || !(c.types.includes('Instant') || kw(ctx, id, 'flash'))) return false;
    return removesAttackers(programOf(spellAbilityOf(ctx.view.defs[ctx.view.objects[id]?.defId ?? ''], 0)));
  });
}

/** Into a known sweep of attackers: the creatures that must attack (CR 508.1d), else only the least valuable one. */
function oneIntoSweep<T extends { c: { mustAttack?: boolean }; f: Fighter }>(attacking: T[]): T[] {
  const must = attacking.filter((x) => x.c.mustAttack === true);
  return must.length > 0 ? must : [[...attacking].sort((a, b) => a.f.value - b.f.value)[0]!];
}

/**
 * A wide attack: the opponent's untapped creatures that could block any of these attackers are fewer than the attackers, and the life damage that gets past
 * their best blocks (each blocking one attacker, CR 509.1a) is at least half their life and more than gets past them from `base` alone.
 */
function swarmPays(ctx: Ctx, fs: readonly Fighter[], base: readonly Fighter[], blockers: readonly ObjectId[], oppLife: number): boolean {
  const able = blockers.filter((b) => fs.some((f) => couldBlock(ctx, b, f.id)));
  if (fs.length <= able.length) return false;
  const through = (xs: readonly Fighter[]): number => {
    const each = xs.map((f) => toPlayer(f, hits(f)).life);
    return each.reduce((n, v) => n + v, 0) - stoppedBy(ctx, able, xs.map((f, i) => ({ f, hit: each[i]! })));
  };
  const wide = through(fs);
  return wide > through(base) && wide * 2 >= oppLife;
}

/**
 * Dead on board (two players): the opponent's creatures kill the bot on their next attack whatever it keeps home, each of the bot's creatures blocking
 * one attacker it could block (CR 509.1a, 702.9b), the biggest hits first; life to 0 (CR 704.5a) or ten poison counters (CR 704.5c). Not when a trampler
 * attacks (a chump blocker still soaks some of its damage, CR 702.19b), and not while the bot holds an instant or a flash card other than a pump on a
 * creature (a Fog, a removal spell, a lifegain spell or a flash blocker can still save it on the opponent's turn).
 */
function deadOnBoard(ctx: Ctx): boolean {
  const theirs = creatures(ctx, ctx.opp).filter((id) => !kw(ctx, id, 'defender')).map((id) => fighter(ctx, id));
  if (theirs.some((f) => f.trample)) return false;
  for (const id of ctx.view.zones.hand[ctx.me] ?? []) {
    const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
    const face = def?.faces[0];
    if (!face || face.types.includes('Land')) continue;
    if (!face.types.includes('Instant') && !kw(ctx, id, 'flash')) continue;
    const ab = def ? spellAbilityOf(def, 0) : undefined;
    const s = ab && ab.kind !== 'manual' ? summarize(programOf(ab)) : null;
    const pumpOnly = s !== null && s.uses.length > 0 && s.uses.every((u) => u.kind === 'pump' || u.kind === 'grant') && s.lifeGain === 0 && s.sweeps.length === 0 && s.other === 0;
    if (!pumpOnly || face.types.includes('Creature')) return false;
  }
  const mine = [...creatures(ctx, ctx.me), ...castLaterBlockers(ctx, [])];
  const total = (pick: (h: { life: number; poison: number }) => number): number => {
    const each = theirs.map((f) => pick(toPlayer(f, hits(f))));
    return each.reduce((n, v) => n + v, 0) - stoppedBy(ctx, mine, theirs.map((f, i) => ({ f, hit: each[i]! })));
  };
  const through = total((h) => h.life);
  return (through > 0 && through >= life(ctx, ctx.me)) || total((h) => h.poison) >= 10 - poison(ctx, ctx.me);
}

/**
 * CR 506.3, 508.1b, 310.12: an attack the bot does not need at the opponent goes where it finishes something: an opponent's planeswalker whose loyalty
 * its damage removes (CR 306.8, 704.5i), or a battle the bot controls whose defense counters it removes (a Siege it defeats, CR 310.12b, 704.5v). Each
 * one takes the smallest attacker that finishes it, the one with the most counters first. A creature with an attack requirement keeps the defender chosen.
 */
function finishers(ctx: Ctx, d: DeclareAttackersDecision, attacking: { c: DeclareAttackersDecision['candidates'][number]; f: Fighter }[]): Map<ObjectId, ObjectId> {
  const out = new Map<ObjectId, ObjectId>();
  const bound = new Set((d.requirements ?? []).filter((r) => r.kind === 'attack').map((r) => r.creature));
  const free = attacking.filter((x) => !bound.has(x.c.id) && !x.f.infect && hits(x.f) > 0);
  const counter = (id: ObjectId): number => {
    const o = ctx.view.objects[id];
    return isType(ctx, id, 'Battle') ? o?.counters['defense'] ?? 0 : o?.counters['loyalty'] ?? 0;
  };
  const finishable = [...new Set(free.flatMap((x) => x.c.defenders))].filter((id) => {
    if (ctx.view.objects[id] === undefined || counter(id) <= 0) return false;
    if (isType(ctx, id, 'Planeswalker')) return controller(ctx, id) === ctx.opp;
    return isType(ctx, id, 'Battle') && controller(ctx, id) === ctx.me && defeatPays(ctx, id);
  }).sort((a, b) => counter(b) - counter(a));
  const done = new Set<ObjectId>();
  for (const id of finishable) {
    const x = free.filter((y) => !out.has(y.c.id) && y.c.defenders.includes(id) && hits(y.f) >= counter(id)).sort((a, b) => hits(a.f) - hits(b.f))[0];
    if (x) { out.set(x.c.id, id); done.add(id); }
  }
  // No one attacker finishes it: the fewest that do together, counting only the damage that gets past the opponent's untapped creatures blocking the
  // biggest of them (CR 509.1a); the biggest join first, then any the rest still finish it without stay out.
  const blockers = openBlockers(ctx, ctx.opp);
  const through = (xs: typeof free): number => xs.reduce((n, y) => n + hits(y.f), 0) - stoppedBy(ctx, blockers, xs.map((y) => ({ f: y.f, hit: hits(y.f) })));
  for (const id of finishable) {
    if (done.has(id)) continue;
    const pool = free.filter((y) => !out.has(y.c.id) && y.c.defenders.includes(id)).sort((a, b) => hits(b.f) - hits(a.f));
    const take: typeof free = [];
    for (const y of pool) { if (through(take) >= counter(id)) break; take.push(y); }
    if (take.length < 2 || through(take) < counter(id)) continue;
    for (const y of [...take].sort((a, b) => hits(a.f) - hits(b.f))) {
      const without = take.filter((z) => z !== y);
      if (through(without) >= counter(id)) take.splice(take.indexOf(y), 1);
    }
    for (const y of take) out.set(y.c.id, id);
  }
  // An opponent's planeswalker its controller can ultimate next turn or the turn after (CR 606.3, 606.4: one loyalty ability a turn, a minus needs the
  // counters): the smallest attacker left whose damage puts that ultimate at least one turn further off goes at it instead of the player.
  for (const id of [...new Set(free.flatMap((x) => x.c.defenders))]) {
    if (done.has(id) || [...out.values()].includes(id) || !isType(ctx, id, 'Planeswalker') || controller(ctx, id) !== ctx.opp) continue;
    const ult = ultimateOf(ctx, id);
    if (!ult) continue;
    const turns = (l: number): number => (l >= ult.cost ? 0 : ult.plus > 0 ? Math.ceil((ult.cost - l) / ult.plus) : Infinity);
    const now = counter(id);
    if (turns(now) > 1) continue;
    const x = free.filter((y) => !out.has(y.c.id) && y.c.defenders.includes(id) && turns(now - hits(y.f)) > turns(now)).sort((a, b) => hits(a.f) - hits(b.f))[0];
    if (x) out.set(x.c.id, id);
  }
  return out;
}


/**
 * Defeating the bot's own Siege gets it its back face (CR 310.12b: exile it, then cast it transformed). Not for a token copy (a token can't be cast, it
 * just leaves), nor when the back face is a legendary permanent the bot already controls one of by that name (the new one goes to the graveyard at once,
 * CR 704.5j): the attack is better spent at the opponent.
 */
function defeatPays(ctx: Ctx, id: ObjectId): boolean {
  const o = ctx.view.objects[id];
  if (!o || o.kind === 'token') return false;
  const back = ctx.view.defs[o.defId]?.faces[1] as { name?: string; supertypes?: readonly string[] } | undefined;
  if (!back?.name || !(back.supertypes ?? []).includes('Legendary')) return true;
  return !ctx.view.zones.battlefield.some((x) => x !== id && controller(ctx, x) === ctx.me && ctx.chars(x)?.name === back.name);
}

/**
 * An all-out attack that one instant could stop: the opponent has untapped mana and a card in hand (public information only, CR 400.2), the attack is no
 * longer lethal without one of its attackers (a removal spell or a flash blocker takes it out, CR 702.8a), and sending everything leaves the bot dead to
 * the opponent's next attack (`keepDefense` would keep creatures home). Such an attack is planned as an ordinary one instead.
 */
function fragileAlpha(ctx: Ctx, cands: readonly { c: { id: ObjectId; mustAttack?: boolean }; f: Fighter }[]): boolean {
  if (availableMana(ctx, ctx.opp) < 1 || hand(ctx, ctx.opp).length < 1) return false;
  const ids = cands.map((x) => x.c.id);
  if (ids.length > 1 && ids.every((id) => attackIsLethal(ctx, ids.filter((y) => y !== id)))) return false;
  return keepDefense(ctx, [...cands], ids).length < cands.length;
}

/**
 * Two-player: would every candidate attacking the opponent be lethal through their best blocks (the alpha strike test of `chooseAttacks`)? False with
 * several opponents (each attack is planned per opponent there).
 */
export function allOutIsLethal(ctx: Ctx, d: DeclareAttackersDecision): boolean {
  return attackIsLethal(ctx, d.candidates.filter((c) => c.defenders.includes(ctx.opp)).map((c) => c.id));
}

/**
 * The same judgement for these attackers at the opponent (two players only): what gets past the opponent's untapped creatures, each blocking one attacker or
 * as many as it can block (CR 509.1a), is lethal; `extraLife` is life the opponent gains before combat damage (an attack trigger's gain); `grant`: a
 * protection some attackers would have by then.
 */
export function attackIsLethal(ctx: Ctx, attackers: readonly ObjectId[], extraLife = 0, grant?: Grant): boolean {
  if (multi(ctx)) return false;
  return lethalThrough(ctx, attackers.map((id) => fighter(ctx, id)), extraLife, grant);
}

function lethalThrough(ctx: Ctx, fs: readonly Fighter[], extraLife: number, grant?: Grant): boolean {
  const t = throughOf(ctx, fs, grant);
  return fs.length > 0 && (t.life >= life(ctx, ctx.opp) + extraLife || t.poison >= 10 - poison(ctx, ctx.opp));
}

/** What these attackers at the opponent get past the opponent's untapped creatures, each blocking one or as many as it can block (CR 509.1a). */
export function attackThrough(ctx: Ctx, attackers: readonly ObjectId[], boost: (id: ObjectId) => { power: number; toughness: number; double?: boolean } = () => ({ power: 0, toughness: 0 })): { life: number; poison: number } {
  return throughOf(ctx, attackers.map((id) => { const b = boost(id); const f = fighter(ctx, id, b); return b.double ? { ...f, double: true } : f; }));
}

function throughOf(ctx: Ctx, fs: readonly Fighter[], grant?: Grant): { life: number; poison: number } {
  const blockers = openBlockers(ctx, ctx.opp);
  const through = (pick: (h: { life: number; poison: number }) => number): number => {
    const each = fs.map((f) => pick(toPlayer(f, hits(f))));
    return each.reduce((n, v) => n + v, 0) - stoppedBy(ctx, blockers, fs.map((f, i) => ({ f, hit: each[i]! })), grant);
  };
  return { life: through((h) => h.life), poison: through((h) => h.poison) };
}

/**
 * "Whenever a creature attacks you, its controller loses N life" (CR 508.1, 603.2): the triggers resolve before any combat damage, so the bot sends no
 * more attackers than its life can pay for, the weakest ones staying home first.
 */
function survivesAttackTriggers<T extends { c: { id: ObjectId; mustAttack?: boolean }; f: Fighter }>(ctx: Ctx, attacking: T[], defender: (x: T) => PlayerId | ObjectId): T[] {
  const out = [...attacking];
  const each = (x: T): number => attackLifeCost(ctx, defender(x)) + selfAttackLifeCost(ctx, x.c.id);
  const cost = (): number => out.reduce((n, x) => n + each(x), 0);
  while (out.length > 0 && cost() >= life(ctx, ctx.me)) {
    const i = out.reduce((best, x, j) => (!x.c.mustAttack && each(x) > 0 && (best < 0 || hits(x.f) < hits(out[best]!.f)) ? j : best), -1);
    if (i < 0) break;
    out.splice(i, 1);
  }
  // an attacker whose own trigger may cost the bot life (Caustic Bronco unsaddled) stays home when that loss would bring the bot within reach of one
  // opponent's next attack: their creatures without defender, less one for each of the bot's creatures left home to block; never in a lethal attack
  if (attackIsLethal(ctx, out.map((x) => x.c.id))) return out;
  const reach = (): number => {
    const home = creatures(ctx, ctx.me).filter((id) => !out.some((x) => x.c.id === id) || kw(ctx, id, 'vigilance')).length;
    return Math.max(0, ...ctx.opps.map((p) => creatures(ctx, p).filter((id) => !kw(ctx, id, 'defender')).map((id) => combatPower(ctx, id)).sort((a, b) => b - a).slice(home).reduce((n, v) => n + Math.max(0, v), 0)));
  };
  for (let i = out.length - 1; i >= 0; i--) {
    const x = out[i]!;
    if (x.c.mustAttack || selfAttackLifeCost(ctx, x.c.id) <= 0) continue;
    const r = reach();
    if (life(ctx, ctx.me) > r && life(ctx, ctx.me) - cost() <= r) out.splice(i, 1);
  }
  return out;
}

/**
 * Whether this creature can block on the opponent's next turn: a Vehicle is a creature only until end of turn once crewed (CR 702.122a), so on their turn
 * it needs crewing again, by a creature that could block itself.
 */
// a creature borrowed until end of turn is back with its owner by then (CR 514.2): keeping it home blocks nothing
export const blocksNextTurn = (ctx: Ctx, id: ObjectId): boolean => !(ctx.chars(id)?.subtypes ?? []).includes('Vehicle') && !wokenLand(ctx, id) && !borrowedThisTurn(ctx, id);

/**
 * A land that is a creature now though its card is not one (Restless Anchorage, Mutavault after "until end of turn, it becomes a creature", CR 611.2a,
 * 514.2): on the opponent's turn it is a land again unless woken once more, so keeping it home adds no blocker.
 */
function wokenLand(ctx: Ctx, id: ObjectId): boolean {
  const c = ctx.chars(id);
  if (!c?.types.includes('Land') || !c.types.includes('Creature')) return false;
  const o = ctx.view.objects[id] as { defId?: string; face?: number } | undefined;
  const face = ctx.view.defs[o?.defId ?? '']?.faces[o?.face ?? 0];
  return face !== undefined && !face.types.includes('Creature');
}

/** One opposing creature's hit on the bot next turn: life and poison (CR 120.3a-b), and whether it reaches its commander-damage limit (CR 903.10a, 704.6c). */
function crackBack(ctx: Ctx, id: ObjectId): { life: number; poison: number; cmd: boolean } {
  const f = fighter(ctx, id);
  const left = commanderDamageLeft(ctx, id, ctx.me);
  return { ...toPlayer(f, hits(f)), cmd: left !== null && hits(f) > 0 && hits(f) >= left };
}

/**
 * Would the opponent's creatures kill the bot on the crack-back (CR 506-510 next turn) with these of its creatures home to block? A creature with defender
 * does not attack (CR 702.3b); each blocker home stops one of their hits (life and poison, CR 120.3a-b) it could block (a ground creature does not stop a
 * flier, CR 702.9b), the most dangerous first (a commander whose hit brings its commander damage to the limit, CR 903.10a, 704.6c, is lethal alone, so it
 * comes first); a Vehicle home blocks nothing (`blocksNextTurn`); their attack triggers' damage counts whatever is blocked (`attackPings`). `gained` is life the bot
 * gains first (lifelink).
 */
export function crackBackLethal(ctx: Ctx, home: readonly ObjectId[], gained = 0): boolean {
  const myLife = life(ctx, ctx.me);
  const poisonLeft = 10 - poison(ctx, ctx.me);
  const theirs = creatures(ctx, ctx.opp).filter((id) => !kw(ctx, id, 'defender')).map((id) => ({ id, ...crackBack(ctx, id) }))
    .sort((a, b) => Number(b.cmd) - Number(a.cmd) || b.life / Math.max(1, myLife) + b.poison / Math.max(1, poisonLeft) - a.life / Math.max(1, myLife) - a.poison / Math.max(1, poisonLeft));
  const blockers = home.filter((id) => blocksNextTurn(ctx, id));
  // each threat, the most dangerous first, is matched to a home blocker that could block it (a menace threat to two, CR 702.111b)
  const placed = matchBlocks(ctx, blockers, theirs.map((h) => h.id));
  const rest = theirs.filter((_, i) => !placed[i]);
  // "Whenever a creature you control attacks, ~ deals 1 damage to the player it's attacking" (Hellrider): each attacker deals it, blocked or not
  const pings = attackPings(ctx, ctx.opp, theirs.map((h) => h.id));
  return rest.some((h) => h.cmd) || ((pings > 0 || rest.some((h) => h.life > 0)) && rest.reduce((n, h) => n + h.life, pings) >= myLife + gained) || rest.reduce((n, h) => n + h.poison, 0) >= poisonLeft; // no hit at all is not lethal at 0 or less life (Phyrexian Unlife, CR 104.3b)
}

/**
 * The damage the player's attack triggers deal to the defending player when these creatures of theirs attack: "Whenever a creature you control attacks,
 * ~ deals 1 damage to the player or planeswalker it's attacking" (Hellrider; CR 508.1m, 603.2), a fixed amount per matching attacker.
 */
function attackPings(ctx: Ctx, who: PlayerId, attackers: readonly ObjectId[]): number {
  let n = 0;
  for (const p of ctx.view.zones.battlefield) {
    if (controller(ctx, p) !== who) continue;
    for (const { def: a } of ctx.chars(p)?.abilities ?? []) {
      if (a.kind !== 'triggered' || a.trigger.on.length !== 1) continue;
      const on = a.trigger.on[0] as { ev?: string; attacker?: ObjectFilter };
      const steps = a.effect?.steps ?? [];
      if (on.ev !== 'attacks' || !on.attacker || on.attacker.controller !== 'you' || steps.length !== 1) continue;
      const st = steps[0] as { op?: string; to?: { ref?: string; role?: string }; amount?: unknown };
      if (st.op !== 'damage' || st.to?.ref !== 'event' || st.to.role !== 'defender' || typeof st.amount !== 'number') continue;
      n += st.amount * attackers.filter((id) => matchesFor(ctx, id, on.attacker, who)).length;
    }
  }
  return n;
}

/**
 * The creature cards in the bot's hand it can still cast after combat this turn (its second main phase, CR 505.1, 307.1), the cheapest first while the
 * mana it can make without its attackers pays for them together: each one is a blocker on the opponent's next turn (CR 509.1a). A card with {X} in its
 * cost is left out.
 */
function castLaterBlockers(ctx: Ctx, attackers: readonly ObjectId[]): ObjectId[] {
  const units = manaUnits(ctx, new Set(attackers));
  const cards = hand(ctx, ctx.me).flatMap((id) => {
    const c = ctx.chars(id);
    if (!c || !c.types.includes('Creature') || c.types.includes('Land') || !c.manaCost || c.manaCost.some((m) => m.kind === 'variable')) return [];
    return [{ id, cost: c.manaCost, mv: c.manaValue }];
  }).sort((a, b) => a.mv - b.mv);
  const out: ObjectId[] = [];
  const paid: (typeof cards)[number]['cost'][number][] = [];
  for (const x of cards) {
    if (!payable(units, [...paid, ...x.cost])) continue;
    paid.push(...x.cost);
    out.push(x.id);
  }
  return out;
}

/**
 * Keep blockers home while the opponent's creatures could kill the bot on the crack-back (`crackBackLethal`); the life an attacker with lifelink gains when
 * nothing the opponent has could block it counts (CR 702.15b), unless the bot gains no life now (Sulfuric Vortex, Erebos; CR 119.7, 614.1a).
 */
function keepDefense<T extends { c: { id: ObjectId; mustAttack?: boolean }; f: Fighter }>(ctx: Ctx, attacking: T[], candidates: ObjectId[]): T[] {
  const blockers = openBlockers(ctx, ctx.opp);
  const unblockable = (id: ObjectId): boolean => {
    const possible = blockers.filter((b) => couldBlock(ctx, b, id));
    return possible.length === 0 || (kw(ctx, id, 'menace') && possible.length < 2); // CR 702.111b
  };
  const lethal = (out: readonly T[]): boolean => {
    const home = creatures(ctx, ctx.me).filter((id) => !ctx.view.objects[id]?.tapped || candidates.includes(id))
      .filter((id) => !out.some((x) => x.c.id === id) || kw(ctx, id, 'vigilance'));
    const gained = gainsNoLife(ctx) ? 0 : out.filter((x) => x.f.lifelink && unblockable(x.c.id)).reduce((n, x) => n + hits(x.f), 0);
    return crackBackLethal(ctx, [...home, ...castLaterBlockers(ctx, out.map((x) => x.c.id))], gained);
  };
  // An attacker with vigilance stays untapped (CR 702.20b), and a crewed Vehicle blocks nothing next turn: keeping either home adds no blocker, so it is
  // never the one kept home.
  // A creature that could block none of the opponent's creatures ("can't block", Bloodbraid Marauder, CR 509.1b) adds no blocker either.
  const theirs = creatures(ctx, ctx.opp).filter((id) => !kw(ctx, id, 'defender'));
  const movable = (x: T): boolean => !x.c.mustAttack && !kw(ctx, x.c.id, 'vigilance') && blocksNextTurn(ctx, x.c.id) && theirs.some((t) => couldBlock(ctx, x.c.id, t));
  // A crack-back still lethal with every such attacker home is not stopped by keeping any of them home: the attack goes ahead.
  if (lethal(attacking.filter((x) => !movable(x)))) return attacking;
  const out = [...attacking];
  while (lethal(out)) {
    // Keep home the attacker that blocks best (the toughest one).
    const i = out.reduce((best, x, j) => (movable(x) && (best < 0 || x.f.toughness > out[best]!.f.toughness) ? j : best), -1);
    if (i < 0) break;
    out.splice(i, 1);
  }
  return out;
}

// ---- M12-6: several opponents (m12 design 7, A2-A5) ---------------------------------------------------------------------------------------------------

interface MultiCand {
  c: DeclareAttackersDecision['candidates'][number];
  f: Fighter;
  /** The opponents (players) it can attack, the ones a requirement names first (goad, CR 701.15b; `among`, CR 508.1d). */
  players: PlayerId[];
  /** The planeswalkers of opponents it can attack (CR 508.1b, 802.3). */
  walkers: ObjectId[];
}

/**
 * Attacks with two or more opponents still in the game (CR 802: attack multiple players; 506.2, 508.1b: each attacker chooses its own defender):
 *  1. a lethal split: for each opponent, lowest life first, the fewest attackers that finish them through their best blocks (life, CR 704.5a; ten poison,
 *     704.5c), then a commander whose hit brings an opponent's commander damage to the variant's limit (CR 903.10a, 704.6c);
 *  2. the rest group on one opponent: the one most of them can attack without being blocked badly (then the lowest life, then turn order); an attacker
 *     that would be blocked badly there picks its own opponent (the fewest blockers that kill it, then the lowest life);
 *  3. a planeswalker whose loyalty the attacker's damage removes, when its controller has nothing that could block it;
 *     or, when no one attacker does, the fewest that do together past its controller's untapped creatures;
 *  4. enough creatures stay home that the strongest single opponent's attack is not lethal, or, while the bot is the lowest player at the table, all
 *     their attacks together (each opponent attacks on their own turn; the bot's attackers stay tapped until its next untap step, CR 502.3).
 * A creature with a requirement (goad's "attacks a player other than the goader", CR 701.15b) picks a defender that obeys it; `obeyRequirements` checks
 * the rest. A player who left is never attacked (CR 800.4a; the decision does not offer them, and `opps` skips them).
 */
function chooseAttacksMulti(ctx: Ctx, d: DeclareAttackersDecision, taxed?: TaxedFinish): { attacker: ObjectId; defender: PlayerId | ObjectId }[] {
  const reqs = (d.requirements ?? []).filter((r) => r.kind === 'attack' && r.among !== undefined && r.group === undefined); // edh-d-75: a group requirement binds no one creature (obeyRequirements adds the attackers it needs)
  const order = (p: PlayerId): number => ctx.opps.indexOf(p);
  const blockersOf = new Map(ctx.opps.map((p) => [p, openBlockers(ctx, p)]));
  const cands: MultiCand[] = d.candidates.map((c) => {
    let players = ctx.opps.filter((p) => c.defenders.includes(p));
    const amongs = reqs.filter((r) => r.creature === c.id).map((r) => r.among!);
    if (amongs.length > 0) {
      const all = players.filter((p) => amongs.every((a) => a.includes(p)));
      const some = players.filter((p) => amongs.some((a) => a.includes(p)));
      players = all.length > 0 ? all : some.length > 0 ? some : players;
    }
    const walkers = c.defenders.filter((id) => ctx.view.objects[id] !== undefined && isType(ctx, id, 'Planeswalker') && ctx.opps.includes(controller(ctx, id) ?? ''));
    return { c, f: fighter(ctx, c.id), players, walkers };
  });

  /** Blockers of `p` that could block the attacker (as far as the bot can tell). */
  const possibleBlockers = (f: Fighter, p: PlayerId): ObjectId[] => {
    const possible = (blockersOf.get(p) ?? []).filter((b) => couldBlock(ctx, b, f.id));
    return kw(ctx, f.id, 'menace') && possible.length < 2 ? [] : possible; // CR 702.111b
  };
  /** Blockers of `p` that kill the attacker for free or in a bad trade (the two-player `wants` test, per opponent). */
  const badBlocks = (f: Fighter, p: PlayerId): number => {
    const slack = life(ctx, p) <= 6 ? 1.5 : 0;
    let n = 0;
    for (const b of possibleBlockers(f, p)) {
      const bf = fighter(ctx, b);
      const o = fight(f, [bf]);
      if (o.attackerDies && (!o.killed.includes(b) || bf.value < f.value - slack)) n++;
    }
    return n;
  };
  const wantsVs = (f: Fighter, p: PlayerId): boolean => (f.power > 0 || paysUnblocked(ctx, f.id)) && badBlocks(f, p) === 0;
  /** A blocker of `p` that kills the attacker without dying. */
  const blockedForFreeBy = (f: Fighter, p: PlayerId): boolean =>
    possibleBlockers(f, p).some((b) => { const o = fight(f, [fighter(ctx, b)]); return o.attackerDies && !o.killed.includes(b); });

  const assigned = new Map<ObjectId, PlayerId | ObjectId>();
  const lethalSplit = new Set<ObjectId>();
  /** Opponents a lethal split finishes this combat. */
  const doomed = new Set<PlayerId>();
  const open = (): MultiCand[] => cands.filter((x) => !assigned.has(x.c.id));

  // 1. Lethal splits (as the two-player alpha strike, per opponent: each potential blocker stops one attacker, the biggest ones, CR 509.1a).
  const lethalOn = (p: PlayerId, xs: MultiCand[]): boolean => {
    const sum = (pick: (h: { life: number; poison: number }) => number): number => {
      const each = xs.map((x) => pick(toPlayer(x.f, hits(x.f))));
      return each.reduce((n, v) => n + v, 0) - stoppedBy(ctx, blockersOf.get(p) ?? [], xs.map((x, i) => ({ f: x.f, hit: each[i]! })));
    };
    return xs.length > 0 && (sum((h) => h.life) + attackDrain(ctx, xs.map((x) => x.c.id)) >= life(ctx, p) || sum((h) => h.poison) >= 10 - poison(ctx, p));
  };
  // a player with an attack cost (CR 508.1h) is finished too when the bot can pay it: those attacks are kept only if all of them so far fit its mana
  const paidAt: { attacker: ObjectId; defender: PlayerId }[] = [];
  const canTax = (x: MultiCand, p: PlayerId): boolean => !x.players.includes(p) && (taxed?.players.get(x.c.id) ?? []).includes(p);
  for (const p of [...ctx.opps].sort((a, b) => life(ctx, a) - life(ctx, b) || order(a) - order(b))) {
    const free = open().filter((x) => x.players.includes(p) && hits(x.f) > 0).sort((a, b) => hits(b.f) - hits(a.f));
    const withTax = open().filter((x) => (x.players.includes(p) || canTax(x, p)) && hits(x.f) > 0).sort((a, b) => hits(b.f) - hits(a.f));
    const pool = lethalOn(p, free) || withTax.length === free.length ? free : withTax;
    if (!lethalOn(p, pool)) continue;
    const take: MultiCand[] = [];
    for (const x of pool) {
      take.push(x);
      if (lethalOn(p, take)) break;
    }
    // the biggest first may spend more than needed: each attacker taken is dropped, or swapped for the smallest one left that still finishes the
    // opponent, so the bigger ones stay free for another opponent (a 3/3 for the player at 3 life, the 6/4 for the one at 6)
    for (let i = 0; i < take.length; i++) {
      const others = take.filter((_, j) => j !== i);
      if (lethalOn(p, others)) { take.splice(i--, 1); continue; }
      const swap = pool.filter((y) => !take.includes(y) && hits(y.f) < hits(take[i]!.f)).sort((a, b) => hits(a.f) - hits(b.f)).find((y) => lethalOn(p, [...others, y]));
      if (swap) take[i] = swap;
    }
    const tax = take.filter((x) => canTax(x, p)).map((x) => ({ attacker: x.c.id, defender: p }));
    if (tax.length > 0 && !(taxed?.fits([...paidAt, ...tax]) ?? false)) continue;
    paidAt.push(...tax);
    for (const x of take) { assigned.set(x.c.id, p); lethalSplit.add(x.c.id); }
    doomed.add(p);
  }
  for (const x of open()) {
    // not into a blocker that kills it for free (as with two players)
    const kills = x.players.filter((p) => { const left = commanderDamageLeft(ctx, x.c.id, p); return left !== null && hits(x.f) > 0 && hits(x.f) >= left && !blockedForFreeBy(x.f, p); });
    if (kills.length > 0) { assigned.set(x.c.id, kills[0]!); lethalSplit.add(x.c.id); doomed.add(kills[0]!); }
  }
  // The others attack the opponents a lethal split does not already finish (an attacker that can attack only those still goes there).
  const alive = (ps: PlayerId[]): PlayerId[] => { const a = ps.filter((p) => !doomed.has(p)); return a.length > 0 ? a : ps; };

  // 3 (before 2, so a walker it can finish takes the attacker first). Loyalty left after the attackers already sent at each walker.
  const loyalty = new Map<ObjectId, number>();
  for (const x of open()) {
    if (hits(x.f) <= 0 || x.f.infect) continue;
    const w = x.walkers.find((id) => {
      const left = loyalty.get(id) ?? ctx.view.objects[id]?.counters['loyalty'] ?? 0;
      const ctl = controller(ctx, id);
      return left > 0 && hits(x.f) >= left && ctl !== null && possibleBlockers(x.f, ctl).length === 0;
    });
    if (w === undefined) continue;
    assigned.set(x.c.id, w);
    loyalty.set(w, (loyalty.get(w) ?? ctx.view.objects[w]?.counters['loyalty'] ?? 0) - hits(x.f));
  }
  // No one attacker finishes it: the fewest that do together, counting only the damage that gets past its controller's untapped creatures blocking the
  // biggest of them (CR 509.1a, 306.8, 704.5i); the biggest join first, then any the rest still finish it without stay out. Not a walker of an opponent a
  // lethal split already finishes (it leaves the game with them, CR 800.4a), not an attacker a requirement binds to a player (goad, CR 701.15b).
  const bound = new Set(reqs.map((r) => r.creature));
  const jointPool = (): MultiCand[] => open().filter((x) => !bound.has(x.c.id) && !x.f.infect && hits(x.f) > 0);
  const walkerIds = [...new Set(jointPool().flatMap((x) => x.walkers))].filter((w) => { const ctl = controller(ctx, w); return ctl !== null && !doomed.has(ctl); })
    .sort((a, b) => (ctx.view.objects[b]?.counters['loyalty'] ?? 0) - (ctx.view.objects[a]?.counters['loyalty'] ?? 0));
  for (const w of walkerIds) {
    const left = loyalty.get(w) ?? ctx.view.objects[w]?.counters['loyalty'] ?? 0;
    if (left <= 0) continue;
    const guards = blockersOf.get(controller(ctx, w)!) ?? [];
    const through = (xs: MultiCand[]): number => xs.reduce((n, y) => n + hits(y.f), 0) - stoppedBy(ctx, guards, xs.map((y) => ({ f: y.f, hit: hits(y.f) })));
    const pool = jointPool().filter((x) => x.walkers.includes(w)).sort((a, b) => hits(b.f) - hits(a.f));
    const take: MultiCand[] = [];
    for (const y of pool) { if (through(take) >= left) break; take.push(y); }
    if (take.length < 2 || through(take) < left) continue;
    for (const y of [...take].sort((a, b) => hits(a.f) - hits(b.f))) {
      const without = take.filter((z) => z !== y);
      if (through(without) >= left) take.splice(take.indexOf(y), 1);
    }
    for (const y of take) { assigned.set(y.c.id, w); lethalSplit.add(y.c.id); } // kept in the attack as long as a lethal split (the kill needs all of them)
    loyalty.set(w, 0);
  }

  // 2. Group on one opponent: first the monarch or the player with the initiative when an attacker would get through to them (combat damage to that player
  // takes the designation, CR 726.2, 727.2), then the one most of them can attack without being blocked badly.
  // Among those equal, the one under a Curse that pays its attackers (attackedPays).
  const rest = open();
  const prize = (p: PlayerId): number => {
    if (ctx.state.designations?.monarch !== p && ctx.state.designations?.initiative !== p) return 0;
    const want = rest.filter((x) => x.players.includes(p) && wantsVs(x.f, p) && hits(x.f) > 0);
    return want.some((x) => possibleBlockers(x.f, p).length === 0) || want.length > (blockersOf.get(p) ?? []).length ? 1 : 0;
  };
  // Then an opponent these attackers could finish within two such attacks (the lowest first), else the biggest board (the threat, as the spell focus),
  // so an empty board at a little less life does not draw every attack away from the player whose creatures are winning the game.
  const willing = (p: PlayerId): MultiCand[] => rest.filter((x) => x.players.includes(p) && wantsVs(x.f, p));
  const close = (p: PlayerId): number => {
    const h = willing(p).map((x) => toPlayer(x.f, hits(x.f)));
    return 2 * h.reduce((t, v) => t + v.life, 0) >= life(ctx, p) || 2 * h.reduce((t, v) => t + v.poison, 0) >= 10 - poison(ctx, p) ? 1 : 0;
  };
  const primary = [...alive(ctx.opps)].sort((a, b) => {
    const n = (p: PlayerId): number => willing(p).length;
    return prize(b) - prize(a) || n(b) - n(a) || close(b) - close(a) || attackedPays(ctx, b) - attackedPays(ctx, a) || (close(a) === 1 ? life(ctx, a) - life(ctx, b) : 0)
      || boardPower(ctx, b) - boardPower(ctx, a) || life(ctx, a) - life(ctx, b) || order(a) - order(b);
  })[0]!;
  for (const x of rest) {
    if (x.players.includes(primary) && wantsVs(x.f, primary)) { assigned.set(x.c.id, primary); continue; }
    const ranked = [...alive(x.players)].sort((a, b) => badBlocks(x.f, a) - badBlocks(x.f, b) || life(ctx, a) - life(ctx, b) || order(a) - order(b));
    const own = ranked.find((p) => wantsVs(x.f, p));
    if (own !== undefined) assigned.set(x.c.id, own);
    else if (x.c.mustAttack) assigned.set(x.c.id, ranked[0] ?? x.c.defenders[0]!); // an attack requirement (CR 508.1d): the least bad defender
  }

  let attacking = cands.filter((x) => assigned.has(x.c.id));
  // an opponent the attackers still sent at them finish leaves the game with their creatures (CR 800.4a): no crack-back from them
  const finished = (p: PlayerId, out: readonly MultiCand[]): boolean => doomed.has(p) && lethalOn(p, out.filter((x) => assigned.get(x.c.id) === p));
  attacking = keepDefenseMulti(ctx, attacking, cands.map((x) => x.c.id), lethalSplit, finished);
  attacking = survivesAttackTriggers(ctx, attacking, (x) => assigned.get(x.c.id)!);
  // "Can't attack alone" (CR 506.5, 508.1c): the only attacker would be refused, so no attack at all
  if (attacking.length === 1 && attacking[0]!.c.onlyWithOthers === true) return [];
  // "Can only attack alone" (CR 506.5, 508.1c): with other attackers it stays home
  if (attacking.length > 1) attacking = attacking.filter((x) => x.c.onlyAlone !== true);
  // "Can't attack unless a creature with greater power also attacks" (CR 508.1c; Okk): without one of its partners in the attack it stays home
  for (let again = true; again;) {
    const ids = new Set(attacking.map((x) => x.c.id));
    const keep = attacking.filter((x) => x.c.onlyWith === undefined || x.c.onlyWith.filter((id) => ids.has(id)).length >= (x.c.onlyWithCount ?? 1)); // onlyWithCount: "unless at least two other creatures attack" (Orcish Conscripts)
    again = keep.length !== attacking.length;
    attacking = keep;
  }
  // (dropping it may leave a lone creature that can't attack alone: no attack at all then)
  if (attacking.length === 1 && attacking[0]!.c.onlyWithOthers === true) return [];
  return attacking.map((x) => ({ attacker: x.c.id, defender: assigned.get(x.c.id)! }));
}

/**
 * M12-6 (A5): the crack-back reserve against the strongest single opponent: keep blockers home while any one opponent's creatures could kill the bot on
 * their turn (CR 506-510). The attackers of a lethal split stay in the attack longest. An opponent the attack finishes (`finished`) has no turn to attack
 * in (CR 800.4a); a creature with defender does not attack (CR 702.3b); a creature kept home stops one attacker it could block (not a flier from the
 * ground, CR 702.9b).
 */
function keepDefenseMulti(ctx: Ctx, attacking: MultiCand[], candidates: ObjectId[], lethalSplit: ReadonlySet<ObjectId>, finished: (p: PlayerId, out: readonly MultiCand[]) => boolean): MultiCand[] {
  const myLife = life(ctx, ctx.me);
  const poisonLeft = 10 - poison(ctx, ctx.me);
  const danger = (h: { life: number; poison: number; cmd: boolean }): number => (h.cmd ? Infinity : h.life / Math.max(1, myLife) + h.poison / Math.max(1, poisonLeft));
  const each = ctx.opps.map((p) => ({ p, theirs: creatures(ctx, p).filter((id) => !kw(ctx, id, 'defender')).map((id) => ({ id, ...crackBack(ctx, id) })).sort((a, b) => (danger(b) === danger(a) ? 0 : danger(b) - danger(a))) }));
  let out = [...attacking];
  /** The hits of `p`'s creatures the creatures kept home can't block, or null when `p` leaves the game this combat. */
  type Hit = (typeof each)[number]['theirs'][number];
  const unblocked = (p: PlayerId, theirs: readonly Hit[], home: ObjectId[]): Hit[] | null => {
    if (finished(p, out)) return null;
    // each threat, the most dangerous first, is matched to a home blocker that could block it (a menace threat to two, CR 702.111b)
    const placed = matchBlocks(ctx, home, theirs.map((h) => h.id));
    return theirs.filter((_, i) => !placed[i]);
  };
  const kills = (rest: readonly Hit[]): boolean =>
    rest.some((h) => h.cmd) || (rest.some((h) => h.life > 0) && rest.reduce((n, h) => n + h.life, 0) >= myLife) || rest.reduce((n, h) => n + h.poison, 0) >= poisonLeft; // no hit at all is not lethal at 0 or less life (Phyrexian Unlife, CR 104.3b)
  // together: every opponent left attacks once before the bot's next turn, and a creature kept home can block on each of those turns
  const lethal = (together: boolean): boolean => {
    const home = creatures(ctx, ctx.me).filter((id) => !ctx.view.objects[id]?.tapped || candidates.includes(id))
      .filter((id) => !out.some((x) => x.c.id === id) || kw(ctx, id, 'vigilance')).concat(castLaterBlockers(ctx, out.map((x) => x.c.id)));
    const rests = each.map(({ p, theirs }) => unblocked(p, theirs, home)).filter((r): r is Hit[] => r !== null);
    return together ? kills(rests.flat()) : rests.some(kills);
  };
  // The opponents' attacks together count only while the bot is the lowest player at the table (the natural target); otherwise each may well attack
  // someone else, and counting them all would keep the bot home at 20 life in a full game.
  const lowest = ctx.opps.every((p) => finished(p, attacking) || life(ctx, p) > myLife);
  // A crack-back still lethal with every attacker that could stay home kept home is not stopped by keeping any of them home: the attack goes ahead.
  out = attacking.filter((x) => x.c.mustAttack);
  const together = lowest && !lethal(true);
  const hopeless = lethal(false);
  out = [...attacking];
  if (hopeless && !together) return out;
  while (out.length > 0 && lethal(together)) {
    // Keep home the attacker that blocks best (the toughest one), outside a lethal split first.
    let i = -1;
    out.forEach((x, j) => {
      if (x.c.mustAttack) return;
      if (i < 0) { i = j; return; }
      const best = out[i]!;
      const split = (y: MultiCand): number => (lethalSplit.has(y.c.id) ? 1 : 0);
      if (split(x) < split(best) || (split(x) === split(best) && x.f.toughness > best.f.toughness)) i = j;
    });
    if (i < 0) break;
    out.splice(i, 1);
  }
  return out;
}

/**
 * Attacking taps a creature without vigilance (CR 508.1f, 702.20b), so its mana ability can't pay for a spell after combat: when the attack would leave the
 * bot able to cast less of its hand than it could now (the most mana value of the cards in hand its mana pays for together, colors included), the mana
 * creatures stay home, the weakest first, until that much is payable again.
 */
/**
 * Keep home a creature that guards one of the bot's planeswalkers (CR 306.8, 506.3, 704.5i): an opponent's creature that could take it to 0 loyalty on
 * their next turn is covered by a creature left home that could block it, or else by an attacker that could block it, survive the block and keep the
 * damage that gets through below the loyalty. Only when every such threat to that planeswalker is covered: one it dies to anyway keeps nobody home.
 */
function guardWalkers<T extends { c: { id: ObjectId; mustAttack?: boolean }; f: Fighter }>(ctx: Ctx, attacking: T[]): T[] {
  const walkers = ctx.view.zones.battlefield.filter((id) => controller(ctx, id) === ctx.me && isType(ctx, id, 'Planeswalker')).sort((a, b) => value(ctx, b) - value(ctx, a));
  if (walkers.length === 0) return attacking;
  const fresh = (id: ObjectId): Fighter => ({ ...fighter(ctx, id), damage: 0 }); // damage wears off before their turn (CR 514.2)
  const threats = creatures(ctx, ctx.opp).filter((id) => !neverAttacks(ctx, id)).map(fresh);
  let out = [...attacking];
  let used = new Set<ObjectId>();
  for (const w of walkers) {
    const loyalty = ctx.view.objects[w]?.counters['loyalty'] ?? 0;
    const kills = threats.filter((t) => t.power * (t.double ? 2 : 1) >= loyalty).sort((a, b) => b.power - a.power);
    if (kills.length === 0) continue;
    let trial = [...out];
    const taken = new Set(used);
    let ok = true;
    for (const t of kills) {
      const home = creatures(ctx, ctx.me).find((id) => !taken.has(id) && (!trial.some((x) => x.c.id === id) || kw(ctx, id, 'vigilance')) && couldBlock(ctx, id, t.id));
      if (home !== undefined) { taken.add(home); continue; }
      const guard = trial.find((x) => !x.c.mustAttack && !taken.has(x.c.id) && couldBlock(ctx, x.c.id, t.id) && (() => {
        const o = fight(t, [fresh(x.c.id)]);
        return !o.killed.includes(x.c.id) && o.through < loyalty;
      })());
      if (guard === undefined) { ok = false; break; }
      taken.add(guard.c.id);
      trial = trial.filter((x) => x !== guard);
    }
    if (ok) { out = trial; used = taken; }
  }
  return out;
}

function keepManaHome<T extends { c: { id: ObjectId }; f: Fighter }>(ctx: Ctx, attacking: T[], must: (x: T) => boolean): T[] {
  const sources = new Map(manaUnitsBy(ctx).map((x) => [x.id, x]));
  const tappers = attacking.filter((x) => sources.has(x.c.id) && !kw(ctx, x.c.id, 'vigilance') && !must(x));
  if (tappers.length === 0) return attacking;
  const now = manaUnits(ctx);
  const castable = handCosts(ctx).filter((cost) => payable(now, cost));
  if (castable.length === 0) return attacking;
  const out = new Set(tappers.map((x) => x.c.id));
  const want = spendable(now, castable);
  if (spendable(manaUnits(ctx, out), castable) >= want) return attacking;
  const home = new Set<ObjectId>();
  for (const x of [...tappers].sort((a, b) => hits(a.f) - hits(b.f))) {
    out.delete(x.c.id);
    home.add(x.c.id);
    if (spendable(manaUnits(ctx, out), castable) >= want) break;
  }
  return attacking.filter((x) => !home.has(x.c.id));
}

/**
 * A creature with "{T}: tap target creature" (Gideon's Lawkeeper, Blinding Mage) that attacks stays tapped through the opponent's next turn (CR 508.1f,
 * 502.3), so it can't tap their attacker in their upkeep (score.ts#upkeepTapScore). It stays home when its own hit is smaller than the power of the
 * opponent's biggest creature that could attack and that the bot's untapped creatures don't block, kill and survive (`blockedForFree`), and the
 * bot's mana pays the ability now.
 */
function keepTapperHome<T extends { c: { id: ObjectId }; f: Fighter }>(ctx: Ctx, attacking: T[], must: (x: T) => boolean): T[] {
  const theirs = creatures(ctx, ctx.opp).filter((id) => !kw(ctx, id, 'defender') && pt(ctx, id).power > 0);
  if (theirs.length === 0) return attacking;
  const free = blockedForFree(ctx, theirs);
  const threat = Math.max(0, ...theirs.filter((id) => !free.has(id)).map((id) => pt(ctx, id).power));
  if (threat === 0) return attacking;
  const units = manaUnits(ctx);
  const tapper = (id: ObjectId): boolean => (ctx.chars(id)?.abilities ?? []).some(({ def }) => def.kind === 'activated' && !def.isMana && def.cost.tap === true
    && !def.cost.untap && (def.cost.other ?? []).length === 0 && payable(units, (def.cost.mana ?? []).filter((m) => m.kind !== 'variable'))
    && summarize(def.effect).uses.some((u) => u.kind === 'tap' && u.polarity === 'harm'));
  return attacking.filter((x) => must(x) || kw(ctx, x.c.id, 'vigilance') || hits(x.f) >= threat || !tapper(x.c.id));
}

/** The most mana value of the costs the units pay together (CR 601.2g-h: each card paid in turn from what is left); the first 10 costs only. */
function spendable(units: readonly Unit[], costs: readonly (readonly ManaSymbol[])[]): number {
  const list = costs.slice(0, 10);
  let best = 0;
  for (let mask = 1; mask < 1 << list.length; mask++) {
    const pick = list.filter((_, i) => mask & (1 << i));
    const mv = pick.reduce((n, c) => n + manaValueOf(c), 0);
    if (mv > best && payable(units, pick.flat())) best = mv;
  }
  return best;
}

const manaValueOf = (cost: readonly { kind: string; amount?: number }[]): number => cost.reduce((n, s) => n + (s.kind === 'generic' ? s.amount ?? 0 : s.kind === 'variable' ? 0 : 1), 0);

/** The monarch (CR 724) or the initiative (CR 725): a designation combat damage to its holder takes (CR 724.2, 725.2). */
const holdsDesignation = (ctx: Ctx, p: PlayerId): boolean => ctx.state.designations?.monarch === p || ctx.state.designations?.initiative === p;

/** Cheap creatures the bot gives up to take or keep the monarch or the initiative: worth 5 in all (a 1/1, a mana creature), as `block.ts` keeps it. */
const DESIGNATION_PRICE = 5;

/**
 * Two players, the bot holds the monarch or the initiative: an attack that leaves an opposing creature no creature home can block cheaply on the
 * crack-back hands the designation over (CR 724.2, 725.2; the bot's attackers stay tapped until its next untap step, CR 502.3). The fewest attackers that
 * cover every such creature stay home, the ones that hit hardest still attack; when even everything home leaves one unblocked, the attack is unchanged.
 */
function guardDesignation<T extends { c: { id: ObjectId; mustAttack?: boolean }; f: Fighter }>(ctx: Ctx, attacking: T[], candidates: ObjectId[]): T[] {
  if (!holdsDesignation(ctx, ctx.me) || attacking.length === 0) return attacking;
  const threats = creatures(ctx, ctx.opp).filter((id) => !kw(ctx, id, 'defender')).map((id) => fighter(ctx, id)).filter((f) => hits(f) > 0);
  if (threats.length === 0) return attacking;
  const cheap = (b: ObjectId, t: Fighter): boolean => {
    if (!couldBlock(ctx, b, t.id) || kw(ctx, t.id, 'menace')) return false; // CR 702.111b: one blocker can't block it
    const bf = fighter(ctx, b);
    const o = fight(t, [bf]);
    return !t.trample && (o.killed.includes(b) ? bf.value : 0) - (o.attackerDies ? t.value : 0) <= DESIGNATION_PRICE;
  };
  const covered = (out: readonly T[]): boolean => {
    const home = creatures(ctx, ctx.me).filter((id) => !ctx.view.objects[id]?.tapped || candidates.includes(id))
      .filter((id) => (!out.some((x) => x.c.id === id) || kw(ctx, id, 'vigilance')) && blocksNextTurn(ctx, id));
    const owner: (number | undefined)[] = home.map(() => undefined);
    const place = (i: number, seen: boolean[]): boolean => {
      for (let j = 0; j < home.length; j++) {
        if (seen[j] || !cheap(home[j]!, threats[i]!)) continue;
        seen[j] = true;
        if (owner[j] === undefined || place(owner[j]!, seen)) { owner[j] = i; return true; }
      }
      return false;
    };
    return threats.every((_, i) => place(i, home.map(() => false)));
  };
  if (covered(attacking)) return attacking;
  const movable = (x: T): boolean => !x.c.mustAttack && !kw(ctx, x.c.id, 'vigilance') && blocksNextTurn(ctx, x.c.id);
  if (!covered(attacking.filter((x) => !movable(x)))) return attacking;
  const out = [...attacking];
  for (const x of [...attacking].filter(movable).sort((a, b) => hits(a.f) - hits(b.f))) {
    if (covered(out)) break;
    out.splice(out.indexOf(x), 1);
  }
  for (const x of attacking.filter((y) => !out.includes(y)).sort((a, b) => hits(b.f) - hits(a.f))) if (covered([...out, x])) out.push(x);
  return attacking.filter((x) => out.includes(x));
}

/**
 * Two players, the opponent holds the monarch or the initiative and no attacker gets past their untapped creatures: the cheapest creatures left home
 * (the ones the blockers can kill worth `DESIGNATION_PRICE` in all) join until one attacker gets through their best blocks (each blocker blocks one attacker, CR 509.1a), so combat
 * damage takes the designation (CR 724.2, 725.2); never when the attack then leaves the bot dead on the crack-back (`keepDefense`).
 */
function takeDesignation<T extends { c: { id: ObjectId; mustAttack?: boolean; onlyAlone?: boolean; onlyWith?: readonly ObjectId[]; onlyWithOthers?: boolean }; f: Fighter }>(
  ctx: Ctx, attacking: T[], cands: readonly T[], blockers: readonly ObjectId[]): T[] {
  if (!holdsDesignation(ctx, ctx.opp) || holdsDesignation(ctx, ctx.me)) return attacking;
  const getsThrough = (out: readonly T[]): boolean => {
    const hitters = out.filter((x) => hits(x.f) > 0 && !x.f.infect && toPlayer(x.f, hits(x.f)).life > 0);
    const owner: (number | undefined)[] = blockers.map(() => undefined);
    const place = (i: number, seen: boolean[]): boolean => {
      for (let j = 0; j < blockers.length; j++) {
        if (seen[j] || !couldBlock(ctx, blockers[j]!, hitters[i]!.c.id)) continue;
        seen[j] = true;
        if (owner[j] === undefined || place(owner[j]!, seen)) { owner[j] = i; return true; }
      }
      return false;
    };
    return hitters.some((x, i) => (kw(ctx, x.c.id, 'menace') && blockers.filter((b) => couldBlock(ctx, b, x.c.id)).length < 2) || !place(i, blockers.map(() => false))); // CR 702.111b
  };
  if (getsThrough(attacking)) return attacking;
  const extra = cands.filter((x) => !attacking.includes(x) && hits(x.f) > 0 && x.c.onlyAlone !== true && x.c.onlyWith === undefined)
    .sort((a, b) => a.f.value - b.f.value);
  const out = [...attacking];
  // the opponent's blockers kill at most one added attacker each, the most valuable ones
  const lost = (added: readonly T[]): number => added.map((x) => x.f.value).sort((a, b) => b - a).slice(0, blockers.length).reduce((n, v) => n + v, 0);
  for (const x of extra) {
    if (lost([...out.slice(attacking.length), x]) > DESIGNATION_PRICE) break;
    out.push(x);
    if (getsThrough(out)) {
      const ids = cands.map((y) => y.c.id);
      return keepDefense(ctx, out, ids).length === out.length && survivesAttackTriggers(ctx, out, () => ctx.opp).length === out.length ? out : attacking;
    }
  }
  return attacking;
}

/**
 * A creature without vigilance whose own "{T}: this creature deals N damage to any target" (Prodigal Pyromancer) deals at least what its attack would (CR
 * 602.2, 508.1f): attacking taps it for no more damage, risks a block or a flash blocker, and leaves nothing to answer an X/1 with, so it stays home and
 * pings instead. Not when its combat damage does more than the number (lifelink, infect, deathtouch, a trigger on combat damage or on attacking).
 */
function pingsAsMuch(ctx: Ctx, id: ObjectId, hit: number): boolean {
  if (kw(ctx, id, 'vigilance') || kw(ctx, id, 'lifelink') || kw(ctx, id, 'infect') || kw(ctx, id, 'deathtouch') || kw(ctx, id, 'toxic')) return false;
  const c = ctx.chars(id);
  if (!c) return false;
  if (c.abilities.some(({ def: a }) => a.kind === 'triggered' && a.trigger.on.some((e) => e.ev === 'attacks' || e.ev === 'damage'))) return false;
  return c.abilities.some(({ def: a }) => {
    if (a.kind !== 'activated' || a.isMana === true || a.cost.tap !== true || (a.cost.mana ?? []).length > 0 || (a.cost.other ?? []).length > 0 || a.sorcerySpeed === true) return false;
    const t = a.effect.targets[0];
    if (a.effect.targets.length !== 1 || (t?.kind !== 'anyTarget' && t?.kind !== 'player')) return false;
    return a.effect.steps.length === 1 && a.effect.steps.some((st) => st.op === 'damage' && (st.source as { ref?: string } | undefined)?.ref === 'self'
      && (st.to as { ref?: string } | undefined)?.ref === 'target' && typeof st.amount === 'number' && st.amount >= hit);
  });
}

/**
 * A creature without vigilance whose own "{T}: create ... creature tokens" (Krenko, Mob Boss: X 1/1 Goblins, X the Goblins the bot controls; CR 602.2,
 * 111.1) makes tokens with at least the power its attack would deal: attacking taps it (CR 508.1f) for that damage once, while the tokens stay and attack
 * on later turns, so it stays home and makes them. Only when the ability's mana is payable now; not when its combat damage does more than the number
 * (lifelink, infect, deathtouch, a trigger on attacking or on combat damage).
 */
function tokensAsMuch(ctx: Ctx, id: ObjectId, hit: number): boolean {
  if (kw(ctx, id, 'vigilance') || kw(ctx, id, 'lifelink') || kw(ctx, id, 'infect') || kw(ctx, id, 'deathtouch') || kw(ctx, id, 'toxic')) return false;
  const c = ctx.chars(id);
  if (!c) return false;
  if (c.abilities.some(({ def: a }) => a.kind === 'triggered' && a.trigger.on.some((e) => e.ev === 'attacks' || e.ev === 'damage'))) return false;
  const units = manaUnits(ctx);
  return c.abilities.some(({ def: a }) => {
    if (a.kind !== 'activated' || a.isMana === true || a.cost.tap !== true || a.cost.untap === true || (a.cost.other ?? []).length > 0 || a.cost.loyalty !== undefined) return false;
    if (!payable(units, (a.cost.mana ?? []).filter((m) => m.kind !== 'variable'))) return false;
    const s = summarize(a.effect);
    return s.tokens > 0 && s.tokenPower >= Math.max(1, hit) && s.losses.length === 0 && s.uses.length === 0;
  });
}

/**
 * The life an opponent surely loses from the attackers' own "whenever this creature attacks" triggers before any block (CR 508.1m, 508.2, 603.3): a fixed
 * "target opponent loses N life" (Archon of Cruelty, the bot picks that opponent), "defending player loses N life" or "each opponent loses N life". Only
 * unconditional steps at the top of the trigger count; damage is left out (it can be prevented, CR 615).
 */
function attackDrain(ctx: Ctx, attackers: readonly ObjectId[]): number {
  let n = 0;
  for (const id of attackers) {
    for (const { def: a } of ctx.chars(id)?.abilities ?? []) {
      if (a.kind !== 'triggered' || a.interveningIf !== undefined || !a.trigger.on.some((e) => e.ev === 'attacks' && (e as { attacker?: { self?: boolean } }).attacker?.self === true)) continue;
      const opponentTargets = new Set(a.effect.targets.filter((t) => t.kind === 'player' && (t as { players?: { who?: string } }).players?.who === 'opponent').map((t) => t.id));
      for (const st of a.effect.steps) {
        if (st.op !== 'loseLife' || typeof st.amount !== 'number') continue;
        const who = st.who as { ref?: string; id?: string; who?: string };
        if ((who.ref === 'target' && who.id !== undefined && opponentTargets.has(who.id)) || who.ref === 'defending' || (who.ref === 'each' && who.who === 'opponent')) n += st.amount;
      }
    }
  }
  return n;
}
