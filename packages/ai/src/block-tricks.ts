/**
 * The bot's own instant-speed tricks counted when it picks blocks (CR 509.1; cast or activated after blockers are declared, CR 509.2, 116.3): a pump spell
 * in hand (Giant Growth), a creature's own pump ability (Frozen Shade's "{B}: +1/+1"), and a protection shield (Gods Willing, Brave the Elements in hand,
 * Mother of Runes untapped). Each must be payable now with the bot's untapped mana. A block counts on at most one trick: one trick covers one fight.
 */
import { faceChars, hasKeyword, type ManaSymbol, type ObjectFilter, type ObjectId } from '@openmtg/engine';
import { battlefield, canTapToAttack, creatures, hand, isType, type Ctx } from './context';
import { manaUnits, payable } from './mana';
import { programOf, summarize } from './intent';
import { spellAbilityOf } from './source';
import { heldPumps } from './stakes';
import { shieldOfProgram } from './rescue';
import { matches } from './targets';
import { fight, type Fighter } from './fight';

export interface BlockTrick {
  /** +N/+N it gives (0/0 for a shield). */
  power: number;
  toughness: number;
  /** It gives protection from a color of the bot's choice (CR 702.16e: the damage of a source of that color is prevented). */
  shield: boolean;
  /** The creatures it can go on; null: any creature of the bot's. */
  takers: ReadonlySet<ObjectId> | null;
}

const fixed = (m: readonly ManaSymbol[] | undefined): ManaSymbol[] | null => ((m ?? []).some((s) => s.kind === 'variable') ? null : [...(m ?? [])]);

/** The tricks the bot could use in a fight it is about to block, from its hand and its permanents. */
export function blockTricks(ctx: Ctx): BlockTrick[] {
  const out: BlockTrick[] = heldPumps(ctx).map((p) => ({ power: p.power, toughness: p.toughness, shield: false, takers: null }));
  const units = manaUnits(ctx);
  const mine = creatures(ctx, ctx.me);
  const shieldTakers = (program: Parameters<typeof shieldOfProgram>[0], source: ObjectId | null): Set<ObjectId> | null => {
    const sh = shieldOfProgram(program);
    if (sh === undefined || (sh.qualities !== null && !sh.qualities.every((q) => q.startsWith('color:')))) return null;
    const filter = { ...sh.filter, other: undefined } as ObjectFilter;
    const ids = mine.filter((id) => matches(ctx, id, filter) && !((sh.filter as { other?: boolean }).other === true && id === source));
    return ids.length > 0 ? new Set(ids) : null;
  };
  for (const id of hand(ctx, ctx.me)) {
    const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
    if (!def) continue;
    const c = faceChars(def, 0);
    if (c.types.includes('Land') || (!c.types.includes('Instant') && !hasKeyword(c, 'flash'))) continue;
    const abs = def.faces[0]?.abilities ?? [];
    if (abs.some((x) => x.kind === 'manual' || (x.kind === 'static' && x.effects.some((e) => e.s === 'additionalCost')))) continue;
    const cost = fixed(c.manaCost ?? undefined);
    if (!cost || !payable(units, cost)) continue;
    const ab = spellAbilityOf(def, 0);
    const takers = shieldTakers(ab && ab.kind !== 'manual' ? programOf(ab) : undefined, null);
    if (takers) out.push({ power: 0, toughness: 0, shield: true, takers });
  }
  for (const id of battlefield(ctx, ctx.me)) {
    for (const { def } of ctx.chars(id)?.abilities ?? []) {
      if (def.kind !== 'activated' || def.isMana || def.cost.untap || (def.cost.other ?? []).length > 0 || def.cost.loyalty !== undefined || def.sorcerySpeed || def.limit !== undefined) continue;
      if (def.cost.tap && (ctx.view.objects[id]?.tapped || (isType(ctx, id, 'Creature') && !canTapToAttack(ctx, id)))) continue;
      const mana = fixed(def.cost.mana);
      if (!mana || !payable(units, mana)) continue;
      const takers = shieldTakers(def.effect, id);
      if (takers) { out.push({ power: 0, toughness: 0, shield: true, takers }); continue; }
      // the creature's own "+N/+N until end of turn" (Frozen Shade): as many times as the mana pays for, never with a tap (CR 602.2)
      const p = summarize(def.effect).selfPump;
      if (def.cost.tap || mana.length === 0 || !p || p.power <= 0 || p.toughness < 0 || !mine.includes(id)) continue;
      const k = repeats(units, mana);
      out.push({ power: k * p.power, toughness: k * p.toughness, shield: false, takers: new Set([id]) });
    }
  }
  return out;
}

/** How many times the units pay `cost` over (CR 602.2b, 601.2g-h), at most 20. */
function repeats(units: ReturnType<typeof manaUnits>, cost: readonly ManaSymbol[]): number {
  let k = 0;
  while (k < 20 && payable(units, Array.from({ length: k + 1 }, () => cost).flat())) k++;
  return k;
}

/**
 * The creature's own "+N/+N until end of turn" ability with a mana cost and no tap (Frozen Shade's "{B}: +1/+1"): how many times the bot's untapped mana
 * pays for it, 0 when it has none (CR 602.2).
 */
export function selfPumpRepeats(ctx: Ctx, id: ObjectId, boost: { power: number; toughness: number }): number {
  const units = manaUnits(ctx);
  let best = 0;
  for (const { def } of ctx.chars(id)?.abilities ?? []) {
    if (def.kind !== 'activated' || def.isMana || def.cost.tap || def.cost.untap || (def.cost.other ?? []).length > 0 || def.sorcerySpeed || def.limit !== undefined) continue;
    const p = summarize(def.effect).selfPump;
    const mana = fixed(def.cost.mana);
    if (!p || !mana || mana.length === 0 || p.power !== boost.power || p.toughness !== boost.toughness) continue;
    best = Math.max(best, repeats(units, mana));
  }
  return best;
}

/** With the trick, `blocker` alone kills `attacker` and lives (CR 510.1, 704.5g); protection names one of the attacker's colors (CR 702.16a, 702.16e). */
export function trickWinsBlock(t: BlockTrick, attacker: Fighter, blocker: Fighter): boolean {
  if (t.takers !== null && !t.takers.has(blocker.id)) return false;
  const ups: Fighter[] = t.shield
    ? (attacker.source?.colors ?? []).map((c) => ({ ...blocker, prot: [...(blocker.prot ?? []), `color:${c}`] }))
    : [{ ...blocker, power: blocker.power + t.power, toughness: blocker.toughness + t.toughness }];
  return ups.some((b) => { const o = fight(attacker, [b]); return o.attackerDies && !o.killed.includes(blocker.id); });
}
