/**
 * "{1}: This land becomes a 2/2 creature until end of turn. It's still a land." (Mutavault, Celestial Colonnade, Inkmoth Nexus, the Restless lands;
 * CR 205.1b, 611.2a): an ability that turns its own non-creature source into a creature for the turn. The bot uses it before combat on its own turn when
 * the animated permanent attacks safely (or the attack with it is lethal) and the mana it costs leaves the bot's spells castable, and in the opponent's
 * declare attackers step when it blocks an attacker well. Anywhere else it does nothing: the creature it makes is gone at the cleanup step (CR 514.2).
 */
import { isSummoningSick, type AbilityDef, type Chars, type KeywordAbilityDef, type ManaSymbol, type ObjectId } from '@openmtg/engine';
import { creatures, life, type Ctx } from './context';
import { attackIsLethal, couldBlock, safeAttack } from './attack';
import { fight, fighter } from './fight';
import { handCosts, manaUnits, payable, payableThen } from './mana';
import type { Window } from './windows';

type Activated = Extract<AbilityDef, { kind: 'activated' }>;

export interface SelfAnimation { power: number; toughness: number; types: string[]; keywords: KeywordAbilityDef[] }

/** The creature the ability makes of its own source until end of turn, or undefined when the ability does anything else (or more). */
export function selfAnimation(def: Activated): SelfAnimation | undefined {
  const p = def.effect;
  if (def.isMana || !p || p.targets.length > 0 || p.steps.length !== 1) return undefined;
  const st = p.steps[0] as { op?: string; duration?: { d?: string }; effects?: unknown[] };
  if (st.op !== 'effect' || st.duration?.d !== 'endOfTurn' || st.effects?.length !== 1) return undefined;
  const e = st.effects[0] as { s?: string; affects?: { ref?: string }; mods?: Record<string, unknown>[] };
  if (e.s !== 'continuous' || e.affects?.ref !== 'self' || !Array.isArray(e.mods)) return undefined;
  const types = e.mods.flatMap((m) => (m['layer'] === 4 ? ((m['types'] as { add?: string[] } | undefined)?.add ?? []) : []));
  if (!types.includes('Creature')) return undefined;
  const size = e.mods.find((m) => m['layer'] === '7b' && typeof m['power'] === 'number' && typeof m['toughness'] === 'number');
  if (!size) return undefined;
  const keywords = e.mods.flatMap((m) => (m['layer'] === 6 ? ((m['add'] as { kind?: string }[] | undefined) ?? []).filter((k): k is KeywordAbilityDef => k.kind === 'keyword') : []));
  return { power: size['power'] as number, toughness: size['toughness'] as number, types, keywords };
}

/** The bot's view of the game with `source` already animated (its characteristics as the ability makes them). */
function animatedCtx(ctx: Ctx, source: ObjectId, a: SelfAnimation): Ctx | undefined {
  const c = ctx.chars(source);
  if (!c) return undefined;
  const as: Chars = { ...c, types: [...new Set([...c.types, ...a.types])] as Chars['types'], power: String(a.power), toughness: String(a.toughness), keywords: [...c.keywords, ...a.keywords] };
  return { ...ctx, chars: (id) => (id === source ? as : ctx.chars(id)) };
}

export function scoreSelfAnimation(ctx: Ctx, source: ObjectId, def: Activated, a: SelfAnimation, w: Window): number {
  const o = ctx.view.objects[source];
  const c = ctx.chars(source);
  if (!o || !c || o.tapped || c.types.includes('Creature')) return 0; // already a creature this turn: a second activation adds nothing
  const cost = (def.cost.mana ?? []).filter((m) => m.kind !== 'variable');
  const others = manaUnits(ctx, new Set([source])); // the source itself taps to attack or block, not for its own cost
  if (!payable(others, cost)) return 0;
  const actx = animatedCtx(ctx, source, a);
  if (!actx) return 0;
  if (w === 'myMain1') {
    const ac = actx.chars(source)!;
    try { if (isSummoningSick(ctx.state, o, ac)) return 0; } catch { return 0; } // CR 302.6: a land played this turn can't attack
    if (!keepsSpellsCastable(ctx, others, cost)) return 0;
    const attackers = creatures(ctx, ctx.me).filter((id) => !ctx.view.objects[id]?.tapped);
    return safeAttack(actx, fighter(actx, source)) || attackIsLethal(actx, [source, ...attackers]) ? 6 + a.power : 0;
  }
  if (w === 'oppAttack') {
    // a blocker for an attacker aimed at the bot that it survives, or a fair trade (the blocks block.ts#chooseBlocks makes)
    const attackers = (ctx.view.combat?.attackers ?? []).filter((x) => x.defendingPlayer === ctx.me);
    const slack = life(ctx, ctx.me) <= 8 ? 1.5 : 0;
    const good = attackers.some((x) => {
      if (!couldBlock(actx, source, x.id)) return false;
      const af = fighter(actx, x.id);
      const bf = fighter(actx, source);
      const r = fight(af, [bf]);
      return !r.killed.includes(source) || (r.attackerDies && bf.value <= af.value + slack);
    });
    return good ? 6 + a.toughness : 0;
  }
  return 0;
}

/** The most expensive spell in hand the bot can cast now is still castable with `units` after paying `cost` (or nothing in hand is castable anyway). */
function keepsSpellsCastable(ctx: Ctx, units: ReturnType<typeof manaUnits>, cost: readonly ManaSymbol[]): boolean {
  const all = manaUnits(ctx); // the land itself may pay for the spell instead
  const castable = handCosts(ctx).filter((h) => payable(all, h));
  if (castable.length === 0) return true;
  const size = (m: readonly ManaSymbol[]): number => m.reduce((n, s) => n + (s.kind === 'generic' ? (s as { amount?: number }).amount ?? 0 : s.kind === 'variable' ? 0 : 1), 0);
  const biggest = castable.reduce((x, y) => (size(y) > size(x) ? y : x));
  return payableThen(units, cost, [], biggest);
}
