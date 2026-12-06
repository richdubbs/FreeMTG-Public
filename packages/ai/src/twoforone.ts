/**
 * Removal kept for later when a creature in the bot's hand does the same job as it enters (Ravenous Chupacabra, Nekrataal, Flametongue Kavu; CR 603.6a,
 * 603.3d): killing the only creature its enters trigger could take leaves that trigger with no legal target (CR 603.3d, 608.2b), so the creature comes
 * down as a bare body and the removal spell is gone. The spell waits while the creature can be cast now or on the bot's next turn and nothing about the
 * moment makes the kill urgent (no combat, no spell to answer).
 */
import type { EffectProgram, ObjectId } from '@openmtg/engine';
import { controller, creatures, hand, isMyTurn, pt, type Ctx } from './context';
import { programOf, summarize, type TargetUse } from './intent';
import { manaUnits, payable, unitsAtNextUpkeep } from './mana';
import { estimatePool } from './targets';
import { isMain, type Window } from './windows';

const KILLS = new Set<TargetUse['kind']>(['destroy', 'exile', 'damage']);

/** The opponents' creatures a targeted kill could take (for damage, only those it is enough for). */
function killable(ctx: Ctx, u: TargetUse, source: ObjectId): ObjectId[] {
  return estimatePool(ctx, u.spec, source).objects.filter((id) => {
    const who = controller(ctx, id);
    return who !== null && who !== ctx.me && creatures(ctx, who).includes(id) && (u.kind !== 'damage' || u.amount >= pt(ctx, id).toughness);
  });
}

function killUses(program: EffectProgram | undefined): TargetUse[] {
  return summarize(program).uses.filter((u) => u.polarity === 'harm' && KILLS.has(u.kind) && u.spec.kind === 'object' && !u.optional);
}

/** Opponents' creatures the enters trigger of creature card `id` in hand could kill. */
function enterKills(ctx: Ctx, id: ObjectId): ObjectId[] | null {
  const c = ctx.chars(id);
  if (!c?.types.includes('Creature')) return null;
  let out: ObjectId[] | null = null;
  for (const { def: a } of c.abilities ?? []) {
    if (a.kind !== 'triggered' || !a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'battlefield' && e.subject?.self === true)) continue;
    for (const u of killUses(programOf(a))) out = [...(out ?? []), ...killable(ctx, u, id)];
  }
  return out;
}

/**
 * The removal spell `spell` (its program) is better kept: every opponent's creature it could kill is the one creature the enters trigger of a creature in
 * the bot's hand could kill, and that creature can be cast now (own main phase) or on the bot's next turn (the opponent's end step).
 */
export function enterRemovalWaits(ctx: Ctx, spell: ObjectId, program: EffectProgram | undefined, w: Window): boolean {
  const mine = isMyTurn(ctx) && isMain(w);
  if (!mine && w !== 'oppEnd') return false;
  const uses = killUses(program);
  if (uses.length !== 1) return false;
  const pool = estimatePool(ctx, uses[0]!.spec, spell).objects.filter((id) => controller(ctx, id) !== ctx.me);
  const hits = killable(ctx, uses[0]!, spell);
  if (hits.length === 0 || pool.length !== hits.length) return false; // it could take something else too (a planeswalker, an artifact)
  const units = mine ? manaUnits(ctx) : unitsAtNextUpkeep(ctx);
  for (const id of hand(ctx, ctx.me)) {
    if (id === spell) continue;
    const kills = enterKills(ctx, id);
    if (!kills || kills.length !== 1 || !hits.every((h) => kills.includes(h))) continue;
    const cost = ctx.chars(id)?.manaCost;
    if (cost && payable(units, cost)) return true;
  }
  return false;
}
