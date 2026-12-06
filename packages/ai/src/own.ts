/**
 * What a play costs the bot itself, weighed against what it costs the opponents: one judgement of an effect's net result that every path reads.
 *  - mass effects (`massNet`): a sweep counts every object its filter hits, the bot's own lands, artifacts and enchantments included (CR 701.8a), and
 *    "each player sacrifices / discards" counts the bot's own share (CR 701.21a, 701.9a);
 *  - the price of a cast (`extraCostLoss`): an additional cost to sacrifice or discard is part of the cost (CR 601.2b, 601.2h, 118.8);
 *  - a permanent's own drawback (`drawback`): an upkeep trigger that makes the bot lose life or sacrifice its other creatures, "sacrifice it unless you
 *    sacrifice ...", skipped turns;
 *  - payments and punishments while something resolves (`payWorthIt`, `punishment`): "pay ...?" (CR 118.12) and "any player may ..." (CR 608.2d,
 *    101.4) are taken only when they don't kill the bot (CR 104.3b, 704.5a) and cost it less than they save.
 * Values are the card points of value.ts; the bot's own losses weigh 1.2 times the opponents' (a trade has to be clearly good).
 */
import { hasProtectionFrom } from '@openmtg/engine';
import type { AbilityDef, Chars, CostDef, LegalAction, EffectProgram, EffectStep, ManaSymbol, ObjectFilter, ObjectId, PlayerId, Quantity } from '@openmtg/engine';
import { availableMana, battlefield, controller, creatures, hand, isType, kw, lethalDamage, libraryCount, life, pt, safeToDraw, stackTop, type Ctx } from './context';
import { programOf, qty, summarize, type Loss, type Summary, type Sweep } from './intent';
import { handAlternative, lifeLoss } from './choices';
import { affordsLife, burnReach, effectLife, survives } from './life';
import { manaUnits, payable } from './mana';
import { chosenTargets, stackAbility, stackSummary } from './source';
import { matches } from './targets';
import { largestTargetTax } from './readings';
import { cardValue, helpingMe, landKillWorth, value } from './value';
import { borrowedSpent } from './rescue';
import { regenerates } from './regen';
import { reanimationFodder } from './reanimator';

/** The weight of the bot's own losses against the opponents'. */
export const OWN = 1.2;

/** The worth of an opponent's hidden card in hand. */
const HIDDEN_CARD = 2.5;

// ---- mass effects -------------------------------------------------------------------------------------------------------------

/** The keys `matches` (targets.ts) reads; any other key is a condition the bot can't check. */
const READ = new Set(['anyOf', 'not', 'controller', 'owner', 'types', 'allTypes', 'notTypes', 'subtypes', 'colors', 'notColors', 'colorless', 'manaValue',
  'power', 'toughness', 'keyword', 'notKeyword', 'tapped', 'token', 'attacking', 'blocking', 'zone']);

/**
 * A sweep's filter as the bot can read it: an exception it can't check ("all creatures except the chosen one", "other than the target") excludes
 * nothing, so the sweep is counted on everything else it names.
 */
function readable(f: ObjectFilter): ObjectFilter {
  if (!f.not || Object.keys(f.not).every((k) => READ.has(k))) return f;
  const { not: _not, ...rest } = f;
  return rest;
}

/**
 * Whether a sweep kills or removes the object: indestructible survives destroy and lethal damage (CR 702.12b, 704.5g), not toughness 0 or less
 * (CR 704.5f, a "-N/-N" sweep). A shield counter is removed instead of the object being destroyed or dealt damage (CR 122.1c), and damage from a
 * `source` the object has protection from is prevented (CR 702.16e).
 */
function hit(ctx: Ctx, id: ObjectId, w: Sweep, side: Ctx = ctx, source?: Chars | null): boolean {
  if (!matches(side, id, readable(w.filter))) return false;
  if (w.kind === 'remove') return true;
  if (w.kind === 'shrink') return (ctx.chars(id)?.types.includes('Creature') ?? false) && pt(ctx, id).toughness <= w.damage;
  if (kw(ctx, id, 'indestructible')) return false;
  if ((ctx.view.objects[id]?.counters['shield'] ?? 0) > 0) return false;
  if (w.kind === 'damage' && source) { const c = ctx.chars(id); if (c && hasProtectionFrom(c, source)) return false; }
  // an opponent's creature its controller can regenerate now survives a destruction that allows it (CR 701.19a, 701.19c)
  if (w.cantRegen !== true && controller(ctx, id) !== ctx.me && regenerates(ctx, id)) return false;
  if (w.kind === 'destroy') return true;
  return (ctx.chars(id)?.types.includes('Creature') ?? false) && lethalDamage(ctx, id) <= w.damage;
}

/** Whether this sweep, controlled by `caster`, reaches the object at all (its filter read from the caster's seat, CR 109.5), whatever it survives. */
export function sweepReaches(ctx: Ctx, id: ObjectId, w: Sweep, caster: PlayerId): boolean {
  return matches(sideOf(ctx, caster), id, readable(w.filter));
}

/** Whether this sweep, controlled by `caster`, kills or removes the object (`hit`, its filter read from the caster's seat, CR 109.5). */
export function sweepTakes(ctx: Ctx, id: ObjectId, w: Sweep, caster: PlayerId): boolean {
  return hit(ctx, id, w, sideOf(ctx, caster));
}

/** The context a sweep's filter is read in: "you" is the sweep's controller (CR 109.5), the bot unless `caster` says otherwise. */
const sideOf = (ctx: Ctx, caster: PlayerId = ctx.me): Ctx => (caster === ctx.me ? ctx : { ...ctx, me: caster });

/** The opponents' losses minus the bot's own (weighed `OWN`) of the objects these sweeps hit (their filters read from `side`). */
function sweepSetNet(ctx: Ctx, sweeps: readonly Sweep[], side: Ctx = ctx, source?: Chars | null): number {
  let net = 0;
  for (const id of ctx.view.zones.battlefield) {
    const o = ctx.view.objects[id];
    if (!o || o.phasedOut || !sweeps.some((w) => hit(ctx, id, w, side, source))) continue;
    // an opponent's helpful Aura on the bot's own creature (their Rancor on its Llanowar Elves): the bot loses the bonus (value.ts#helpingMe)
    const helps = helpingMe(ctx, id);
    if (helps > 0) { net -= OWN * helps; continue; }
    const v = value(ctx, id);
    net += controller(ctx, id) === ctx.me ? -OWN * v : v;
  }
  return net;
}

/** Whether any of these sweeps, controlled by `caster`, kills or removes a permanent the bot controls. */
export function sweepsHitMine(ctx: Ctx, sweeps: readonly Sweep[], caster: PlayerId = ctx.me): boolean {
  const side = sideOf(ctx, caster);
  return ctx.view.zones.battlefield.some((id) => {
    const o = ctx.view.objects[id];
    return !!o && !o.phasedOut && controller(ctx, id) === ctx.me && sweeps.some((w) => hit(ctx, id, w, side));
  });
}

/**
 * A sweep that destroys lands on both sides (Armageddon, Ravages of War, Bust; CR 701.8a): afterwards no one has mana, so the creatures that survive it
 * decide the game. The adjustment to the sweep's net for the bot casting it: a bonus when the bot's surviving creatures hit clearly harder than every
 * opponent's (3 power or more, 2 more than theirs), a penalty when an opponent's hit harder, else nothing. A sweep that leaves one side's lands alone is 0.
 */
export function landWipeEdge(ctx: Ctx, sweeps: readonly Sweep[]): number {
  const gone = (id: ObjectId): boolean => sweeps.some((w) => hit(ctx, id, w));
  const lands = (p: PlayerId): number => battlefield(ctx, p, 'Land').filter(gone).length;
  if (lands(ctx.me) === 0 || ctx.opps.every((p) => lands(p) === 0)) return 0;
  const power = (p: PlayerId): number => creatures(ctx, p).filter((id) => !gone(id)).reduce((n, id) => n + Math.max(0, pt(ctx, id).power), 0);
  const mine = power(ctx.me);
  const theirs = Math.max(0, ...ctx.opps.map(power));
  if (theirs > mine) return -2 * (theirs - mine);
  return mine >= 3 && mine - theirs >= 2 ? 6 + (mine - theirs) : 0;
}

/**
 * The net of a summary's sweeps: the plain ones together, plus, for each option the controller chooses among ("Destroy all lands or all creatures",
 * CR 608.2d), the best option. `source`: the spell or permanent the sweep comes from (or a spell's characteristics while it is in hand), when known (protection from its color prevents its damage).
 */
export function sweepsNet(ctx: Ctx, s: Summary, caster: PlayerId = ctx.me, source?: ObjectId | Chars | null): number {
  const from = source == null ? null : typeof source === 'string' ? ctx.chars(source) : source;
  // the sweep's controller reads its filters ("you", CR 109.5) and picks among its options (CR 608.2d): another player picks the one worst for the bot
  const side = sideOf(ctx, caster);
  const mine = caster === ctx.me;
  const plain = s.sweeps.filter((w) => w.choice === undefined);
  const links = new Map<string, Map<string, Sweep[]>>();
  for (const w of s.sweeps) {
    if (w.choice === undefined) continue;
    const [link, option] = [w.choice.slice(0, w.choice.indexOf('=')), w.choice.slice(w.choice.indexOf('=') + 1)];
    if (!links.has(link)) links.set(link, new Map());
    const m = links.get(link)!;
    m.set(option, [...(m.get(option) ?? []), w]);
  }
  let chosen: Sweep[] = [];
  for (const options of links.values()) {
    let best: Sweep[] = [];
    let bestNet = mine ? -Infinity : Infinity;
    for (const ws of options.values()) {
      const n = sweepSetNet(ctx, [...plain, ...chosen, ...ws], side, from);
      if (mine ? n > bestNet : n < bestNet) { bestNet = n; best = ws; }
    }
    chosen = [...chosen, ...best];
  }
  return sweepSetNet(ctx, [...plain, ...chosen], side, from);
}

/** The value of the `count` least valuable of these objects (a player sacrifices or discards what it values least). */
function cheapest(ctx: Ctx, ids: readonly ObjectId[], count: number): number {
  const vs = ids.map((id) => value(ctx, id)).sort((a, b) => a - b);
  return vs.slice(0, Math.min(count, vs.length)).reduce((n, v) => n + v, 0);
}

/**
 * What one player loses to an untargeted sacrifice or discard. `entering`: a permanent of the bot's whose own enter trigger it is (Fleshbag Marauder,
 * CR 603.6a): on the battlefield by then, it is sacrificed when it is worth the least, and costs the board nothing more (its card is spent on the cast).
 */
function lossOf(ctx: Ctx, p: PlayerId, l: Loss, entering?: ObjectId): number {
  if (l.keep !== undefined) return keepLoss(ctx, p, l);
  if (l.kind === 'sacrifice') {
    const ids = battlefield(ctx, p).filter((id) => matches(ctx, id, l.filter));
    if (p !== ctx.me || entering === undefined || !matches(ctx, entering, l.filter)) return cheapest(ctx, ids, l.count);
    const vs = [...ids.map((id) => ({ v: value(ctx, id), self: false })), { v: value(ctx, entering), self: true }].sort((a, b) => a.v - b.v);
    return vs.slice(0, Math.min(l.count, vs.length)).reduce((n, x) => n + (x.self ? 0 : x.v), 0);
  }
  const cards = hand(ctx, p);
  if (p !== ctx.me) return Math.min(l.count, cards.length) * HIDDEN_CARD;
  // the card being cast is on the stack by then, not in the hand (CR 601.2a); a big creature card a reanimation spell in hand brings back is discarded for free
  const kept = cards.filter((id) => id !== ctx.casting);
  const fodder = l.kind === 'discard' ? kept.filter((id) => reanimationFodder(ctx, id)).length : 0;
  const need = Math.max(0, l.count - fodder);
  const lost = cheapest(ctx, kept.filter((id) => l.kind !== 'discard' || !reanimationFodder(ctx, id)), need);
  return l.kind === 'discard' ? lost - Math.min(l.count, kept.length) * discardPayoff(ctx) : lost;
}

/**
 * What each card the bot discards gives back through its own "whenever you discard a card" permanents (Archfiend of Ifnir's -1/-1 counter on each
 * creature its opponents control, Bone Miser's token or card; CR 603.2, 701.9a): for each such permanent, the best of its discard triggers (a card sets
 * off only the one its type matches), never below 0.
 */
/**
 * "Put a -1/-1 counter on each creature your opponents control" (Archfiend of Ifnir; CR 122.1, 704.5f): a creature it kills is worth its value, any other
 * creature a point a counter; the bot's own creatures it reaches count against it.
 */
function shrinkEach(ctx: Ctx, program: EffectProgram | undefined): number {
  let n = 0;
  for (const st of (program?.steps ?? []) as unknown as { op?: string; kind?: string; count?: unknown; on?: { ref?: string; filter?: ObjectFilter } }[]) {
    if (st.op !== 'putCounters' || st.kind !== '-1/-1' || st.on?.ref !== 'each' || typeof st.count !== 'number') continue;
    for (const id of [ctx.me, ...ctx.opps].flatMap((p) => creatures(ctx, p))) {
      if (st.on.filter && !matches(ctx, id, st.on.filter)) continue;
      const toughness = pt(ctx, id).toughness;
      const worth = toughness <= st.count ? value(ctx, id) : st.count;
      n += controller(ctx, id) === ctx.me ? -worth : worth;
    }
  }
  return n;
}

let inPayoff = false;
export function discardPayoff(ctx: Ctx): number {
  if (inPayoff) return 0; // a payoff whose own effect makes the bot discard is not counted again inside itself
  inPayoff = true;
  try { return payoffOf(ctx); } finally { inPayoff = false; }
}

function payoffOf(ctx: Ctx): number {
  let n = 0;
  for (const id of battlefield(ctx, ctx.me)) {
    let best = 0;
    for (const ab of ctx.chars(id)?.abilities ?? []) {
      const def = ab.def;
      if (def.kind !== 'triggered') continue;
      const on = def.trigger.on as readonly { ev?: string; verb?: string; actor?: string }[];
      if (!on.some((e) => e.ev === 'action' && e.verb === 'discard' && e.actor === 'you')) continue;
      const t = summarize(def.effect);
      if (t.manual || t.uses.length > 0) continue;
      best = Math.max(best, t.draws * 3 + t.tokens * (2 + t.tokenPower / Math.max(1, t.tokens)) + t.oppDamage * 0.6 * ctx.opps.length + massNet(ctx, t) + shrinkEach(ctx, def.effect));
    }
    n += best;
  }
  return n;
}

/** What one player loses when every player keeps only `l.keep` of a kind (Balance): its least valuable beyond that many, a hidden hand counted by size. */
function keepLoss(ctx: Ctx, p: PlayerId, l: Loss): number {
  const own = (q: PlayerId): ObjectId[] => l.kind === 'discard' ? hand(ctx, q).filter((id) => id !== ctx.casting) : battlefield(ctx, q).filter((id) => matches(ctx, id, l.filter));
  const keep = l.keep === 'fewest' ? Math.min(...[ctx.me, ...ctx.opps].map((q) => own(q).length)) : l.keep ?? 0;
  const ids = own(p);
  const lost = Math.max(0, ids.length - keep);
  if (lost === 0) return 0;
  if (p !== ctx.me && l.kind === 'discard') return lost * HIDDEN_CARD;
  return cheapest(ctx, ids, lost);
}

/** The net of a summary's sacrifices and discards: the opponents' losses minus the bot's own (weighed `OWN`). */
export function lossesNet(ctx: Ctx, s: Summary, entering?: ObjectId): number {
  let net = 0;
  for (const l of s.losses) {
    if (l.who !== 'opponents') net -= OWN * lossOf(ctx, ctx.me, l, entering);
    if (l.who !== 'you') for (const p of ctx.opps) net += lossOf(ctx, p, l);
  }
  return net;
}

/** Every mass effect of a summary: its sweeps and its sacrifices and discards (`entering`: see `lossOf`). */
export function massNet(ctx: Ctx, s: Summary, entering?: ObjectId): number {
  return (s.sweeps.length > 0 ? sweepsNet(ctx, s) : 0) + (s.losses.length > 0 ? lossesNet(ctx, s, entering) : 0);
}

/**
 * An effect whose sacrifices and discards take more from the bot than from its opponents and than `gain` makes up for (Liliana of the Veil's +1
 * against an empty hand: a loyalty counter is not worth the bot's best card).
 */
export function hurtsSelf(ctx: Ctx, program: EffectProgram | undefined, gain = 0): boolean {
  const s = summarize(program);
  return s.losses.length + s.sweeps.length > 0 && massNet(ctx, s) + gain < 0;
}

/**
 * What an effect is worth to the bot, in card points: its best targets, cards drawn, tokens, life, damage to the opponents and its mass effects (the
 * measure an additional cost is weighed against).
 */
export function effectWorth(ctx: Ctx, s: Summary, pickScore: (u: Summary['uses'][number]) => number | null): number {
  let n = 0;
  for (const u of s.uses) {
    const p = pickScore(u);
    if (p === null) return -Infinity;
    n += Math.max(0, p);
  }
  return n + s.draws * 3 + s.tokens * (2 + s.tokenPower / Math.max(1, s.tokens)) + s.lifeGain * 0.3 + s.oppDamage * 0.6 * ctx.opps.length + massNet(ctx, s);
}

// ---- costs ----------------------------------------------------------------------------------------------------------------------

/** The bot's permanents a sacrifice may take (never `except`, the permanent the payment is for). */
function sacrificeable(ctx: Ctx, filter: ObjectFilter | undefined, except?: ObjectId): ObjectId[] {
  return battlefield(ctx, ctx.me).filter((id) => id !== except && matches(ctx, id, filter));
}

/**
 * The least the bot gives up to pay these cost parts (CR 118.3): the least valuable permanents a sacrifice may take (enough total power for "creatures
 * with total power 12 or greater"), the least valuable cards for a discard, life at its worth now. Infinity when it can't be paid. `except`: a permanent
 * that may not pay (the one the payment keeps).
 */
export function costPartsLoss(ctx: Ctx, cost: CostDef | undefined, except?: ObjectId, x = 0): number {
  let n = 0;
  for (const p of cost?.other ?? []) {
    const part = p as { kind: string; filter?: ObjectFilter; count?: Quantity | 'any'; totalPower?: number; amount?: Quantity; self?: boolean };
    if (part.kind === 'sacrifice' && part.self !== true) {
      const ids = sacrificeable(ctx, part.filter, except);
      if (part.totalPower !== undefined) {
        // the least valuable creatures first, until their power reaches the total
        let power = 0;
        let lost = 0;
        for (const id of [...ids].sort((a, b) => value(ctx, a) - value(ctx, b))) {
          if (power >= part.totalPower) break;
          if (pt(ctx, id).power <= 0) continue;
          power += pt(ctx, id).power;
          lost += value(ctx, id);
        }
        if (power < part.totalPower) return Infinity;
        n += lost;
        continue;
      }
      const count = part.count === 'any' ? 0 : qty(part.count as Quantity | undefined, x);
      if (ids.length < count) return Infinity;
      // an opponent's creature borrowed until end of turn, its combat over, costs nothing: it goes back at the cleanup (CR 514.2)
      const free = ids.filter((id) => borrowedSpent(ctx, id));
      n += cheapest(ctx, ids.filter((id) => !free.includes(id)), Math.max(0, count - free.length));
    } else if (part.kind === 'discard') {
      const cards = hand(ctx, ctx.me).filter((id) => id !== ctx.casting);
      const count = qty(part.count as Quantity | undefined, x);
      if (cards.length < count) return Infinity;
      n += cheapest(ctx, cards, count);
    } else if (part.kind === 'payLife') {
      const amount = qty(part.amount, x);
      if (!survives(ctx, amount)) return Infinity;
      n += lifeWorth(ctx, amount);
    }
  }
  return n;
}

/**
 * An additional cost to sacrifice that can take an opponent's creature the bot has borrowed until end of turn, its combat over (rescue.ts#borrowedSpent;
 * Threaten then Village Rites): an instant cast now rather than at the end of the opponent's turn, before the creature goes back (CR 514.2).
 */
export function borrowedFeeds(ctx: Ctx, abilities: readonly AbilityDef[]): boolean {
  const { always, groups } = additionalCosts(abilities);
  return [...always, ...groups.flat()].some((c) => (c.other ?? []).some((p) => {
    const part = p as { kind: string; filter?: ObjectFilter; self?: boolean };
    return part.kind === 'sacrifice' && part.self !== true && sacrificeable(ctx, part.filter).some((id) => borrowedSpent(ctx, id));
  }));
}

/** A cost that sacrifices another creature (not only its source; CR 701.21a). */
const sacrificesOther = (c: CostDef | undefined): boolean =>
  (c?.other ?? []).some((p) => { const part = p as { kind: string; self?: boolean }; return part.kind === 'sacrifice' && part.self !== true; });

/**
 * A way for the bot to sacrifice another creature: an activated ability of its permanents (Viscera Seer, Carrion Feeder, Ashnod's Altar) or a card in
 * its hand with an additional cost to sacrifice one (Village Rites; CR 601.2b).
 */
export function sacrificeOutlet(ctx: Ctx): boolean {
  if (battlefield(ctx, ctx.me).some((id) => (ctx.chars(id)?.abilities ?? []).some(({ def: a }) => a.kind === 'activated' && sacrificesOther(a.cost)))) return true;
  return hand(ctx, ctx.me).some((id) => {
    const d = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
    const { always, groups } = additionalCosts(d?.faces[0]?.abilities ?? []);
    return [...always, ...groups.flat()].some(sacrificesOther);
  });
}

/** Life in card points: little while the bot has plenty, more as it runs low. */
export function lifeWorth(ctx: Ctx, amount: number): number {
  const left = life(ctx, ctx.me) - amount;
  return amount * (left <= 5 ? 2 : left <= 10 ? 1 : 0.5);
}

/** The additional costs of a card (CR 601.2b, 601.2f): the ones always paid, and each group the caster picks one of (`choiceGroup`). */
function additionalCosts(abilities: readonly AbilityDef[]): { always: CostDef[]; groups: CostDef[][] } {
  const always: CostDef[] = [];
  const groups = new Map<string, CostDef[]>();
  for (const a of abilities) {
    if (a.kind !== 'static') continue;
    for (const e of a.effects) {
      // an optional one ("you may sacrifice an artifact") costs nothing: the bot may leave it unpaid
      if (e.s !== 'additionalCost' || e.optional === true) continue;
      const g = (e as { choiceGroup?: string }).choiceGroup;
      if (g === undefined) always.push(e.cost);
      else groups.set(g, [...(groups.get(g) ?? []), e.cost]);
    }
  }
  return { always, groups: [...groups.values()] };
}

/**
 * CR 118.9, 701.21a: what an alternative cost of the cast `la` that sacrifices the bot's permanents takes from it (Fireblast: "You may sacrifice two
 * Mountains rather than pay ~'s mana cost"), the least valuable ones as `costPartsLoss` picks them, lands at `landKillWorth`; 0 for any other cast.
 * The lands count in full while the lands left after the sacrifice are fewer than the bot still needs (the highest mana value among the other spells
 * in its hand, at least 4), and at a quarter beyond that: late in the game a land more or less hardly matters.
 */
export function alternativeSacrificeLoss(ctx: Ctx, la: LegalAction): number {
  const alt = handAlternative(ctx, la);
  if (!alt || la.action.type !== 'cast') return 0;
  const sac = (alt.cost.other ?? []).filter((c) => c.kind === 'sacrifice' && (c as { self?: boolean }).self !== true);
  if (sac.length === 0) return 0;
  const filters = sac.map((c) => (c as { filter?: ObjectFilter }).filter);
  const landsOnly = filters.every((f) => sacrificeable(ctx, f).every((id) => ctx.chars(id)?.types.includes('Land')));
  if (!landsOnly) return costPartsLoss(ctx, { other: sac } as unknown as CostDef);
  // lands: each at what losing it sets the bot back (value.ts#landKillWorth: more while it has three or fewer), the least such ones first
  let loss = 0;
  let taken = 0;
  for (const [i, c] of sac.entries()) {
    const n = qty((c as { count?: Quantity }).count ?? 1, 0);
    const ids = sacrificeable(ctx, filters[i]).sort((a, b) => landKillWorth(ctx, a) - landKillWorth(ctx, b));
    if (ids.length < n) return Infinity;
    loss += ids.slice(0, n).reduce((m, id) => m + landKillWorth(ctx, id), 0);
    taken += n;
  }
  const self = la.action.card;
  const lands = battlefield(ctx, ctx.me).filter((id) => ctx.chars(id)?.types.includes('Land')).length;
  const need = Math.max(4, ...hand(ctx, ctx.me).filter((id) => id !== self).map((id) => { const c = ctx.chars(id); return c && !c.types.includes('Land') ? c.manaValue : 0; }));
  return lands - taken >= need ? loss / 4 : loss;
}

/** What the additional costs of a cast take from the bot at least (CR 601.2b, 601.2h); 0 when it has none, Infinity when it can't pay them. */
export function extraCostLoss(ctx: Ctx, abilities: readonly AbilityDef[]): number {
  const { always, groups } = additionalCosts(abilities);
  let n = always.reduce((m, c) => m + costPartsLoss(ctx, c), 0);
  for (const g of groups) n += Math.min(...g.map((c) => costPartsLoss(ctx, c)));
  return n;
}

/** The mana in a cost, one for each colored symbol (an X counts nothing). */
export function costMana(cost: CostDef | undefined): number {
  return (cost?.mana ?? []).reduce((n, m) => n + (m.kind === 'generic' ? m.amount : m.kind === 'variable' ? 0 : 1), 0);
}

/**
 * CR 601.2b, 601.2f: the mana a card's additional costs add to casting it: those always paid, and for each choice ("discard a card or pay {5}", Lightning
 * Axe) the mana of the option the bot would pay (cheapestExtraCost); Infinity when no option can be paid.
 */
export function extraCostMana(ctx: Ctx, abilities: readonly AbilityDef[], manaValue: number): number {
  const { always, groups } = additionalCosts(abilities);
  let n = always.reduce((m, c) => m + costMana(c), 0);
  for (const g of groups) {
    const i = cheapestOf(ctx, g, availableMana(ctx, ctx.me) - manaValue);
    if (i === undefined) return Infinity; // no option can be paid: the cast can't be finished
    n += costMana(g[i]);
  }
  return n;
}

/** The option of an additional-cost choice the bot pays (cheapestExtraCost): the least loss, a mana option beyond `room` never; undefined when none can be paid. */
function cheapestOf(ctx: Ctx, group: readonly CostDef[], room: number, enabled: (i: number) => boolean = () => true): number | undefined {
  let best: { i: number; loss: number } | undefined;
  group.forEach((c, i) => {
    if (!enabled(i)) return;
    const loss = costMana(c) > room ? Infinity : costPartsLoss(ctx, c);
    if (loss < Infinity && (best === undefined || loss < best.loss)) best = { i, loss };
  });
  return best?.i;
}

/**
 * "Choose the additional cost to pay for ~" (CR 601.2b, 118.8): the option that costs the bot least, among the enabled ones; undefined when the spell
 * on top of the stack has no such group the options line up with.
 */
export function cheapestExtraCost(ctx: Ctx, options: readonly { id: string; disabled?: string }[]): string | undefined {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return undefined;
  const o = ctx.view.objects[top];
  const face = ctx.view.defs[o?.defId ?? '']?.faces[o?.stack?.face ?? 0];
  const group = additionalCosts(face?.abilities ?? []).groups.find((g) => g.length === options.length);
  if (!group) return undefined;
  // the spell's own mana comes first (CR 601.2f, 601.2h): a mana option beyond what is left can't be paid, so it is not the cheap one
  // and a target tax (Kopala) its target may add later (CR 601.2c, 601.2f): the mana must leave room for it
  const i = cheapestOf(ctx, group, availableMana(ctx, ctx.me) - (ctx.chars(top)?.manaValue ?? 0) - largestTargetTax(ctx, top), (k) => !options[k]!.disabled);
  return i === undefined ? options.find((o) => !o.disabled)?.id : options[i]!.id;
}

// ---- a permanent's drawback -----------------------------------------------------------------------------------------------------

type Triggered = Extract<AbilityDef, { kind: 'triggered' }>;

const entersSelf = (a: Triggered): boolean => a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true);
const upkeepMine = (a: Triggered): boolean =>
  a.trigger.on.some((e) => { const r = e as { ev?: string; step?: string; whose?: string }; return r.ev === 'step' && r.step === 'upkeep' && (r.whose === undefined || r.whose === 'you'); });

/** A step that makes the bot skip its turns ("you skip your next two turns", CR 614.1b, 614.10). */
function skipsTurns(steps: readonly EffectStep[]): boolean {
  return steps.some((st) => st.op === 'effect' && st.effects.some((e) => {
    const r = e as { s?: string; replaces?: { ev?: string; whose?: { ref?: string } }; body?: { b?: string } };
    return r.s === 'replace' && r.replaces?.ev === 'beginTurn' && r.replaces.whose?.ref === 'you' && r.body?.b === 'skip';
  }));
}

/** A step that makes the controller lose the game (CR 104.3e). */
function losesGame(steps: readonly EffectStep[]): boolean {
  return steps.some((st) => (st.op as string) === 'loseGame' && ((st as { who?: { ref?: string } }).who?.ref ?? 'you') === 'you');
}

/**
 * A delayed triggered ability that makes the bot lose the game whatever happens (CR 603.7, 104.3e): "Take an extra turn after this one. At the beginning of that
 * turn's end step, you lose the game." (Final Fortune, Last Chance), "End the turn. At the beginning of your next end step, you lose the game." (Glorious End).
 * A loss the bot can pay off ("pay ... If you don't, you lose the game", the Pacts) is not one (`upkeepLoans`).
 */
export function delayedSelfLoss(steps: readonly EffectStep[]): boolean {
  return steps.some((st) => st.op === 'delay' && losesGame(st.do));
}

/** "Pay <mana>. If you don't, you lose the game." (CR 104.3e), paid by the bot: its mana; null when it asks more than mana; undefined for any other step. */
function loanCost(st: EffectStep): ManaSymbol[] | null | undefined {
  if (st.op !== 'pay' || st.who.ref !== 'you' || !losesGame(st.else ?? [])) return undefined;
  const c = st.cost;
  if ((c.other ?? []).length > 0 || c.tap === true || c.untap === true || c.loyalty !== undefined || st.times !== undefined) return null;
  return (c.mana ?? []).filter((m) => m.kind !== 'variable');
}

/**
 * "At the beginning of your next upkeep, pay ... If you don't, you lose the game." (the Pacts, CR 603.7, 104.3e): the mana of each such delayed payment
 * a program creates; null when one asks more than mana (the bot can't plan it).
 */
export function upkeepLoans(steps: readonly EffectStep[]): ManaSymbol[][] | null {
  const out: ManaSymbol[][] = [];
  for (const st of steps) {
    if (st.op !== 'delay') continue;
    const w = st.when as { step?: string; whose?: string };
    if (w.step !== 'upkeep' || (w.whose ?? 'you') !== 'you') continue;
    for (const d of st.do) {
      const l = loanCost(d);
      if (l === null) return null;
      if (l) out.push(l);
    }
  }
  return out;
}

/**
 * The "pay ... or lose the game" payments the bot already owes at its next upkeep or in this one (CR 603.7, 104.3e): the delayed triggers waiting for its
 * upkeep (`waiting`), the ones triggered and not yet on the stack, and its objects on the stack (a Pact spell, or the triggered payment), but `except`.
 * Null when one asks more than mana.
 */
export function loansDue(ctx: Ctx, except?: ObjectId, waiting = true): ManaSymbol[][] | null {
  const out: ManaSymbol[][] = [];
  const add = (steps: readonly EffectStep[]): boolean => {
    for (const st of steps) {
      const l = loanCost(st);
      if (l === null) return false;
      if (l) out.push(l);
    }
    return true;
  };
  for (const r of waiting ? ctx.state.delayedTriggers ?? [] : []) {
    if (r.controller !== ctx.me) continue;
    const w = r.when as { step?: string; whose?: string };
    if (w.step === 'upkeep' && (w.whose ?? 'you') === 'you' && !add(r.do)) return null;
  }
  for (const t of ctx.state.pendingTriggers ?? []) {
    if (t.controller === ctx.me && t.inline?.kind === 'triggered' && !add(t.inline.effect.steps)) return null;
  }
  for (const id of ctx.view.zones.stack ?? []) {
    if (id === except || controller(ctx, id) !== ctx.me) continue;
    const steps = programOf(stackAbility(ctx, id))?.steps ?? [];
    const loans = upkeepLoans(steps);
    if (loans === null || !add(steps)) return null;
    out.push(...loans);
  }
  return out;
}

/**
 * Whether a state trigger's condition holds now (CR 603.8): "there are no cards in your graveyard" and the like, counted in the bot's own graveyard,
 * hand or battlefield; undefined when the bot can't read it.
 */
function stateHolds(ctx: Ctx, cond: unknown): boolean | undefined {
  const c = cond as { cond?: string; of?: unknown; atLeast?: number } | undefined;
  if (c?.cond === 'not') { const v = stateHolds(ctx, c.of); return v === undefined ? undefined : !v; }
  if (c?.cond !== 'exists') return undefined;
  const of = c.of as { ref?: string; filter?: ObjectFilter & { isCard?: boolean } } | undefined;
  const f = of?.filter;
  if (of?.ref !== 'each' || !f) return undefined;
  const known = new Set(['zone', 'owner', 'controller', 'isCard', 'types']);
  if (!Object.keys(f).every((k) => known.has(k)) || (f.owner !== undefined && f.owner !== 'you') || (f.controller !== undefined && f.controller !== 'you')) return undefined;
  const ids = f.zone === 'graveyard' ? ctx.view.zones.graveyard[ctx.me] ?? [] : f.zone === 'hand' ? hand(ctx, ctx.me) : f.zone === undefined || f.zone === 'battlefield' ? battlefield(ctx, ctx.me) : undefined;
  if (ids === undefined) return undefined;
  const n = ids.filter((id) => !f.types || (ctx.chars(id)?.types.some((t) => f.types!.includes(t)) ?? false)).length;
  return n >= (c.atLeast ?? 1);
}

/** "Sacrifice it unless you ..." (CR 118.12): the payment the permanent's own trigger asks to keep it. */
function keepPayment(steps: readonly EffectStep[]): CostDef | undefined {
  for (const st of steps) {
    if (st.op !== 'pay' || st.who.ref !== 'you') continue;
    if ((st.else ?? []).some((e) => e.op === 'sacrifice' && e.what.ref === 'self')) return st.cost;
  }
  return undefined;
}

/**
 * The card points a permanent's own drawback costs the bot (its value as a card counts against it), or null when the bot should not cast it at all:
 *  - an upkeep trigger whose life loss the bot would not survive (CR 104.3b, 704.5a; Phyrexian Arena at 1 life);
 *  - an upkeep trigger that sacrifices another of the bot's creatures, worth more than the permanent (Demonic Taskmaster);
 *  - "when this enters, sacrifice it unless you sacrifice ..." that the bot's other permanents can't pay, or only with more than it is worth
 *    (Phyrexian Dreadnought);
 *  - "you skip your next two turns" (Eater of Days).
 */
export function drawback(ctx: Ctx, c: Chars, abilities: readonly AbilityDef[]): number | null {
  const worth = cardValue(c);
  let n = 0;
  for (const a of abilities) {
    if (a.kind !== 'triggered') continue;
    // "When there are no cards in your graveyard, you lose the game" (CR 603.8, 104.3): not while it is true now, nor when the bot can't tell
    if (losesGame(a.effect.steps) && a.trigger.on.some((e) => e.ev === 'state' && stateHolds(ctx, (e as { cond?: unknown }).cond) !== false)) return null;
    if (entersSelf(a) && losesGame(a.effect.steps)) return null;
    if (upkeepMine(a)) {
      if (!survives(ctx, effectLife(ctx, a.effect))) return null;
      // a noncreature permanent's upkeep life loss (Phyrexian Arena) comes after the opponent's next attack: not cast when that attack would leave
      // too little life for it
      if (!c.types.includes('Creature') && !affordsLife(ctx, effectLife(ctx, a.effect), 0)) return null;
      // "At the beginning of each player's upkeep, ~ deals 2 damage to that player" (Sulfuric Vortex): the bot takes it in its own next upkeep, after
      // each opponent has taken it in theirs; not cast when the bot would die of it first
      const toThem = eventPlayerLife(a.effect.steps);
      if (!survives(ctx, toThem) && (stepWhose(a) !== undefined || ctx.opps.some((p) => life(ctx, p) > toThem))) return null;
      const s = summarize(a.effect);
      for (const l of s.losses) {
        if (l.kind !== 'sacrifice' || l.who === 'opponents') continue;
        const own = lossOf(ctx, ctx.me, l);
        if (own * OWN >= worth) return null;
        n += own * OWN;
      }
    }
    // "At the beginning of each player's draw step, that player draws an additional card" (Howling Mine, Font of Mythos): not cast when the bot's next
    // draw step, its own draw included, would leave its library too thin (CR 121.4, 704.5b)
    if (drawStepMine(a) && !safeToDraw(ctx, 1 + drawsOfEventPlayer(a.effect.steps))) return null;
    if (untapMillLoses(ctx, a)) return null;
    if (entersSelf(a)) {
      if (skipsTurns(a.effect.steps)) return null;
      const keep = keepPayment(a.effect.steps);
      if (keep) {
        const loss = costPartsLoss(ctx, keep);
        if (loss === Infinity || loss * OWN >= worth) return null;
        n += loss * OWN;
      }
    }
  }
  for (const a of abilities) if (a.kind === 'static' && landTypesLostMostly(ctx, a)) return null;
  if (!c.types.includes('Creature') && abilities.length > 0 && abilities.every((a) => a.kind === 'static' && landTypesAlreadySet(ctx, a))) return null;
  for (const a of abilities) if (a.kind === 'static' && attacksLostMostly(ctx, a)) return null;
  if (!c.types.includes('Creature')) for (const a of abilities) if (a.kind === 'static' && taxesOnlyMine(ctx, c, a)) return null;
  return n;
}

/**
 * "Noncreature spells cost {1} more to cast" for every player (Thorn of Amethyst; Trinisphere's three-mana floor too; CR 601.2f): not cast when it would
 * raise the cost of another card in the bot's hand while none of the spells its opponents have shown (their nonland cards on the battlefield and in their
 * graveyards, at least two of them) would cost more: it would tax only the bot.
 */
function taxesOnlyMine(ctx: Ctx, self: Chars, a: AbilityDef): boolean {
  for (const e of (a as { effects?: readonly unknown[] }).effects ?? []) {
    const r = e as { s?: string; applies?: { caster?: string; spells?: Record<string, unknown> }; change?: { kind?: string; generic?: number } };
    if (r.s !== 'costMod' || r.applies?.caster !== 'any' || (r.change?.kind !== 'increase' && r.change?.kind !== 'floor')) continue;
    const spells = r.applies.spells ?? {};
    if (Object.keys(spells).some((k) => !['types', 'notTypes', 'stackKind', 'zone'].includes(k))) continue;
    const types = spells['types'] as readonly string[] | undefined;
    const notTypes = spells['notTypes'] as readonly string[] | undefined;
    const floor = r.change.kind === 'floor' ? r.change.generic ?? 0 : Infinity;
    const taxed = (c: Chars | null | undefined): boolean => !!c && !c.types.includes('Land') && (!types || c.types.some((t) => types.includes(t)))
      && !(notTypes ?? []).some((t) => c.types.includes(t as never)) && c.manaValue < floor;
    const mine = hand(ctx, ctx.me).map((id) => ctx.chars(id));
    const own = mine.findIndex((c) => c?.name === self.name); // the card being cast leaves the hand
    if (!mine.some((c, i) => i !== own && taxed(c))) continue;
    const seen: Chars[] = [];
    for (const p of ctx.opps) {
      for (const id of [...battlefield(ctx, p), ...(ctx.view.zones.graveyard[p] ?? [])]) {
        const c = ctx.chars(id);
        if (c && !c.types.includes('Land') && ctx.view.objects[id]?.kind === 'card') seen.push(c);
      }
    }
    if (seen.length >= 2 && !seen.some(taxed)) return true;
  }
  return false;
}

/**
 * "Creatures without flying can't attack" (Moat), "Creatures with power greater than the number of cards in your hand can't attack" (Ensnaring Bridge),
 * "Creatures can't attack" (Peacekeeper) (CR 508.1c): not cast when the creature power it stops on the bot's side is more than on all its opponents'
 * together. The hand size counted is the bot's hand once the card has left it.
 */
function attacksLostMostly(ctx: Ctx, a: AbilityDef): boolean {
  for (const e of (a as { effects?: readonly unknown[] }).effects ?? []) {
    const r = e as { s?: string; mode?: string; action?: string; max?: number; subject?: { ref?: string; filter?: ObjectFilter } };
    if (r.s !== 'restrict' || r.mode !== 'cant' || r.action !== 'attack' || r.max !== undefined || r.subject?.ref !== 'each') continue;
    let f = r.subject.filter;
    if (!f?.types?.includes('Creature') || f.controller !== undefined) continue;
    const pw = f.power as { op?: string; value?: unknown } | undefined;
    if (pw && typeof pw.value !== 'number') {
      const q = pw.value as { q?: string; zone?: string; of?: { ref?: string } };
      if (q.q !== 'zoneSize' || q.zone !== 'hand' || q.of?.ref !== 'you') continue;
      f = { ...f, power: { ...pw, value: Math.max(0, hand(ctx, ctx.me).length - 1) } as never };
    }
    const stopped = (p: PlayerId): number => creatures(ctx, p).filter((id) => matches(ctx, id, f)).reduce((n, id) => n + Math.max(0, pt(ctx, id).power), 0);
    const mine = stopped(ctx.me);
    if (mine > 0 && mine > ctx.opps.reduce((n, p) => n + stopped(p), 0)) return true;
  }
  return false;
}

const stepWhose = (a: Triggered): string | undefined => (a.trigger.on.find((e) => (e as { ev?: string }).ev === 'step') as { whose?: string } | undefined)?.whose;

const drawStepMine = (a: Triggered): boolean =>
  a.trigger.on.some((e) => { const r = e as { ev?: string; step?: string; whose?: string }; return r.ev === 'step' && r.step === 'draw' && (r.whose === undefined || r.whose === 'you'); });

/**
 * "Whenever a permanent becomes untapped, that permanent's controller mills a card" (Mesmeric Orb; CR 701.17a, 502.3): every player mills for their own
 * permanents as they untap, the bot as well. Not cast unless each opponent's library runs out no later than the bot's (CR 121.4, 704.5b): a library's
 * size over the cards milled each turn, one per land and per creature with power (the permanents that tap). An opponent's untap step comes first after
 * the bot's turn, so a tie is theirs to lose.
 */
function untapMillLoses(ctx: Ctx, a: Triggered): boolean {
  const untaps = a.trigger.on.some((e) => { const r = e as { ev?: string; what?: string; object?: { controller?: unknown } }; return r.ev === 'becomes' && r.what === 'untapped' && r.object?.controller === undefined; });
  if (!untaps) return false;
  let each = 0;
  for (const st of a.effect.steps) {
    const who = (st as { who?: { ref?: string; object?: { ref?: string } } }).who;
    if (st.op === 'mill' && who?.ref === 'controllerOf' && who.object?.ref === 'event') each += qty(st.count, 0);
  }
  if (each <= 0) return false;
  const turnsLeft = (p: PlayerId): number => {
    const tappers = battlefield(ctx, p).filter((id) => isType(ctx, id, 'Land') || (isType(ctx, id, 'Creature') && pt(ctx, id).power > 0)).length;
    return libraryCount(ctx, p) / (each * Math.max(1, tappers));
  };
  const mine = turnsLeft(ctx.me);
  return ctx.opps.some((p) => turnsLeft(p) > mine);
}

const isEventPlayer = (who: unknown): boolean => { const r = who as { ref?: string; role?: string } | undefined; return r?.ref === 'event' && r.role === 'player'; };

/** Fixed life "that player" (the player whose step it is) loses to the steps: damage or life loss (CR 120.3a, 119.3). */
function eventPlayerLife(steps: readonly EffectStep[]): number {
  let n = 0;
  for (const st of steps) {
    if (st.op === 'loseLife' && isEventPlayer(st.who)) n += qty(st.amount, 0);
    else if (st.op === 'damage' && isEventPlayer(st.to) && st.divided === undefined) n += qty(st.amount, 0);
  }
  return n;
}

/** Cards "that player" (the player whose step it is) draws to the steps (CR 121.1). */
function drawsOfEventPlayer(steps: readonly EffectStep[]): number {
  let n = 0;
  for (const st of steps) if (st.op === 'draw' && (isEventPlayer(st.who) || (st.who as { ref?: string } | undefined)?.ref === 'you')) n += qty(st.count, 0);
  return n;
}

/**
 * "Nonbasic lands are Mountains" (Blood Moon, CR 305.7, 613.1d): a land type change for every land of a kind. Not cast when it changes more of the
 * bot's own lands than all its opponents' together: it takes the bot's colors, not theirs.
 */
function landTypesLostMostly(ctx: Ctx, a: AbilityDef): boolean {
  for (const e of (a as { effects?: readonly unknown[] }).effects ?? []) {
    const r = e as { s?: string; affects?: { ref?: string; filter?: ObjectFilter }; mods?: readonly { layer?: number; subtypes?: { set?: unknown } }[] };
    if (r.s !== 'continuous' || r.affects?.ref !== 'each' || !r.affects.filter?.types?.includes('Land')) continue;
    if (!r.mods?.some((m) => m.layer === 4 && m.subtypes?.set !== undefined)) continue;
    const f = r.affects.filter;
    const changed = (id: ObjectId): boolean => {
      const c = ctx.chars(id);
      if (!c?.types.includes('Land') || !matches(ctx, id, f)) return false;
      return !(f.notSupertypes ?? []).some((t) => c.supertypes.includes(t as never)) && (f.supertypes ?? []).every((t) => c.supertypes.includes(t as never));
    };
    const count = (p: PlayerId): number => battlefield(ctx, p).filter(changed).length;
    const mine = count(ctx.me);
    if (mine > 0 && mine > ctx.opps.reduce((n, p) => n + count(p), 0)) return true;
  }
  return false;
}

/**
 * A land type change for every land of a kind (Blood Moon, Magus of the Moon: "Nonbasic lands are Mountains", CR 305.7, 613.1d) that another permanent the
 * bot controls already makes: a second copy changes no land, so a noncreature permanent with nothing else is kept in hand.
 */
function landTypesAlreadySet(ctx: Ctx, a: AbilityDef): boolean {
  const sets = (d: AbilityDef): string[] => ((d as { effects?: readonly unknown[] }).effects ?? []).filter((e) => {
    const r = e as { s?: string; affects?: { ref?: string; filter?: ObjectFilter }; mods?: readonly { layer?: number; subtypes?: { set?: unknown } }[] };
    return r.s === 'continuous' && r.affects?.ref === 'each' && r.affects.filter?.types?.includes('Land') === true && r.mods?.some((m) => m.layer === 4 && m.subtypes?.set !== undefined) === true;
  }).map((e) => JSON.stringify(e));
  const mine = sets(a);
  if (mine.length === 0) return false;
  const made = new Set(battlefield(ctx, ctx.me).flatMap((id) => (ctx.chars(id)?.abilities ?? []).filter(({ def }) => def.kind === 'static').flatMap(({ def }) => sets(def))));
  return mine.every((e) => made.has(e));
}

// ---- while something resolves ----------------------------------------------------------------------------------------------------

export function firstStep<T extends EffectStep['op']>(steps: readonly EffectStep[], op: T, ok: (st: Extract<EffectStep, { op: T }>) => boolean = () => true): Extract<EffectStep, { op: T }> | undefined {
  for (const st of steps) {
    if (st.op === op && ok(st as Extract<EffectStep, { op: T }>)) return st as Extract<EffectStep, { op: T }>;
    const o = st as unknown as Record<string, unknown>;
    for (const k of ['then', 'else', 'do', 'otherwise']) {
      if (!Array.isArray(o[k])) continue;
      const f = firstStep(o[k] as EffectStep[], op, ok);
      if (f) return f;
    }
  }
  return undefined;
}

/** The permanent or card a stack object came from (a triggered ability's source, CR 113.7a), or the spell itself. */
function sourceOf(ctx: Ctx, top: ObjectId): ObjectId {
  return (ctx.view.objects[top]?.stack as { sourceId?: ObjectId } | undefined)?.sourceId ?? top;
}

/**
 * The energy the bot's own permanents ask for to stay ("At the beginning of your first main phase, sacrifice this enchantment unless you pay {E}.",
 * Static Prison; CR 107.14, 118.12): kept back from other energy payments while the permanent still holds something.
 */
export function energyUpkeep(ctx: Ctx): number {
  let n = 0;
  for (const id of battlefield(ctx, ctx.me)) {
    if (holdsNothing(ctx, id)) continue;
    for (const a of ctx.chars(id)?.abilities ?? []) {
      if (a.def.kind !== 'triggered' || !a.def.trigger.on.every((e) => e.ev === 'step')) continue;
      const pay = a.def.effect.steps.length === 1 ? a.def.effect.steps[0]! : undefined;
      if (pay?.op !== 'pay' || !(pay.else ?? []).some((e) => e.op === 'sacrifice' && e.what.ref === 'self') || (pay.cost.mana ?? []).length > 0) continue;
      const parts = pay.cost.other ?? [];
      if (parts.length === 0 || !parts.every((x) => x.kind === 'payEnergy')) continue;
      n += parts.reduce((k, x) => k + (x.kind === 'payEnergy' ? qty(x.amount) : 0), 0);
    }
  }
  return n;
}

/**
 * "Pay ...?" while the resolving object asks it (CR 118.12): false when the bot should not pay. Never life it would not survive, nor, for another
 * player's object, life it can't spare (Dash Hopes at 5 life); a payment that keeps the bot's own permanent ("sacrifice it unless you sacrifice
 * creatures with total power 12", Phyrexian Dreadnought) only with other permanents, worth less than the one it keeps. Undefined: no such payment.
 */
export function payWorthIt(ctx: Ctx): boolean | undefined {
  const top = stackTop(ctx);
  if (top === null) return undefined;
  const program = programOf(stackAbility(ctx, top));
  const pay = firstStep(program?.steps ?? [], 'pay');
  if (!pay) return undefined;
  const mine = controller(ctx, top) === ctx.me;
  const source = sourceOf(ctx, top);
  const times = payTimes(ctx, pay, source);
  const lifeCost = (pay.cost.other ?? []).reduce((n, p) => n + (p.kind === 'payLife' ? qty(p.amount) : 0), 0) * times;
  if (lifeCost > 0 && (!survives(ctx, lifeCost) || (!mine && !affordsLife(ctx, lifeCost, 0)))) return false;
  // "you may pay 2 life. If you do, draw a card" (Call of the Ring): not a draw that empties the bot's library, which loses at its next draw (CR 121.4, 704.5b)
  if (mine && (pay.who as { ref?: string } | undefined)?.ref === 'you' && !safeToDraw(ctx, drawsOfEventPlayer(pay.then ?? []) * times)) return false;
  // "pay 4 life or put the card on top of your library" (Sylvan Library): the card comes back, so the life only for a card worth more than it
  const kept = mine && lifeCost > 0 ? cardPaidFor(ctx, pay) : undefined;
  if (kept !== undefined) return affordsLife(ctx, lifeCost, 0) && cardValue(kept) > lifeLoss(ctx, lifeCost);
  if (!mine && lifeCost === 0 && taxLeavesHandStuck(ctx, pay)) return false;
  const mana = (pay.cost.mana ?? []).filter((m) => m.kind !== 'variable');
  // a "pay or lose the game" the bot owes in this upkeep comes first (CR 104.3e): no other payment that leaves too little mana for it
  if (mine && mana.length > 0 && loanCost(pay) === undefined) {
    const loans = loansDue(ctx, top, false)?.flat() ?? []; // a payment still waiting is made from mana that untaps first (CR 502.3)
    const units = manaUnits(ctx);
    if (loans.length > 0 && payable(units, loans) && !payable(units, [...loans, ...Array.from({ length: times }, () => mana).flat()])) return false;
  }
  const keeps = (pay.else ?? []).some((e) => e.op === 'sacrifice' && e.what.ref === 'self');
  // energy paid for anything else ("you may pay {E}{E}{E}", Guide of Souls) leaves what Static Prison needs next main phase (CR 107.14)
  const energyCost = (pay.cost.other ?? []).reduce((n, p) => n + (p.kind === 'payEnergy' ? qty(p.amount) : 0), 0) * times;
  if (mine && !keeps && energyCost > 0 && (ctx.view.players.find((p) => p.id === ctx.me)?.counters?.['energy'] ?? 0) - energyCost < energyUpkeep(ctx)) return false;
  if (!keeps || !mine) return undefined;
  if (holdsNothing(ctx, source)) return false;
  const parts = costPartsLoss(ctx, pay.cost, source);
  if (parts === Infinity) return false;
  // CR 702.24a: a cumulative upkeep is its cost once per age counter; the mana it takes is mana the bot can't spend this turn
  const manaCount = mana.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : 1), 0) * times;
  const keep = value(ctx, source) + shieldWorth(ctx, source);
  // a cumulative upkeep that grows past the bot's best spell in hand (Mystic Remora at four age counters, Hill Giant left uncast): not worth the turn
  const stuck = pay.times !== undefined && manaCount >= 2 ? strandedSpell(ctx, manaCount) : undefined;
  if (stuck !== undefined && keep < cardValue(stuck) / 2) return false;
  return parts * times + manaCount * MANA_WORTH < keep;
}

/**
 * The life a permanent's "Prevent all damage that would be dealt to you" keeps for the bot (CR 615.1; Glacial Chasm): the damage the opponents'
 * creatures could deal it on their next attack, in card points. 0 for any other permanent.
 */
function shieldWorth(ctx: Ctx, id: ObjectId): number {
  const shields = (ctx.chars(id)?.abilities ?? []).some(({ def: a }) => a.kind === 'static' && a.effects.some((e) => {
    const r = e as { s?: string; replaces?: { ev?: string; recipient?: { player?: string } }; body?: { b?: string; amount?: unknown } };
    return r.s === 'replace' && r.replaces?.ev === 'damage' && r.replaces.recipient?.player === 'you' && r.body?.b === 'prevent' && r.body.amount === 'all';
  }));
  if (!shields) return 0;
  const power = Math.max(0, ...ctx.opps.map((p) => battlefield(ctx, p).filter((x) => ctx.chars(x)?.types.includes('Creature')).reduce((n, x) => n + Math.max(0, pt(ctx, x).power), 0)));
  return power > 0 ? lifeWorth(ctx, power) : 0;
}

/**
 * The costliest permanent or sorcery in the bot's hand it could cast with its mana now but not after spending `spent` of it on a payment (CR 118.12).
 * Undefined when the payment leaves every such card castable.
 */
function strandedSpell(ctx: Ctx, spent: number): Chars | undefined {
  const now = availableMana(ctx, ctx.me);
  const wanted = hand(ctx, ctx.me).map((h) => ctx.chars(h)).filter((c): c is Chars => !!c && !c.types.includes('Land') && !c.types.includes('Instant') && c.manaValue > 0 && c.manaValue <= now);
  if (wanted.length === 0) return undefined;
  const best = wanted.reduce((a, b) => (b.manaValue > a.manaValue ? b : a));
  return now - spent < best.manaValue ? best : undefined;
}

/**
 * A noncreature permanent whose use is the card it exiled "until ~ leaves the battlefield" (CR 610.3; Static Prison), now holding nothing: that card
 * already left exile (put into a graveyard by a processor, or the exile never happened). Keeping it is worth nothing.
 */
function holdsNothing(ctx: Ctx, source: ObjectId): boolean {
  const c = ctx.chars(source);
  if (!c || c.types.includes('Creature') || c.types.includes('Land')) return false;
  const holder = c.abilities.some((a) => /"until":\{"d":"until","event":\{"ev":"zoneChange","subject":\{"self":true\},"from":"battlefield"\}/.test(JSON.stringify(a.def)));
  if (!holder) return false;
  return !(ctx.view.untilMoves ?? []).some((u) => u.source.id === source && u.objects.some((x) => ctx.view.objects[x.object.id]?.zone === x.object.zone));
}

/**
 * The card in the bot's hand a payment keeps there, when not paying only puts it back on top of its library (CR 118.12; Sylvan Library): the card the
 * question names ("pay 4 life (for Plains)?", effects/handlers/pay.ts). Undefined for any other payment.
 */
function cardPaidFor(ctx: Ctx, pay: Extract<EffectStep, { op: 'pay' }>): Chars | undefined {
  const back = pay.else ?? [];
  if (back.length !== 1 || back[0]!.op !== 'move' || (back[0] as { to?: { zone?: string } }).to?.zone !== 'library') return undefined;
  const name = /\(for ([^)]+)\)\?/.exec(ctx.decision.prompt)?.[1];
  const id = name === undefined ? undefined : hand(ctx, ctx.me).find((h) => ctx.chars(h)?.name === name);
  return id === undefined ? undefined : ctx.chars(id) ?? undefined;
}

/** Card points of one mana spent on a payment instead of on the bot's turn. */
const MANA_WORTH = 0.5;

/** How many times a pay step pays its cost (`times`, CR 702.24a: the age counters on the permanent for cumulative upkeep); 1 when it has none. */
function payTimes(ctx: Ctx, pay: Extract<EffectStep, { op: 'pay' }>, source: ObjectId): number {
  const t = pay.times as { q?: string; on?: { ref?: string }; kind?: string } | number | undefined;
  if (t === undefined) return 1;
  if (typeof t === 'object' && t.q === 'counters' && t.on?.ref === 'self' && t.kind) return Math.max(0, ctx.view.objects[source]?.counters[t.kind] ?? 0);
  return Math.max(0, qty(t as Quantity));
}

/**
 * Another player's "that player may pay {2}. If they don't, you create a Treasure token" (Smothering Tithe, CR 118.12): declined when the mana it takes
 * leaves the bot unable to cast the costliest permanent or sorcery in its hand that it could cast now; a token for the opponent costs less than a turn
 * with the hand stuck.
 */
function taxLeavesHandStuck(ctx: Ctx, pay: Extract<EffectStep, { op: 'pay' }>): boolean {
  const els = pay.else ?? [];
  if (els.length === 0 || !els.every((e) => e.op === 'createToken')) return false;
  if ((pay.cost.other ?? []).length > 0 || pay.cost.tap === true) return false;
  const cost = (pay.cost.mana ?? []).reduce((n, m) => n + (m.kind === 'generic' ? m.amount : 1), 0);
  if (cost <= 0) return false;
  const now = availableMana(ctx, ctx.me);
  const wanted = hand(ctx, ctx.me).map((id) => ctx.chars(id)).filter((c): c is Chars => !!c && !c.types.includes('Land') && !c.types.includes('Instant') && c.manaValue > 0 && c.manaValue <= now);
  if (wanted.length === 0) return false;
  return now - cost < Math.max(...wanted.map((c) => c.manaValue));
}

/** The permanent a "sacrifice ... to pay for ~'s effect" must not take: the one the payment keeps (undefined when there is none). */
export function keptByPayment(ctx: Ctx): ObjectId | undefined {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return undefined;
  const pay = firstStep(programOf(stackAbility(ctx, top))?.steps ?? [], 'pay');
  return pay && (pay.else ?? []).some((e) => e.op === 'sacrifice' && e.what.ref === 'self') ? sourceOf(ctx, top) : undefined;
}

/**
 * "Any player may have ~ deal 5 damage to them", "any opponent may sacrifice a creature" (CR 608.2d, 101.4): whether the bot takes the punishment.
 * Never for its own spell or ability (declining lets its own effect happen); for another player's, never life it would not survive or can't spare
 * (`affordsLife`) or that leaves it within reach of a burn spell the opponent has shown (`burnReach`), and a sacrifice only of a creature worth little (a token-sized one), unless the source's power would kill the bot. Undefined: the
 * resolving object asks no such question.
 */
export function punishment(ctx: Ctx): boolean | undefined {
  const top = stackTop(ctx);
  if (top === null) return undefined;
  const may = firstStep(programOf(stackAbility(ctx, top))?.steps ?? [], 'may', (st) => (st as { anyOne?: boolean }).anyOne === true);
  if (!may) return undefined;
  const iterating = (r: unknown): boolean => (r as { ref?: string } | undefined)?.ref === 'iterating';
  let lifeLost = 0;
  let sacrifice: ObjectFilter | undefined;
  let sacrifices = false;
  for (const st of may.do) {
    if (st.op === 'damage' && iterating(st.to)) lifeLost += qty(st.amount);
    else if (st.op === 'loseLife' && iterating(st.who)) lifeLost += qty(st.amount);
    else if (st.op === 'sacrificeChoice' && iterating(st.who)) { sacrifices = true; sacrifice = st.filter; }
  }
  if (lifeLost === 0 && !sacrifices) return undefined;
  if (controller(ctx, top) === ctx.me) return false;
  // what happens when nobody takes it is aimed at the bot and helps it ("target player draws three cards" with the bot as that player)
  if (stackSummary(ctx, top).uses.some((u) => u.polarity === 'help' && chosenTargets(ctx, top, u.spec.id).some((t) => t.kind === 'player' && t.id === ctx.me))) return false;
  if (lifeLost > 0 && !affordsLife(ctx, lifeLost, 0)) return false;
  // nor life that leaves it within one burn spell the opponent has already cast (Browbeat at 7 life against Lightning Bolts: 2 left)
  if (lifeLost > 0 && life(ctx, ctx.me) - lifeLost <= burnReach(ctx)) return false;
  if (sacrifices) {
    const ids = sacrificeable(ctx, sacrifice);
    if (ids.length === 0) return true;
    const src = sourceOf(ctx, top);
    const threat = ctx.view.objects[src]?.zone === 'battlefield' ? pt(ctx, src).power : 0;
    if (threat >= life(ctx, ctx.me)) return true;
    return cheapest(ctx, ids, 1) <= 4;
  }
  return true;
}

/**
 * The bot's own "choose a land of each basic land type, then destroy those lands" (CR 608.2d): the objects chosen are destroyed, exiled, sacrificed or
 * returned to their owners' hands by the resolving object, so the choice is a harmful one (the opponent's best, not the bot's). Likewise the card of a
 * revealed hand its player then discards (Thoughtseize: the opponent's best card).
 */
export function choiceIsHarmful(ctx: Ctx): boolean {
  const top = stackTop(ctx);
  if (top === null) return false;
  const steps = programOf(stackAbility(ctx, top))?.steps ?? [];
  const chosen = new Set<string>();
  const among = new Set<string>();
  const lands = new Set<string>(); // choices of lands only: one returned to its owner's hand costs a land drop (CR 305.2; the bounce lands' "return a land you control")
  const collect = (ss: readonly EffectStep[]): void => {
    for (const st of ss) {
      // only a choice among permanents (a card chosen from a graveyard to return is a gain, not a harm)
      const c = st as { op: string; as?: string; from?: { ref?: string; filter?: ObjectFilter } };
      const z = c.from?.filter?.zone;
      // "exile a permanent you control or a card from your hand or graveyard" (Lich's Mastery): several zones, the battlefield among them
      const permanents = z === undefined || z === 'battlefield' || (Array.isArray(z) && z.includes('battlefield'));
      // a card among those an earlier step named, a revealed hand (Thoughtseize, Duress): harmful only when its player discards it (CR 701.9a)
      if (c.op === 'chooseObjects' && typeof c.as === 'string' && c.from?.ref === 'each' && (c.from.filter?.is as { ref?: string } | undefined)?.ref === 'bound') among.add(c.as);
      if (c.op === 'chooseObjects' && typeof c.as === 'string' && c.from?.ref === 'each' && permanents) {
        chosen.add(c.as);
        const types = c.from.filter?.types;
        if (types !== undefined && types.length === 1 && types[0] === 'Land') lands.add(c.as);
      }
      const o = st as unknown as Record<string, unknown>;
      for (const k of ['then', 'else', 'do', 'otherwise']) if (Array.isArray(o[k])) collect(o[k] as EffectStep[]);
    }
  };
  collect(steps);
  if (chosen.size === 0 && among.size === 0) return false;
  const bound = (r: unknown, also: ReadonlySet<string> = chosen): boolean => { const b = r as { ref?: string; name?: string } | undefined; return b?.ref === 'bound' && (chosen.has(b.name ?? '') || also.has(b.name ?? '')); };
  const harms = (st: EffectStep): boolean =>
    ((st.op === 'destroy' || st.op === 'sacrifice') && bound(st.what)) ||
    (st.op === 'discard' && bound((st as { filter?: { is?: unknown } }).filter?.is, among)) ||
    (st.op === 'move' && bound(st.what) && st.to.zone !== 'battlefield' && (st.to.zone !== 'hand' || lands.has((st.what as { name?: string }).name ?? ''))) ||
    (st.op === 'damage' && bound(st.to));
  return firstStep(steps, 'destroy', harms) !== undefined || firstStep(steps, 'sacrifice', harms) !== undefined
    || firstStep(steps, 'move', harms) !== undefined || firstStep(steps, 'damage', harms) !== undefined || firstStep(steps, 'discard', harms) !== undefined;
}

/**
 * "~: choose an option" of the bot's own resolving object ("Destroy all lands or all creatures", CR 608.2d): the option whose branch is worth most
 * to it (its sweeps and losses, `massNet`); undefined when the options are not such branches.
 */
export function bestBranch(ctx: Ctx, options: readonly { id: string; label: string; disabled?: string }[]): string | undefined {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return undefined;
  const program = programOf(stackAbility(ctx, top));
  const choice = firstStep(program?.steps ?? [], 'chooseValue', (st) => (st as { what?: string }).what === 'option');
  const link = (choice as { link?: string } | undefined)?.link;
  if (!program || link === undefined) return undefined;
  const s = summarize(program);
  const worth = (label: string): number | undefined => {
    const ws = s.sweeps.filter((w) => w.choice === `${link}=${label}`);
    if (ws.length === 0) return undefined;
    return sweepsNet(ctx, { ...s, sweeps: [...s.sweeps.filter((w) => w.choice === undefined), ...ws] });
  };
  let best: { id: string; n: number } | undefined;
  for (const o of options) {
    if (o.disabled) continue;
    const n = worth(o.label);
    if (n === undefined) return undefined;
    if (best === undefined || n > best.n) best = { id: o.id, n };
  }
  return best?.id;
}
