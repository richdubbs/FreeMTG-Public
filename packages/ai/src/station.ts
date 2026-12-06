/**
 * Station (CR 702.184, 722): "Tap another untapped creature you control: Put charge counters equal to its power on this Spacecraft. Station only as a
 * sorcery." Each activation taps one creature, so the bot plans the whole turn's stationing at once and activates while the plan still holds a creature:
 *  - nothing once the permanent has reached its highest threshold (more counters do nothing);
 *  - before combat, only creatures that could not attack anyway (summoning sick, defender), unless reaching the next threshold makes the permanent a
 *    creature that attacks for more than the creatures it taps would (like crew, CR 702.122);
 *  - after combat, the creatures that did not attack;
 *  - never the creatures it needs untapped to block an opposing board that would otherwise deal lethal damage next turn;
 *  - the fewest creatures that reach the next threshold, the ones worth least elsewhere first.
 */
import { isSummoningSick, type AbilityDef, type ObjectId } from '@openmtg/engine';
import { boardPower, canTapToAttack, creatures, isMyTurn, kw, life, pt, type Ctx } from './context';
import { crewers } from './crew';
import type { Window } from './windows';

type Activated = Extract<AbilityDef, { kind: 'activated' }>;

/** Whether the ability is a station ability: one creature tapped, charge counters equal to its power on the source, nothing else. */
export function isStation(def: Activated): boolean {
  const other = def.cost.other ?? [];
  if (other.length !== 1 || other[0]!.kind !== 'tapUntapped' || (def.cost.mana ?? []).length > 0 || def.cost.tap || def.cost.untap) return false;
  const steps = def.effect?.steps ?? [];
  const st = steps[0] as { op?: string; on?: { ref?: string }; kind?: string; count?: { q?: string; station?: boolean } } | undefined;
  return steps.length === 1 && st?.op === 'putCounters' && st.on?.ref === 'self' && st.kind === 'charge' && st.count?.q === 'stat' && st.count.station === true;
}

/** The station thresholds of the permanent ("N+ | ...", CR 722.2), lowest first, and whether each one makes it a creature. */
function thresholds(ctx: Ctx, source: ObjectId): { at: number; creature: boolean }[] {
  const out: { at: number; creature: boolean }[] = [];
  for (const { def } of ctx.chars(source)?.abilities ?? []) {
    const d = def as { kind?: string; station?: boolean; condition?: { filter?: { counters?: { kind?: string; cmp?: { op?: string; value?: unknown } } } }; effects?: unknown };
    const c = d.condition?.filter?.counters;
    if (d.kind !== 'static' || d.station !== true || c?.kind !== 'charge' || c.cmp?.op !== '>=' || typeof c.cmp.value !== 'number') continue;
    out.push({ at: c.cmp.value, creature: /"Creature"/.test(JSON.stringify(d.effects ?? [])) });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Whether the permanent, once a creature, could attack this turn (CR 302.6: under the bot's control since its turn began). */
function attacksAsCreature(ctx: Ctx, id: ObjectId): boolean {
  const o = ctx.view.objects[id];
  const c = ctx.chars(id);
  if (!o || !c || o.tapped) return false;
  const asCreature = c.types.includes('Creature') ? c : { ...c, types: [...c.types, 'Creature' as const] };
  try { return !isSummoningSick(ctx.state, o, asCreature); } catch { return false; }
}

/**
 * The bot's creatures kept untapped to block: while the opponents' creatures, less the strongest one each kept creature could block, would deal the bot
 * lethal damage, its sturdiest creature is kept back (CR 509.1, 510.1).
 */
function keptToBlock(ctx: Ctx, pool: readonly ObjectId[], others: readonly ObjectId[]): Set<ObjectId> {
  const kept = new Set<ObjectId>();
  const theirs = ctx.opps.flatMap((p) => creatures(ctx, p)).map((id) => Math.max(0, pt(ctx, id).power)).sort((a, b) => b - a);
  if (theirs.length === 0) return kept;
  const worst = Math.max(...ctx.opps.map((p) => boardPower(ctx, p)));
  const hp = life(ctx, ctx.me);
  const unblocked = (blockers: number): number => Math.min(worst, theirs.slice(blockers).reduce((n, x) => n + x, 0));
  const sturdy = [...pool].sort((a, b) => pt(ctx, b).toughness - pt(ctx, a).toughness || pt(ctx, a).power - pt(ctx, b).power);
  for (const id of sturdy) {
    if (unblocked(others.length + kept.size) < hp) break;
    kept.add(id);
  }
  return kept;
}

/**
 * The creatures the bot taps for the permanent's station ability this turn, in the order it taps them; empty when it should not station now.
 */
export function stationPlan(ctx: Ctx, source: ObjectId, w: Window): ObjectId[] {
  if (!isMyTurn(ctx) || (w !== 'myMain1' && w !== 'myMain2')) return [];
  const charge = ctx.view.objects[source]?.counters['charge'] ?? 0;
  const next = thresholds(ctx, source).find((t) => t.at > charge);
  if (!next) return []; // the highest threshold is reached: more counters do nothing
  const need = next.at - charge;
  const all = creatures(ctx, ctx.me).filter((id) => id !== source && !ctx.view.objects[id]?.tapped);
  const pool = all.filter((id) => pt(ctx, id).power > 0);
  const blocksAnyway = all.filter((id) => !pool.includes(id));
  const kept = keptToBlock(ctx, pool, blocksAnyway);
  const usable = pool.filter((id) => !kept.has(id));
  const idle = (id: ObjectId): boolean => !canTapToAttack(ctx, id) || kw(ctx, id, 'defender');
  if (w === 'myMain1') {
    // reaching a threshold that makes it a creature that attacks now: worth the attackers it taps when it hits harder than they would (crew.ts)
    if (next.creature && attacksAsCreature(ctx, source)) {
      const free = fewest(ctx, usable.filter(idle), need);
      const crew = power(ctx, free) >= need ? free : fewest(ctx, usable, need);
      const lost = crew.filter((id) => !idle(id)).reduce((n, id) => n + pt(ctx, id).power, 0);
      if (power(ctx, crew) >= need && lost < stationedPower(ctx, source, next.at)) return crew;
    }
    return fewest(ctx, usable.filter(idle), need);
  }
  return fewest(ctx, usable, need);
}

/** The power the permanent has once it reaches `at` counters: the P/T box of its creature threshold (CR 722.2b), else its printed power. */
function stationedPower(ctx: Ctx, source: ObjectId, at: number): number {
  for (const { def } of ctx.chars(source)?.abilities ?? []) {
    const d = def as { station?: boolean; condition?: { filter?: { counters?: { cmp?: { value?: unknown } } } }; effects?: { mods?: { layer?: unknown; power?: unknown }[] }[] };
    if (d.station !== true || d.condition?.filter?.counters?.cmp?.value !== at) continue;
    for (const e of d.effects ?? []) for (const m of e.mods ?? []) if (m.layer === '7b' && typeof m.power === 'number') return m.power;
  }
  return Math.max(0, pt(ctx, source).power);
}

const power = (ctx: Ctx, ids: readonly ObjectId[]): number => ids.reduce((n, id) => n + pt(ctx, id).power, 0);

/** The fewest of `pool` whose power reaches `need`; all of them when they can't (the counters stay for a later turn). */
function fewest(ctx: Ctx, pool: readonly ObjectId[], need: number): ObjectId[] {
  if (pool.length === 0) return [];
  // one creature does it: the weakest that does, so no power is wasted past the threshold
  const one = [...pool].filter((id) => pt(ctx, id).power >= need).sort((a, b) => pt(ctx, a).power - pt(ctx, b).power)[0];
  if (one !== undefined) return [one];
  const crew = crewers(ctx, pool, need);
  if (crew) return crew;
  return [...pool].sort((a, b) => pt(ctx, b).power - pt(ctx, a).power);
}

/** The score of activating the station ability once now: the plan's first creature is tapped (`stationPick`). */
export function scoreStation(ctx: Ctx, source: ObjectId, w: Window): number {
  const plan = stationPlan(ctx, source, w);
  if (plan.length === 0) return 0;
  const charge = ctx.view.objects[source]?.counters['charge'] ?? 0;
  const reaches = thresholds(ctx, source).some((t) => t.at > charge && t.at <= charge + power(ctx, plan));
  return reaches ? 12 : 6;
}

/**
 * "Tap 1 creature to pay for <name>'s ability." when <name> is a station permanent of the bot's: the next creature of its plan (`stationPlan`). Undefined
 * for any other question.
 */
export function stationPick(ctx: Ctx, prompt: string, options: readonly ObjectId[]): ObjectId | undefined {
  const m = /^Tap 1 creature to pay for (.+)'s ability\.$/.exec(prompt);
  if (!m || !isMyTurn(ctx)) return undefined;
  const st = ctx.view.turn.step;
  const w: Window | undefined = st === 'main1' ? 'myMain1' : st === 'main2' ? 'myMain2' : undefined;
  if (!w) return undefined;
  for (const id of ctx.view.zones.battlefield ?? []) {
    const o = ctx.view.objects[id];
    if (!o || o.controller !== ctx.me || ctx.view.defs[o.defId]?.name !== m[1]) continue;
    if (!(ctx.chars(id)?.abilities ?? []).some(({ def }) => def.kind === 'activated' && isStation(def))) continue;
    const plan = stationPlan(ctx, id, w).filter((x) => options.includes(x));
    if (plan.length > 0) return plan[0];
  }
  return undefined;
}
