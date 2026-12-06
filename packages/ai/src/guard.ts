/**
 * The bot's creatures tapped in its own turn (for mana, or for any other cost) stay tapped through the opponent's next turn: they untap only in the
 * bot's next untap step (CR 502.3), so they can't block the opponent's next attack (CR 509.1a). A spell whose mana comes from a creature the bot needs
 * to survive that attack, and that does nothing for its defense, is not cast (plays.ts), and paying for any spell the bot spends those creatures'
 * mana last (answers.ts).
 */
import { manaSources, type AbilityDef, type Chars, type ManaSymbol, type ObjectId } from '@openmtg/engine';
import { crackBackLethal } from './attack';
import { battlefield, canTapToAttack, creatures, isMyTurn, pt, type Ctx } from './context';
import { programOf, summarize } from './intent';
import { manaUnits, manaUnitsBy, payable } from './mana';

/** The bot's untapped creatures. */
const untappedCreatures = (ctx: Ctx): ObjectId[] => creatures(ctx, ctx.me).filter((id) => !ctx.view.objects[id]?.tapped);

/**
 * Whether tapping `ids` now leaves the bot dead to the opponent's next attack when, with them untapped, it would not be. False outside the bot's own
 * turn (a creature tapped in the opponent's turn untaps before their next attack) and when that attack is lethal anyway.
 */
export function tapLeavesDead(ctx: Ctx, ids: readonly ObjectId[]): boolean {
  if (!isMyTurn(ctx) || ctx.opps.length === 0) return false;
  const untapped = untappedCreatures(ctx);
  if (!ids.some((id) => untapped.includes(id))) return false;
  try {
    return crackBackLethal(ctx, untapped.filter((id) => !ids.includes(id))) && !crackBackLethal(ctx, untapped);
  } catch { return false; }
}

/**
 * The bot's untapped creatures among `pool` it keeps untapped so that tapping the rest does not leave it dead to the next attack (`tapLeavesDead`):
 * the toughest first, as few as do. Empty when tapping all of them is safe.
 */
export function keptBlockers(ctx: Ctx, pool: readonly ObjectId[]): Set<ObjectId> {
  const kept = new Set<ObjectId>();
  const mine = pool.filter((id) => untappedCreatures(ctx).includes(id));
  const order = [...mine].sort((a, b) => pt(ctx, b).toughness - pt(ctx, a).toughness);
  for (const id of order) {
    if (!tapLeavesDead(ctx, mine.filter((x) => !kept.has(x)))) break;
    kept.add(id);
  }
  return kept;
}

/** The bot's creatures that make mana now and that it keeps untapped to block (`keptBlockers`). */
export function manaBlockersToKeep(ctx: Ctx): Set<ObjectId> {
  if (!isMyTurn(ctx)) return new Set();
  const mine = new Set(untappedCreatures(ctx));
  return keptBlockers(ctx, manaUnitsBy(ctx).map((x) => x.id).filter((id) => mine.has(id)));
}

/**
 * Whether the spell or ability can help the bot against the opponent's next attack: a creature or creature tokens (new blockers), life gained, or harm
 * to objects (removal, tapping, damage to creatures), targeted or not.
 */
export function helpsDefense(c: Chars | undefined, ability: AbilityDef | undefined): boolean {
  if (c?.types.includes('Creature')) return true;
  const program = programOf(ability);
  if (!program) return false;
  const programs = [program, ...(program.modes?.options.map((o) => o.program) ?? [])];
  return programs.some((p) => {
    const s = summarize(p);
    return s.tokens > 0 || s.lifeGain > 0 || s.sweepDamage > 0 || s.sweeps.length > 0 || s.uses.some((u) => u.polarity === 'harm' && u.spec.kind === 'object');
  });
}

/**
 * Whether paying `cost` takes mana from a creature the bot keeps to block (`manaBlockersToKeep`): its mana pays the cost with those creatures, and not
 * without them. False when its mana can't pay the cost either way (a cost the estimate does not read).
 */
export function costTapsBlockers(ctx: Ctx, cost: readonly ManaSymbol[]): boolean {
  if (cost.length === 0) return false;
  const keep = manaBlockersToKeep(ctx);
  if (keep.size === 0) return false;
  return payable(manaUnits(ctx), cost) && !payable(manaUnits(ctx, keep), cost);
}

/**
 * The bot's mana sources whose mana taps one of its creatures: a creature's own mana ability (Llanowar Elves), or an untapped permanent's mana ability
 * whose cost taps an untapped creature (Springleaf Drum: "{T}, Tap an untapped creature you control: Add one mana of any color.", CR 602.2b, 118.3).
 */
function creatureTapSources(ctx: Ctx): Set<ObjectId> {
  const out = new Set<ObjectId>();
  try { for (const src of manaSources(ctx.state, ctx.me)) if (src.isCreature) out.add(src.objectId); } catch { /* a view the solver can't read: none */ }
  for (const id of battlefield(ctx, ctx.me)) {
    if (ctx.view.objects[id]?.tapped === true) continue;
    const taps = (ctx.chars(id)?.abilities ?? []).some(({ def }) => def.kind === 'activated' && def.isMana === true
      && (def.cost.other ?? []).some((p) => p.kind === 'tapUntapped' && (p.filter?.types ?? []).includes('Creature')));
    if (taps) out.add(id);
  }
  return out;
}

/**
 * Whether, in the bot's own turn, paying `cost` takes mana that taps one of its creatures (`creatureTapSources`) while an opponent has a creature to attack
 * with: the tapped creature stays tapped through the opponent's next turn and can't block (CR 502.3, 509.1a). False when its other mana pays the cost.
 */
export function costTapsCreature(ctx: Ctx, cost: readonly ManaSymbol[]): boolean {
  if (!isMyTurn(ctx) || cost.length === 0 || untappedCreatures(ctx).length === 0) return false;
  if (!ctx.opps.some((p) => creatures(ctx, p).length > 0)) return false;
  const tappers = creatureTapSources(ctx);
  if (tappers.size === 0) return false;
  return !payable(manaUnits(ctx, tappers), cost);
}

/** Whether a creature of the bot's can still be declared as an attacker this turn: in its first main phase, one that is untapped and not summoning sick (CR 302.6, 508.1a). */
export function attackLeft(ctx: Ctx, w: string): boolean {
  return isMyTurn(ctx) && w === 'myMain1' && creatures(ctx, ctx.me).some((id) => canTapToAttack(ctx, id));
}
