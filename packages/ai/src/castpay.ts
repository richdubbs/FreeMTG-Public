/**
 * Spells that pay off a "whenever you cast" trigger of the bot's own permanents (CR 603.2): damage to each opponent (Guttersnipe, Firebrand Archer) and a
 * pump to an attacking creature (prowess, CR 702.108a; Kiln Fiend). In the bot's own main phase or its combat after blockers are declared, the cheap
 * noncreature spells it can afford are counted with what their triggers add: the damage to each opponent, the pumps to its unblocked attackers that are
 * still to deal combat damage (CR 510.1), and the spells' own burn at a player. When that, with the unblocked attackers' combat damage, reaches an
 * opponent's life, those spells are cast now. In combat, an instant otherwise held for the opponent's turn is cast while a pump it triggers adds damage
 * from an unblocked attacker, as long as the mana the bot's other instants need is still left.
 */
import { hasKeyword, type AbilityDef, type ManaSymbol, type ObjectId } from '@openmtg/engine';
import { battlefield, hand, isMyTurn, life, pt, type Ctx } from './context';
import { fight, fighter } from './fight';
import { programOf, summarize } from './intent';
import { spellAbilityOf } from './source';
import { manaUnits, paidFrom, type Unit } from './mana';
import { costOf, toPlayer } from './storm';
import { isMain, type Window } from './windows';

/** Above any ordinary play (a land, 1000, still goes first: its mana pays too), below a play that wins at once (LETHAL). */
const PIECE = 600;

type Score = (id: ObjectId, w: Window) => number;
interface SpellFilter { types?: string[]; notTypes?: string[] }
interface Payoff { source: ObjectId; filter: SpellFilter; damage: number; pump: number; tough: number }
interface Plan { pieces: Set<ObjectId>; lethal: boolean }

const plans = new WeakMap<object, Plan | null>();

/** The score for casting `card` from the hand when a cast trigger changes it, else undefined. */
export function castPayScore(ctx: Ctx, card: ObjectId, w: Window, score: Score, base: number): number | undefined {
  if (!isMyTurn(ctx) || (!isMain(w) && w !== 'myCombat') || ctx.view.objects[card]?.zone !== 'hand') return undefined;
  let plan = plans.get(ctx.state);
  if (plan === undefined) { plan = planOf(ctx, w, score); plans.set(ctx.state, plan); }
  if (!plan || !plan.pieces.has(card)) return undefined;
  if (plan.lethal) return PIECE + (base > 0 ? 1 : 0);
  return base > 0 ? undefined : score(card, 'oppEnd');
}

/** The bot's permanents' "whenever you cast" triggers that hurt each opponent or pump their source, with no condition beyond the spell's types. */
function payoffs(ctx: Ctx): Payoff[] {
  const out: Payoff[] = [];
  for (const id of battlefield(ctx, ctx.me)) {
    for (const ab of ctx.chars(id)?.abilities ?? []) {
      const a = ab.def as AbilityDef;
      if (a.kind !== 'triggered' || (a as { interveningIf?: unknown }).interveningIf !== undefined || (a as { optional?: boolean }).optional === true) continue;
      const on = a.trigger.on as readonly { ev: string; player?: string; spell?: Record<string, unknown> }[];
      const cast = on.find((e) => e.ev === 'cast' && e.player === 'you');
      if (!cast) continue;
      const filter = (cast.spell ?? {}) as SpellFilter & Record<string, unknown>;
      if (Object.keys(filter).some((k) => k !== 'types' && k !== 'notTypes')) continue; // a color, a mana value: not read here
      const s = summarize(a.effect);
      if (s.uses.length > 0 || s.manual) continue; // a target to choose, text to resolve by hand
      const pump = s.selfPump?.power ?? 0;
      if (s.oppDamage > 0 || pump > 0) out.push({ source: id, filter, damage: s.oppDamage, pump, tough: s.selfPump?.toughness ?? 0 });
    }
  }
  return out;
}

function fits(types: readonly string[], f: SpellFilter): boolean {
  if (f.types && f.types.length > 0 && !types.some((t) => f.types!.includes(t))) return false;
  return !(f.notTypes ?? []).some((t) => types.includes(t));
}

/** Combat damage still to come from the bot's unblocked attackers, per player attacked, and the attackers among them (CR 509.1h, 510.1). */
function unblocked(ctx: Ctx, w: Window): { by: Map<string, number>; at: Map<ObjectId, string> } {
  const by = new Map<string, number>();
  const at = new Map<ObjectId, string>();
  const combat = ctx.view.combat;
  if (w !== 'myCombat' || !combat || (combat.damageSteps ?? 0) > 0) return { by, at };
  for (const a of combat.attackers) {
    if (a.blockedBy.length > 0 || (a as { blocked?: boolean }).blocked === true) continue;
    const d = a.defender;
    if (d === null || !ctx.view.players.some((p) => p.id === d)) continue; // a planeswalker or battle: its damage is not life
    by.set(d, (by.get(d) ?? 0) + Math.max(0, pt(ctx, a.id).power));
    at.set(a.id, d);
  }
  return { by, at };
}

function planOf(ctx: Ctx, w: Window, score: Score): Plan | null {
  const pays = payoffs(ctx);
  if (pays.length === 0) return null;
  const combat = w === 'myCombat';
  const { by, at } = unblocked(ctx, w);
  const opponents = ctx.view.players.filter((p) => p.id !== ctx.me && !p.hasLost);
  if (opponents.length === 0) return null;
  // what one spell adds, to each opponent: its triggers' damage, the pumps of unblocked attackers, its own burn at a player
  const gain = (id: ObjectId, types: readonly string[], o: string): number => {
    let n = toPlayer(ctx, id)?.hurt ?? 0;
    for (const p of pays) {
      if (!fits(types, p.filter)) continue;
      n += p.damage + (at.get(p.source) === o ? p.pump : 0);
    }
    return n;
  };
  const cards = hand(ctx, ctx.me).map((id) => ({ id, c: ctx.chars(id), cost: costOf(ctx, id) })).filter((x) => {
    if (!x.c || !x.cost || x.c.types.includes('Land') || x.c.types.includes('Creature')) return false;
    if (combat && !x.c.types.includes('Instant') && !hasKeyword(x.c, 'flash')) return false;
    return pays.some((p) => fits(x.c!.types, p.filter));
  }).sort((a, b) => a.c!.manaValue - b.c!.manaValue);
  if (cards.length === 0) return null;
  // the kill: the cheapest spells first while the mana lasts
  for (const o of opponents) {
    let units: Unit[] = manaUnits(ctx);
    const cast = new Set<ObjectId>();
    let total = by.get(o.id) ?? 0;
    for (const x of cards) {
      const g = gain(x.id, x.c!.types, o.id);
      if (g <= 0) continue;
      const rest = paidFrom(units, x.cost!);
      if (!rest) continue;
      units = rest;
      cast.add(x.id);
      total += g;
    }
    if (cast.size > 0 && total >= o.life && life(ctx, o.id) > 0) return { pieces: cast, lethal: true };
  }
  if (!combat) return null;
  const won = blockedWins(ctx, pays, cards);
  if (won) return { pieces: won, lethal: false };
  // no kill: an instant held for later that adds damage from an unblocked attacker now, leaving the mana the other instants in hand need
  const instants = hand(ctx, ctx.me).filter((id) => { const c = ctx.chars(id); return !!c && (c.types.includes('Instant') || hasKeyword(c, 'flash')) && !!costOf(ctx, id); });
  const pieces = new Set<ObjectId>();
  for (const x of cards) {
    if (!pays.some((p) => p.pump > 0 && at.has(p.source) && fits(x.c!.types, p.filter))) continue;
    if (score(x.id, 'oppEnd') <= 0) continue;
    let units: Unit[] | null = paidFrom(manaUnits(ctx), x.cost!);
    for (const id of instants) if (id !== x.id && units) units = paidFrom(units, costOf(ctx, id)!);
    if (units) pieces.add(x.id);
  }
  return pieces.size > 0 ? { pieces, lethal: false } : null;
}

/** A target-free instant or flash spell, or one with a choice made by hand: what a spell cast only for its cast triggers can be. */
function targetFree(ctx: Ctx, id: ObjectId): boolean {
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  const ab = def ? spellAbilityOf(def, 0) : undefined;
  if (!ab || ab.kind === 'manual') return false;
  const s = summarize(programOf(ab));
  return s.uses.length === 0 && !s.manual;
}

/**
 * The bot's own "whenever you cast" pumps on creature `id` (prowess, Kiln Fiend; CR 702.108a) from the target-free noncreature instants and flash
 * spells in its hand (Opt) that `units` pay for, cheapest first: the total boost, or null when there is none. The attack judge counts it (attack.ts).
 */
export function heldCastPump(ctx: Ctx, id: ObjectId, units: readonly Unit[]): { power: number; toughness: number } | null {
  const pays = payoffs(ctx).filter((p) => p.source === id && p.pump > 0);
  if (pays.length === 0) return null;
  let left: Unit[] | null = [...units];
  let power = 0, toughness = 0;
  for (const x of hand(ctx, ctx.me).map((h) => ({ h, c: ctx.chars(h), cost: costOf(ctx, h) })).sort((a, b) => (a.c?.manaValue ?? 0) - (b.c?.manaValue ?? 0))) {
    if (!x.c || !x.cost || x.c.types.includes('Land') || x.c.types.includes('Creature')) continue;
    if (!x.c.types.includes('Instant') && !hasKeyword(x.c, 'flash')) continue;
    const on = pays.filter((p) => fits(x.c!.types, p.filter));
    if (on.length === 0 || !targetFree(ctx, x.h)) continue;
    const rest: Unit[] | null = paidFrom(left!, x.cost);
    if (!rest) continue;
    left = rest;
    for (const p of on) { power += p.pump; toughness += p.tough; }
  }
  return power > 0 ? { power, toughness } : null;
}

/**
 * After blocks with nothing on the stack (CR 509.1, 510.1): a blocked attacker of the bot's whose own cast-trigger pumps turn a fight it loses or trades
 * into one it wins (it lives and kills every blocker): the cheapest target-free spells that do it, cast now. None when the fight is won already.
 */
function blockedWins(ctx: Ctx, pays: readonly Payoff[], cards: readonly { id: ObjectId; c: ReturnType<Ctx['chars']>; cost: readonly ManaSymbol[] | null }[]): Set<ObjectId> | null {
  const combat = ctx.view.combat;
  if (!combat || (combat.damageSteps ?? 0) > 0 || ctx.view.zones.stack.length > 0) return null;
  for (const a of combat.attackers) {
    if (a.blockedBy.length === 0) continue;
    const mine = pays.filter((p) => p.source === a.id && p.pump > 0);
    if (mine.length === 0) continue;
    const blockers = a.blockedBy.map((b) => fighter(ctx, b));
    const wins = (power: number, toughness: number): boolean => { const o = fight(fighter(ctx, a.id, { power, toughness }), blockers); return !o.attackerDies && o.killed.length === blockers.length; };
    if (wins(0, 0)) continue;
    let units: Unit[] = manaUnits(ctx);
    let power = 0, toughness = 0;
    const cast = new Set<ObjectId>();
    for (const x of cards) {
      const on = mine.filter((p) => fits(x.c!.types, p.filter));
      if (on.length === 0 || !targetFree(ctx, x.id)) continue;
      const rest = paidFrom(units, x.cost!);
      if (!rest) continue;
      units = rest;
      cast.add(x.id);
      for (const p of on) { power += p.pump; toughness += p.tough; }
      if (wins(power, toughness)) return cast;
    }
  }
  return null;
}
