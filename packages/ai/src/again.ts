/**
 * An ability whose whole effect is a lasting effect on its target until end of turn ("Target creature can't be blocked this turn") does nothing new to
 * a target that already has that same effect from the same source this turn: a second "can't be blocked" changes nothing (CR 611.2a, 613; a restriction
 * applies or it doesn't). The bot neither pays for that again nor aims it at such a target (CR 117.4: a play that changes nothing is never worth a cost).
 * The same for Equipment that only gives such keywords ("Equipped creature has deathtouch and lifelink.", Basilisk Collar): equipping a creature that
 * already has each of them adds nothing (CR 702.2f, 702.15f and the like for each keyword).
 */
import type { ContinuousEffectRec, EffectProgram, ObjectId } from '@openmtg/engine';
import { kw, type Ctx } from './context';

type Lasting = { s?: string; subject?: unknown; affects?: unknown; mods?: unknown[] };

/** A lasting effect a second copy leaves as it was: a restriction, or a grant of keywords that don't add up. */
function idempotent(e: Lasting): boolean {
  if (e.s === 'restrict') return true;
  if (e.s !== 'continuous') return false;
  return (e.mods ?? []).length > 0 && (e.mods ?? []).every((m) => {
    const r = m as { layer?: unknown; add?: { kind?: string; keyword?: string; amount?: unknown }[] };
    return r.layer === 6 && Object.keys(r).every((k) => k === 'layer' || k === 'add') && (r.add ?? []).every((a) => a.kind === 'keyword' && a.amount === undefined && SAME_KEYWORDS.has(a.keyword ?? ''));
  });
}
const SAME_KEYWORDS = new Set(['flying', 'vigilance', 'haste', 'trample', 'reach', 'first strike', 'double strike', 'deathtouch', 'lifelink', 'menace',
  'indestructible', 'hexproof', 'shroud', 'fear', 'intimidate', 'shadow', 'horsemanship', 'skulk']);

const whoOf = (e: Lasting): unknown => e.subject ?? e.affects;
const withoutWho = (e: Lasting): string => {
  const { subject: _s, affects: _a, ...rest } = e as Record<string, unknown>;
  return JSON.stringify(rest);
};

/**
 * The lasting effects (without the object they apply to) that `program` gives the target `specId` until end of turn, when that is all it does; null
 * otherwise (a step of another kind, a condition, another duration, an effect that adds up or applies to something else).
 */
function lastingOnTarget(program: EffectProgram | undefined, specId: string): string[] | null {
  if (!program || program.modes !== undefined || program.targets.length !== 1 || program.steps.length === 0) return null;
  const out: string[] = [];
  for (const st of program.steps) {
    if (st.op !== 'effect' || st.guard !== undefined || st.duration?.d !== 'endOfTurn') return null;
    for (const e of st.effects as Lasting[]) {
      const who = whoOf(e) as { ref?: string; id?: string } | undefined;
      if (who?.ref !== 'target' || who.id !== specId || !idempotent(e)) return null;
      out.push(withoutWho(e));
    }
  }
  return out.length > 0 ? out : null;
}

/** The objects of the record's effect ("fixed" objects, as the effect was locked in when it began, CR 611.2c). */
function objectsOf(rec: ContinuousEffectRec): ObjectId[] {
  const who = whoOf(rec.effect as Lasting) as { ref?: string; objects?: { id: ObjectId }[] } | undefined;
  return who?.ref === 'fixed' ? (who.objects ?? []).map((o) => o.id) : [];
}

/**
 * The candidates that would get nothing new from `program` (of `source`): each already has, from that source, every lasting effect the program would give
 * it this turn. Empty when the program is not such an effect.
 */
export function alreadyGiven(ctx: Ctx, source: ObjectId | undefined, program: EffectProgram | undefined, candidates: readonly ObjectId[]): Set<ObjectId> {
  const out = new Set<ObjectId>();
  const spec = program?.targets[0];
  if (source === undefined || spec === undefined) return out;
  const words = program !== undefined && program.modes === undefined && program.steps.length > 0 && program.steps.every((st) => st.op === 'attach') ? grantedKeywords(ctx, source) : null;
  if (words !== null) {
    for (const id of candidates) if (words.every((w) => kw(ctx, id, w))) out.add(id);
    return out;
  }
  const wanted = lastingOnTarget(program, spec.id);
  if (wanted === null) return out;
  const all = ctx.state.continuousEffects ?? [];
  const records = all.filter((r) => r.source?.id === source && r.duration?.d === 'endOfTurn');
  for (const id of candidates) {
    const own = records.filter((r) => objectsOf(r).includes(id));
    // a later effect of another source on the object may have taken it away again ("loses flying"): a new copy would apply after it (CR 613.7)
    const latest = Math.max(-Infinity, ...own.map((r) => r.timestamp));
    if (all.some((r) => r.source?.id !== source && r.timestamp > latest && objectsOf(r).includes(id))) continue;
    const has = new Set(own.map((r) => withoutWho(r.effect as Lasting)));
    if (wanted.every((w) => has.has(w))) out.add(id);
  }
  return out;
}

/**
 * The candidates that already have every keyword an Aura or Equipment `source` gives, when that is all it gives ("Enchanted creature has flying." on a
 * creature with flying adds nothing, CR 702.9 and the like for each keyword). Empty when the source gives anything else.
 */
export function hasGrantedKeywords(ctx: Ctx, source: ObjectId, candidates: readonly ObjectId[]): Set<ObjectId> {
  const words = grantedKeywords(ctx, source);
  return new Set(words === null ? [] : candidates.filter((id) => words.every((w) => kw(ctx, id, w))));
}

/**
 * The keywords Equipment or an Aura gives the object it is attached to, when that is all its static abilities do ("Equipped creature has deathtouch and
 * lifelink."); null otherwise (a power change, a keyword that adds up or has a parameter, any other static ability).
 */
function grantedKeywords(ctx: Ctx, source: ObjectId): string[] | null {
  const o = ctx.view.objects[source];
  const statics = (o ? ctx.view.defs[o.defId]?.faces[o.face ?? 0]?.abilities ?? [] : []).filter((a) => a.kind === 'static');
  const words: string[] = [];
  for (const a of statics) {
    const effects = (a as { effects?: unknown[]; condition?: unknown }).effects ?? [];
    if ((a as { condition?: unknown }).condition !== undefined || effects.length === 0) return null;
    for (const e of effects as Lasting[]) {
      const who = (e as { affects?: { ref?: string } }).affects;
      if (who?.ref !== 'attachedTo' || Object.keys(e).some((k) => !['s', 'affects', 'mods'].includes(k)) || !idempotent(e)) return null;
      for (const m of e.mods ?? []) for (const x of (m as { add?: { keyword?: string }[] }).add ?? []) words.push(x.keyword!);
    }
  }
  // "hexproof from blue" reads as hexproof to the bot's keyword check: a creature with it would look as if it had plain hexproof (CR 702.11d-e)
  return words.length > 0 && !words.includes('hexproof') ? words : null;
}
