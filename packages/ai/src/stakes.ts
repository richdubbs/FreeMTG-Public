/**
 * What the current combat and stack are about to do to each player, and what more the bot can still add at instant speed (CR 117, 506-511, 608):
 * one reader for "this attack kills me", "this pump makes it lethal", "this Fog saves them" and "these two burn spells win". The combat itself is
 * fight.ts; the boosts are read from the spells and abilities on the stack (their chosen targets), never guessed from hidden cards.
 */
import { attackCandidates, attackTaxes, faceChars, hasKeyword, type ManaSymbol, type ObjectFilter, type ObjectId, type PlayerId } from '@openmtg/engine';
import { battlefield, canTapToAttack, controller, creatures, hand, isMyTurn, kw, life, multi, poison, stackTop, step, type Ctx } from './context';
import { manaUnits, payable } from './mana';
import { fight, fighter, toPlayer, type Fighter } from './fight';
import { modePrograms, programOf, summarize, type Summary } from './intent';
import { chosenTargets, spellAbilityOf, stackAbility, stackSummary } from './source';
import { matches } from './targets';
import { attackThrough } from './attack';

/** `double`: the boost grants double strike (CR 702.4b: the creature deals combat damage in both damage steps). */
export interface Boost { power: number; toughness: number; trample?: boolean; double?: boolean }
export type Boosts = Map<ObjectId, Boost>;
/** What one creature's combat damage does to a player (CR 120.3, 510.1). */
export interface Hit { id: ObjectId; life: number; poison: number }

/** A filter read from the side of `who` ("you" is `who`, CR 109.5), as `matches` reads it for the bot. */
export function matchesFor(ctx: Ctx, id: ObjectId, f: ObjectFilter | undefined, who: PlayerId): boolean {
  if (!f) return true;
  const ctl = controller(ctx, id);
  if (f.controller === 'you' && ctl !== who) return false;
  if (f.controller === 'opponent' && ctl === who) return false;
  const { controller: _c, ...rest } = f;
  return matches(ctx, id, rest as ObjectFilter);
}

const add = (into: Boosts, id: ObjectId, b: Boost): void => {
  const was = into.get(id) ?? { power: 0, toughness: 0 };
  into.set(id, { power: was.power + b.power, toughness: was.toughness + b.toughness, ...(was.trample || b.trample ? { trample: true } : {}), ...(was.double || b.double ? { double: true } : {}) });
};

/** The power and toughness changes one spell or ability on the stack would make (its chosen targets, its "creatures you control get ..."). */
export function boostsOf(ctx: Ctx, sid: ObjectId, into: Boosts = new Map()): Boosts {
  const s = stackSummary(ctx, sid);
  const who = controller(ctx, sid);
  for (const u of s.uses) {
    if (u.kind !== 'pump' && u.kind !== 'debuff') continue;
    for (const t of chosenTargets(ctx, sid, u.spec.id)) if (t.kind === 'object') add(into, t.id, { power: u.power, toughness: u.amount, trample: u.keywords?.includes('trample') === true, double: u.keywords?.includes('double strike') === true });
  }
  if (who !== null) {
    for (const m of s.massBoosts ?? []) {
      for (const id of ctx.view.zones.battlefield) {
        if (isCreature(ctx, id) && matchesFor(ctx, id, m.filter, who)) add(into, id, { power: m.power, toughness: m.toughness, trample: m.keywords.includes('trample'), double: m.keywords.includes('double strike') });
      }
    }
  }
  return into;
}

/** The boosts of everything on the stack, but `exclude`. */
export function stackBoosts(ctx: Ctx, exclude?: ObjectId): Boosts {
  const out: Boosts = new Map();
  for (const sid of ctx.view.zones.stack) if (sid !== exclude) boostsOf(ctx, sid, out);
  return out;
}

const isCreature = (ctx: Ctx, id: ObjectId): boolean => ctx.chars(id)?.types.includes('Creature') ?? false;
const onBattlefield = (ctx: Ctx, id: ObjectId): boolean => ctx.view.objects[id]?.zone === 'battlefield';

/** Whether combat damage is still to be dealt this combat: none yet, or only the regular step after the first-strike step (CR 510.4). */
export function damageToCome(ctx: Ctx): boolean {
  const c = ctx.view.combat;
  if (!c || c.attackers.length === 0) return false;
  return (c.damageSteps ?? 0) === 0 || ((c.damageSteps ?? 0) === 1 && c.extraDamageStep === true);
}

/**
 * The combat damage the attackers will still deal to `player` this combat, per attacker (CR 510.1): an unblocked attacker's whole damage, a blocked
 * one's trample excess (fight.ts); after the first-strike step only the creatures that deal damage in the regular step (CR 510.4, 702.7b). `boosts`
 * are applied first (pumps on the stack); `gone` leave combat (removal on the stack, CR 506.4).
 */
export function combatHits(ctx: Ctx, player: PlayerId, boosts: Boosts = new Map(), gone: ReadonlySet<ObjectId> = new Set()): Hit[] {
  const combat = ctx.view.combat;
  if (!combat || !damageToCome(ctx)) return [];
  const regular = (combat.damageSteps ?? 0) > 0;
  const first = new Set(combat.firstStrikers ?? []);
  const deals = (id: ObjectId): boolean => !regular || !first.has(id) || kw(ctx, id, 'double strike');
  const f = (id: ObjectId): Fighter => {
    const b = boosts.get(id);
    const x = fighter(ctx, id, b ?? { power: 0, toughness: 0 });
    if (b?.trample) x.trample = true;
    if (b?.double) x.double = true;
    if (regular) { x.first = false; x.double = false; if (!deals(id)) x.power = 0; }
    return x;
  };
  const out: Hit[] = [];
  for (const a of combat.attackers) {
    if (a.defender !== player || gone.has(a.id) || !onBattlefield(ctx, a.id) || !deals(a.id)) continue;
    const att = f(a.id);
    const blockers = a.blockedBy.filter((b) => onBattlefield(ctx, b) && !gone.has(b)).map(f);
    // a blocked creature whose blockers are all gone deals no combat damage unless it has trample (CR 509.1h, 702.19e)
    const through = a.blocked && blockers.length === 0 ? (att.trample ? att.power * (att.double ? 2 : 1) : 0) : fight(att, blockers).through;
    const h = toPlayer(att, through);
    if (h.life > 0 || h.poison > 0) out.push({ id: a.id, ...h });
  }
  return out;
}

/** Whether this much life loss and poison ends the game for `player` (CR 704.5a, 704.5c). */
export function lethalTo(ctx: Ctx, player: PlayerId, n: { life: number; poison: number }): boolean {
  return (n.life > 0 && n.life >= life(ctx, player)) || (n.poison > 0 && n.poison >= 10 - poison(ctx, player));
}

export const total = (hits: readonly Hit[]): { life: number; poison: number } => ({ life: hits.reduce((n, h) => n + h.life, 0), poison: hits.reduce((n, h) => n + h.poison, 0) });

/**
 * The attack the opponent is about to make on the bot, with `boosts`: the declared attack once the bot's blocks are known (or it has nothing
 * untapped to block with); before combat on the opponent's turn, every creature of theirs that can attack, unblocked, while the bot has no untapped
 * creature (`potential`). Undefined when the bot can't tell (its blocks may still stop it).
 */
export function attackOnMe(ctx: Ctx, boosts: Boosts, potential: boolean): { life: number; poison: number } | undefined {
  if (isMyTurn(ctx)) return undefined;
  const canBlock = creatures(ctx, ctx.me).some((id) => !ctx.view.objects[id]?.tapped);
  const combat = ctx.view.combat;
  if (combat && combat.attackers.length > 0) {
    if (step(ctx) === 'declareAttackers' && canBlock) return undefined;
    return total(combatHits(ctx, ctx.me, boosts));
  }
  if (!potential || canBlock || multi(ctx) || !['upkeep', 'draw', 'main1', 'beginningOfCombat'].includes(step(ctx))) return undefined;
  const attacker = ctx.view.turn.activePlayer;
  let lifeN = 0, poisonN = 0;
  for (const id of creatures(ctx, attacker)) {
    if (!canTapToAttack(ctx, id) || kw(ctx, id, 'defender')) continue;
    const b = boosts.get(id);
    const x = fighter(ctx, id, b ?? { power: 0, toughness: 0 });
    const h = toPlayer(x, x.power * (x.double ? 2 : 1));
    lifeN += h.life; poisonN += h.poison;
  }
  return { life: lifeN, poison: poisonN };
}

/**
 * How many times a "remove N counters from ~" cost of `id` can still be paid (CR 602.2b, 118.3): its counters of that kind over N, less the counters the
 * play being paid for removes from it. Null when the cost part is not a fixed number of counters from the source itself.
 */
function selfCounterUses(ctx: Ctx, id: ObjectId, part: CostPart, spend: Spend): number | null {
  if (part.kind !== 'removeCounters' || part.self !== true || part.counter === undefined || part.among || part.anyNumber || part.all || typeof part.count !== 'number' || part.count <= 0) return null;
  const have = (ctx.view.objects[id]?.counters[part.counter] ?? 0) - (spend.removes?.source === id && spend.removes.counter === part.counter ? spend.removes.count : 0);
  return Math.max(0, Math.floor(have / part.count));
}

// ---- what the bot can still add ------------------------------------------------------------------------------------------------------------

interface Piece { cost: ManaSymbol[]; size: number; burn: number; pump: number; times: number }

/** The mana symbols of a cost, X as 0 (CR 107.3), and how many mana they take. */
const fixedCost = (m: readonly ManaSymbol[] | undefined): ManaSymbol[] => (m ?? []).filter((s) => s.kind !== 'variable');
const sizeOf = (m: readonly ManaSymbol[]): number => m.reduce((n, s) => n + (s.kind === 'generic' ? s.amount : 1), 0);

/** The damage to a player a summary deals ("any target", "target player", "each opponent") and the power its pumps add. */
function reachOf(s: Summary, self: boolean): { burn: number; pump: number } {
  let burn = s.oppDamage;
  let pump = self ? s.selfPump?.power ?? 0 : 0;
  for (const u of s.uses) {
    if ((u.kind === 'damage' || u.kind === 'loseLife') && ['player', 'anyTarget', 'objectOrPlayer'].includes(u.spec.kind) && u.spec.players?.who !== 'you') burn += u.amount;
    if (u.kind === 'pump' && u.power > 0 && u.spec.filter?.controller !== 'opponent') pump = Math.max(pump, u.power);
  }
  return { burn, pump };
}

/**
 * The damage and life loss the instants and sorceries in the bot's hand can aim at a player (CR 120.3a, 119.3), whatever their mana cost: the best mode
 * of each (CR 700.2). Spells with X in their cost are left out, as is `except` (the spell being cast).
 */
export function handBurn(ctx: Ctx, except?: ObjectId): number {
  let total = 0;
  for (const id of hand(ctx, ctx.me)) {
    if (id === except) continue;
    const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
    if (!def) continue;
    const c = faceChars(def, 0);
    if (!c.types.includes('Instant') && !c.types.includes('Sorcery')) continue;
    if ((c.manaCost ?? []).some((m) => m.kind === 'variable')) continue;
    const ab = spellAbilityOf(def, 0);
    const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
    if (!program) continue;
    total += Math.max(...[program, ...modePrograms(program)].map((pr) => reachOf(summarize(pr), false).burn));
  }
  return total;
}

type CostPart = { kind: string; self?: boolean; counter?: string; count?: unknown; among?: true; anyNumber?: true; all?: true };

export interface Spend {
  cost: ManaSymbol[]; card?: ObjectId; source?: ObjectId;
  /** Counters the play removes from its source as a cost (CR 602.2b): not there to pay for another activation. */
  removes?: { source: ObjectId; counter: string; count: number };
}

/**
 * The play the bot is paying for: the one being scored (`ctx.spend`), or, while it chooses the targets of its own spell or ability on top of the stack,
 * that one, whose cost is paid only after its targets are chosen (CR 601.2c, 601.2g-h).
 */
export function spendNow(ctx: Ctx): Spend {
  if (ctx.spend) return ctx.spend;
  const top = stackTop(ctx);
  if (ctx.decision.kind !== 'chooseTargets' || top === null || controller(ctx, top) !== ctx.me) return { cost: [] };
  const o = ctx.view.objects[top];
  if (o?.stack?.kind === 'spell') return { cost: fixedCost(ctx.chars(top)?.manaCost ?? undefined), card: top };
  const a = stackAbility(ctx, top);
  const sacrifices = a?.kind === 'activated' && (a.cost.other ?? []).some((x) => x.kind === 'sacrifice' && x.self === true);
  const removes = a?.kind === 'activated' && o?.stack?.sourceId ? removesOf(o.stack.sourceId, a.cost.other ?? []) : undefined;
  return { cost: a?.kind === 'activated' ? fixedCost(a.cost.mana) : [], ...(sacrifices && o?.stack?.sourceId ? { source: o.stack.sourceId } : {}), ...(removes ? { removes } : {}) };
}

/** The counters a cost removes from its own source (`Spend.removes`), when it names a fixed number of them. */
export function removesOf(source: ObjectId, other: readonly CostPart[]): Spend['removes'] {
  const part = other.find((x) => x.kind === 'removeCounters' && x.self === true && typeof x.count === 'number' && x.counter !== undefined);
  return part ? { source, counter: part.counter!, count: part.count as number } : undefined;
}

/** An activated ability the bot can use again and again at instant speed for its mana alone: no condition, no limit, no summoning sickness ({T}, CR 302.6). */
function usable(ctx: Ctx, id: ObjectId, d: { onlyIf?: unknown; limit?: unknown; cost: { tap?: boolean } }): boolean {
  if (d.onlyIf !== undefined || d.limit !== undefined) return false;
  if (!d.cost.tap) return true;
  return isCreature(ctx, id) ? canTapToAttack(ctx, id) : !ctx.view.objects[id]?.tapped;
}

/**
 * Damage the bot can still deal to `p` this turn at instant speed with the mana left after `spend` (CR 117.1): instants and flash cards in its hand
 * aimed at a player, pumps on an attacker that is hitting `p`, its "{R}: ~ gets +1/+0" and "Sacrifice ~: it deals 2 damage" abilities. Greedy by
 * damage per mana; colors are not checked. `pump` counts only while the bot has such an attacker.
 */
export function instantReach(ctx: Ctx, p: PlayerId, spend: Spend): { burn: number; pump: number } {
  const units = manaUnits(ctx);
  const spent: ManaSymbol[] = [...spend.cost];
  if (!payable(units, spent)) return { burn: 0, pump: 0 };
  const carriers = new Set(isMyTurn(ctx) && damageToCome(ctx) && step(ctx) !== 'declareAttackers'
    ? ctx.view.combat!.attackers.filter((a) => a.defender === p && onBattlefield(ctx, a.id) && (!a.blocked || kw(ctx, a.id, 'trample'))).map((a) => a.id) : []);
  const pieces: Piece[] = [];
  for (const id of hand(ctx, ctx.me)) {
    if (id === spend.card) continue;
    const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
    if (!def) continue;
    const c = faceChars(def, 0);
    if (!c.types.includes('Instant') && !hasKeyword(c, 'flash')) continue;
    if ((c.manaCost ?? []).some((m) => m.kind === 'variable')) continue;
    // an additional cost (sacrifice, discard, CR 601.2b) is not counted as free
    if ((def.faces[0]?.abilities ?? []).some((x) => x.kind === 'static' && x.effects.some((e) => e.s === 'additionalCost')) || (def.faces[0]?.abilities ?? []).some((x) => x.kind === 'manual')) continue;
    const ab = spellAbilityOf(def, 0);
    const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
    if (!program) continue;
    const r = [program, ...modePrograms(program)].map((pr) => reachOf(summarize(pr), false)).reduce((a, b) => (b.burn + b.pump > a.burn + a.pump ? b : a));
    const cost = fixedCost(c.manaCost ?? undefined);
    if (r.burn + (carriers.size > 0 ? r.pump : 0) > 0) pieces.push({ cost, size: sizeOf(cost), burn: r.burn, pump: r.pump, times: 1 });
  }
  // an instant in the bot's graveyard with flashback, its own or granted (Snapcaster Mage, Past in Flames: "The flashback cost is equal to its mana
  // cost"; CR 702.34a), for a flashback cost of mana alone
  for (const id of ctx.view.zones.graveyard[ctx.me] ?? []) {
    if (id === spend.card) continue;
    const c = ctx.chars(id);
    const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
    if (!c || !def || !c.types.includes('Instant')) continue;
    const fb = c.keywords.find((k) => k.keyword === 'flashback' && (k.costIsManaCost === true || Object.keys(k.cost ?? {}).every((x) => x === 'mana')));
    if (!fb) continue;
    const mana = fb.costIsManaCost === true ? c.manaCost ?? undefined : fb.cost?.mana;
    if ((mana ?? []).some((m) => m.kind === 'variable')) continue;
    const ab = spellAbilityOf(def, 0);
    const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
    if (!program) continue;
    const r = [program, ...modePrograms(program)].map((pr) => reachOf(summarize(pr), false)).reduce((a, b) => (b.burn + b.pump > a.burn + a.pump ? b : a));
    const cost = fixedCost(mana);
    if (r.burn + (carriers.size > 0 ? r.pump : 0) > 0) pieces.push({ cost, size: sizeOf(cost), burn: r.burn, pump: r.pump, times: 1 });
  }
  for (const id of battlefield(ctx, ctx.me)) {
    if (id === spend.source) continue;
    for (const a of ctx.chars(id)?.abilities ?? []) {
      const d = a.def;
      if (d.kind !== 'activated' || d.isMana || d.isLoyalty || d.sorcerySpeed) continue;
      const other = d.cost.other ?? [];
      const sacrifices = other.some((x) => x.kind === 'sacrifice' && x.self === true);
      // "Remove N counters from ~" (Walking Ballista, CR 602.2b): as many times as its counters pay for, less what the play being paid for removes
      const removes = other.length === 1 && other[0]!.kind === 'removeCounters' ? selfCounterUses(ctx, id, other[0]!, spend) : null;
      if ((removes === null && !other.every((x) => x.kind === 'sacrifice' && x.self === true)) || d.cost.untap || d.cost.loyalty !== undefined) continue;
      if (removes === 0) continue;
      if (!usable(ctx, id, d as never)) continue;
      const r = reachOf(summarize(d.effect), carriers.has(id));
      if (r.burn + (carriers.size > 0 ? r.pump : 0) <= 0) continue;
      const cost = fixedCost(d.cost.mana);
      pieces.push({ cost, size: sizeOf(cost), burn: r.burn, pump: r.pump, times: sacrifices || d.cost.tap ? 1 : removes !== null ? removes : cost.length > 0 ? 20 : 1 });
    }
  }
  pieces.sort((a, b) => (b.burn + b.pump) / Math.max(0.5, b.size) - (a.burn + a.pump) / Math.max(0.5, a.size));
  let burn = 0, pump = 0;
  for (const x of pieces) {
    // each piece only if the bot's mana sources can pay it with what is already spent (colors included, mana.ts)
    for (let i = 0; i < x.times && spent.length + x.cost.length <= units.length && payable(units, [...spent, ...x.cost]); i++) { spent.push(...x.cost); burn += x.burn; pump += carriers.size > 0 ? x.pump : 0; }
  }
  return { burn, pump };
}

/**
 * Whether dealing `now` more to `p` (this spell or ability) makes a lethal line this turn: with the bot's combat damage still to come, and the burn
 * and pumps it can still afford after paying for this (`instantReach`). `pumped`: the extra power goes to an attacker of the bot that is hitting `p`
 * (its own combat damage is then counted with the pump, by the caller).
 */
export function lethalLine(ctx: Ctx, p: PlayerId, now: { life: number; poison: number }, base?: { life: number; poison: number }): boolean {
  // before blocks the attack may still be stopped (CR 509): no combat damage is counted yet, but before combat (`openAttack`) an attack on a player with
  // nothing to block it is counted
  const combat = base ?? (isMyTurn(ctx) && step(ctx) !== 'declareAttackers' ? (openAttack(ctx, p) ?? total(combatHits(ctx, p, stackBoosts(ctx)))) : { life: 0, poison: 0 });
  const r = instantReach(ctx, p, spendNow(ctx));
  const infect = isMyTurn(ctx) && (ctx.view.combat?.attackers ?? []).some((a) => a.defender === p && (!a.blocked || kw(ctx, a.id, 'trample')) && kw(ctx, a.id, 'infect'));
  const lifeT = combat.life + now.life + r.burn + (infect ? 0 : r.pump);
  const poisonT = combat.poison + now.poison + (infect ? r.pump : 0);
  return lethalTo(ctx, p, { life: lifeT, poison: poisonT });
}

/**
 * Two players, the bot's turn before combat: the hits of every creature the engine lets the bot attack `p` with (CR 302.6, 508.1a, restrictions and
 * requirements included) that get past the opponent's best blocks (CR 509.1a; `attackThrough`), with the boosts on the stack. Undefined when combat has
 * begun, an attack would cost something (CR 508.1g-h: Propaganda, Ghostly Prison) or none can attack. A creature that taps for mana is
 * left out: it may be what pays for the burn (CR 605.1a).
 */
function openAttack(ctx: Ctx, p: PlayerId, extra?: Boosts): { life: number; poison: number } | undefined {
  if (!isMyTurn(ctx) || multi(ctx) || p === ctx.me || !['upkeep', 'draw', 'main1', 'beginningOfCombat'].includes(step(ctx))) return undefined;
  if ((ctx.view.combat?.attackers.length ?? 0) > 0) return undefined;
  let cands: ReturnType<typeof attackCandidates>;
  try { cands = attackCandidates(ctx.state, ctx.me); } catch { return undefined; }
  const ids = cands.filter((c) => c.defenders.includes(p) && !tapsForMana(ctx, c.id)).map((c) => c.id);
  if (ids.length === 0) return undefined;
  try { if (attackTaxes(ctx.state, ids.map((attacker) => ({ attacker, defender: p }))).length > 0) return undefined; } catch { return undefined; }
  const boosts = stackBoosts(ctx);
  for (const [id, b] of extra ?? []) add(boosts, id, b);
  // what gets past their best blocks (all of it when they have nothing untapped to block with)
  return attackThrough(ctx, ids, (id) => boosts.get(id) ?? { power: 0, toughness: 0 });
}

/**
 * Two players, the bot's turn before combat: whether `extra` (a boost the bot is about to give its creatures, Overrun) turns an attack on an opponent with
 * nothing to block (`openAttack`) from not lethal into lethal (CR 510.1, 704.5a, 704.5c).
 */
export function boostWinsOpenAttack(ctx: Ctx, extra: Boosts): boolean {
  if (multi(ctx) || extra.size === 0) return false;
  const before = openAttack(ctx, ctx.opp);
  const after = openAttack(ctx, ctx.opp, extra);
  return before !== undefined && after !== undefined && !lethalTo(ctx, ctx.opp, before) && lethalTo(ctx, ctx.opp, after);
}

/** The creature has a mana ability that taps it (Llanowar Elves, CR 605.1a). */
function tapsForMana(ctx: Ctx, id: ObjectId): boolean {
  const o = ctx.view.objects[id];
  const abilities = o ? ctx.view.defs[o.defId]?.faces[o.face ?? 0]?.abilities ?? [] : [];
  return abilities.some((a) => a.kind === 'activated' && (a as { isMana?: boolean }).isMana === true && (a as { cost?: { tap?: boolean } }).cost?.tap === true);
}

/** A pump spell in the bot's hand it could cast on its own creature in combat: its mana cost and the boost it gives. */
export interface HeldPump { card: ObjectId; cost: ManaSymbol[]; power: number; toughness: number; trample: boolean }

/**
 * The instants and flash cards in the bot's hand that give one of its creatures +N/+N (Giant Growth, Brute Force), payable now with its untapped mana
 * sources less `without` (attackers that tap, CR 508.1f): no X, no additional cost, no choice made by hand. The biggest boost first.
 */
export function heldPumps(ctx: Ctx, without: ReadonlySet<ObjectId> = new Set()): HeldPump[] {
  const units = manaUnits(ctx, without);
  const out: HeldPump[] = [];
  for (const id of hand(ctx, ctx.me)) {
    const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
    if (!def) continue;
    const c = faceChars(def, 0);
    if (!c.types.includes('Instant') && !hasKeyword(c, 'flash')) continue;
    if ((c.manaCost ?? []).some((m) => m.kind === 'variable')) continue;
    const abs = def.faces[0]?.abilities ?? [];
    if (abs.some((x) => x.kind === 'manual' || (x.kind === 'static' && x.effects.some((e) => e.s === 'additionalCost')))) continue;
    const ab = spellAbilityOf(def, 0);
    const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
    if (!program) continue;
    const s = summarize(program);
    if (s.uses.length !== 1) continue;
    const u = s.uses[0]!;
    if (u.kind !== 'pump' || u.polarity !== 'help' || u.optional || u.spec.filter?.controller === 'opponent' || u.power <= 0 || u.amount <= 0) continue;
    const cost = fixedCost(c.manaCost ?? undefined);
    if (!payable(units, cost)) continue;
    out.push({ card: id, cost, power: u.power, toughness: u.amount, trample: (u.keywords ?? []).includes('trample') });
  }
  return out.sort((a, b) => b.power + b.toughness - (a.power + a.toughness));
}

/** An instant or flash card in the bot's hand that adds damage to an attack after blocks: burn at the player, a pump on one creature, a team pump. */
export interface HeldReach { card: ObjectId; cost: ManaSymbol[]; burn: number; pump: number; team: { filter: ObjectFilter; power: number; trample: boolean }[] }

/**
 * The instants and flash cards in the bot's hand that add damage to its attack this turn (Lightning Bolt at the player, Giant Growth on an unblocked
 * attacker, "creatures you control get +2/+2"), each payable on its own with the untapped mana sources less `without` (attackers that tap, CR 508.1f):
 * no X, no additional cost, no part done by hand. The best mode of a modal spell.
 */
export function heldReach(ctx: Ctx, without: ReadonlySet<ObjectId> = new Set()): HeldReach[] {
  const units = manaUnits(ctx, without);
  const out: HeldReach[] = [];
  for (const id of hand(ctx, ctx.me)) {
    const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
    if (!def) continue;
    const c = faceChars(def, 0);
    if (!c.types.includes('Instant') && !hasKeyword(c, 'flash')) continue;
    if ((c.manaCost ?? []).some((m) => m.kind === 'variable')) continue;
    const abs = def.faces[0]?.abilities ?? [];
    if (abs.some((x) => x.kind === 'manual' || (x.kind === 'static' && x.effects.some((e) => e.s === 'additionalCost')))) continue;
    const ab = spellAbilityOf(def, 0);
    const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
    if (!program) continue;
    const cost = fixedCost(c.manaCost ?? undefined);
    if (!payable(units, cost)) continue;
    const best = [program, ...modePrograms(program)].map((pr) => {
      const s = summarize(pr);
      const r = reachOf(s, false);
      const team = (s.massBoosts ?? []).filter((m) => m.power > 0 && m.filter.controller === 'you').map((m) => ({ filter: m.filter, power: m.power, trample: m.keywords.includes('trample') }));
      return { burn: r.burn, pump: r.pump, team, size: r.burn + r.pump + team.reduce((n, t) => n + t.power, 0) };
    }).reduce((a, b) => (b.size > a.size ? b : a));
    if (best.size > 0) out.push({ card: id, cost, burn: best.burn, pump: best.pump, team: best.team });
  }
  return out;
}

/** Whether the bot's untapped mana sources less `without` pay for all these cards together (colors included, mana.ts). */
export function payableTogether(ctx: Ctx, cards: readonly { cost: ManaSymbol[] }[], without: ReadonlySet<ObjectId> = new Set()): boolean {
  return payable(manaUnits(ctx, without), cards.flatMap((x) => x.cost));
}
