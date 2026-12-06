/**
 * Creature-type boosts the bot reads from static abilities (CR 613.4c): a lord's "Other Merfolk get +1/+1" and a boost to every creature on the battlefield
 * that may help the opponents more than the bot ("Each creature gets +1/+1 for each other creature on the battlefield that shares at least one creature
 * type with it", Coat of Arms; CR 205.3m, 702.73a: a changeling shares every creature type).
 */
import type { AbilityDef, ObjectFilter, ObjectId, PlayerId } from '@openmtg/engine';
import { controller, type Ctx } from './context';
import { matchesFor } from './stakes';

type Mod = { power?: unknown; toughness?: unknown };
type Continuous = { s: string; affects?: { ref?: string; filter?: ObjectFilter & { other?: boolean } }; mods?: readonly Mod[] };

const continuous = (abilities: readonly AbilityDef[]): Continuous[] =>
  abilities.flatMap((a) => (a.kind === 'static' ? ((a as { effects?: readonly Continuous[] }).effects ?? []) : [])).filter((e) => e.s === 'continuous' && e.affects?.ref === 'each');

const creatureIds = (ctx: Ctx): ObjectId[] => ctx.view.zones.battlefield.filter((id) => ctx.chars(id)?.types.includes('Creature'));

/** Whether two creatures share a creature type (a changeling's characteristics list every creature type). */
function shareType(ctx: Ctx, a: ObjectId, b: ObjectId): boolean {
  const x = ctx.chars(a)?.subtypes ?? [];
  return (ctx.chars(b)?.subtypes ?? []).some((t) => x.includes(t));
}

/**
 * The size of one boost to one creature: a printed number, or "+1/+1 for each other creature that shares a creature type with it" counted on the board
 * (with `extra`, a creature not yet there, counted too). Undefined for any other amount.
 */
function amount(ctx: Ctx, q: unknown, subject: ObjectId, extra: readonly ObjectId[] = []): number | undefined {
  if (q === undefined) return 0;
  if (typeof q === 'number') return q;
  const m = q as { q?: string; op?: string; args?: readonly unknown[] };
  if (m.q !== 'math' || m.op !== '*' || m.args?.length !== 2 || typeof m.args[0] !== 'number') return undefined;
  const count = m.args[1] as { q?: string; of?: { ref?: string; filter?: { types?: readonly string[]; sharesWith?: { quality?: string; other?: boolean }; [k: string]: unknown } } };
  const f = count.of?.filter;
  if (count.q !== 'count' || count.of?.ref !== 'each' || f?.sharesWith?.quality !== 'creatureType' || Object.keys(f).some((k) => k !== 'types' && k !== 'sharesWith')) return undefined;
  const n = [...creatureIds(ctx), ...extra].filter((id) => id !== subject && shareType(ctx, id, subject)).length;
  return m.args[0] * n;
}

const worth = (p: number, t: number): number => p * 1.5 + t;

/**
 * What a creature's boost to the other creatures it names is worth to its controller ("Other Elf creatures you control get +1/+1", Elvish Archdruid;
 * "Other Merfolk get +1/+1", Lord of Atlantis): the power and toughness it gives that controller's other creatures, less what it gives everyone else's.
 * Removing the lord takes all of that away (CR 611.3a).
 */
export function lordWorth(ctx: Ctx, id: ObjectId, abilities: readonly AbilityDef[]): number {
  const effects = continuous(abilities).filter((e) => e.affects?.filter?.other === true || e.affects?.filter?.controller === 'you');
  if (effects.length === 0) return 0;
  const who = controller(ctx, id);
  if (who === null) return 0;
  let n = 0;
  for (const e of effects) {
    for (const other of creatureIds(ctx)) {
      if (other === id || !matchesFor(ctx, other, e.affects!.filter, who)) continue;
      const v = (e.mods ?? []).reduce((s, m) => s + worth(typeof m.power === 'number' ? m.power : 0, typeof m.toughness === 'number' ? m.toughness : 0), 0);
      n += controller(ctx, other) === who ? v : -v;
    }
  }
  return n;
}

/**
 * A noncreature permanent's boost to every creature on the battlefield, whoever controls it (Coat of Arms; "White creatures get +1/+1", Crusade), as the bot
 * would cast it: what it gives the bot's creatures less what it gives the opponents'. Undefined when the permanent has no such boost the bot can size.
 */
export function sharedBoostNet(ctx: Ctx, abilities: readonly AbilityDef[], me: PlayerId = ctx.me): number | undefined {
  const effects = continuous(abilities).filter((e) => e.affects?.filter?.controller === undefined && e.affects?.filter?.other !== true
    && (e.mods ?? []).some((m) => m.power !== undefined || m.toughness !== undefined));
  if (effects.length === 0) return undefined;
  let n = 0;
  for (const e of effects) {
    for (const id of creatureIds(ctx)) {
      if (!matchesFor(ctx, id, e.affects!.filter, me)) continue;
      let v = 0;
      for (const m of e.mods ?? []) {
        const p = amount(ctx, m.power, id);
        const t = amount(ctx, m.toughness, id);
        if (p === undefined || t === undefined) return undefined;
        v += worth(p, t);
      }
      n += controller(ctx, id) === me ? v : -v;
    }
  }
  return n;
}
