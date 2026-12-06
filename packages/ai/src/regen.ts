/**
 * Whether a destruction of a permanent would be replaced by regeneration (CR 701.19a): a regeneration shield or a static regeneration is already on it,
 * or it has its own "{cost}: Regenerate ~" (River Boa, Drudge Skeletons) whose mana cost its controller's untapped sources pay now. Only what is on the
 * battlefield for everyone to see is read (never the cards in the controller's hand). "It can't be regenerated" (CR 701.19c) is the caller's to check.
 */
import { manaSources, regenerationAvailable, type AbilityDef, type EffectProgram, type ObjectId } from '@openmtg/engine';
import { controller, type Ctx } from './context';
import { payable, type Unit } from './mana';

/** "{cost}: Regenerate ~": an activated ability whose only step regenerates the source itself, paid with mana alone (no tap, sacrifice or other cost). */
function selfRegeneration(a: AbilityDef): boolean {
  if (a.kind !== 'activated' || a.isMana || a.isLoyalty) return false;
  const c = a.cost;
  if (c.tap || c.untap || c.other || c.loyalty !== undefined) return false;
  const p = a.effect as EffectProgram | undefined;
  return !!p && !p.modes && p.steps.length > 0 && p.steps.every((st) => st.op === 'regenerate' && (st.what as { ref?: string }).ref === 'self');
}

/** The units of mana the player's untapped sources and pool can make now (sacrifices left out). */
function unitsOf(ctx: Ctx, player: string): Unit[] {
  const units: Unit[] = (ctx.view.players.find((p) => p.id === player)?.manaPool ?? []).map((u) => [u.type]);
  try {
    for (const src of manaSources(ctx.state, player)) {
      const modes = src.modes.filter((m) => !m.sacrifices);
      if (modes.length === 0) continue;
      if (modes.every((m) => m.units.length === 1)) units.push([...new Set(modes.flatMap((m) => m.units[0]!))]);
      else units.push(...modes.reduce((a, b) => (b.units.length > a.units.length ? b : a)).units);
    }
  } catch { /* a view the solver can't read: no sources */ }
  return units;
}

export function regenerates(ctx: Ctx, id: ObjectId): boolean {
  try { if (regenerationAvailable(ctx.state, id)) return true; } catch { /* not readable: go on */ }
  const own = (ctx.chars(id)?.abilities ?? []).filter(({ def }) => selfRegeneration(def));
  if (own.length === 0) return false;
  const who = controller(ctx, id);
  if (who === null || who === undefined) return false;
  const units = unitsOf(ctx, who);
  return own.some(({ def }) => def.kind === 'activated' && payable(units, def.cost.mana ?? []));
}

/** The program says its destruction or damage can't be regenerated ("It can't be regenerated", Terminate; "can't be regenerated this turn", Incinerate). */
export function cantRegenerateIn(program: EffectProgram | undefined): boolean {
  if (!program) return false;
  const text = JSON.stringify(program);
  return text.includes('"regeneration":"cant"') || text.includes('"beRegenerated"');
}
