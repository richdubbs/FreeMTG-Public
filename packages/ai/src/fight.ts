/**
 * A small combat simulator (CR 510): who dies when one attacker meets its blockers, with first strike and double strike (CR 702.7, 702.4), deathtouch
 * (CR 702.2), trample (CR 702.19), indestructible (CR 702.12) and damage already marked. An estimate for planning only; the engine does the real thing.
 */
import { hasQuality, regenerationAvailable, type ObjectId } from '@openmtg/engine';
import { assignsByToughness, controller, kw, pt, type Ctx, umbraArmored } from './context';
import { programOf, qty } from './intent';
import { manaUnitsBy, payable } from './mana';
import { equipmentLent, value } from './value';

export interface Fighter {
  id: ObjectId;
  power: number;
  toughness: number;
  damage: number;
  first: boolean;
  double: boolean;
  deathtouch: boolean;
  trample: boolean;
  indestructible: boolean;
  lifelink: boolean;
  /** Damage to a player is poison counters instead of life loss (CR 702.90b). Against creatures it is -1/-1 counters, as lethal as damage (CR 702.90c). */
  infect: boolean;
  /** Total toxic value: poison counters on top of the damage to a player (CR 702.164c). */
  toxic: number;
  value: number;
  /** +N/+N it gets once it blocks (bushido, CR 702.45a; "whenever ~ blocks, ~ gets +N/+N"), and once it becomes blocked. */
  asBlocker?: { power: number; toughness: number };
  asBlocked?: { power: number; toughness: number };
  /** What the other creature's block triggers read of it: colors, types, subtypes and keywords. */
  traits?: Traits;
  /** Flanking instances (CR 702.25a, 702.25b): each blocking creature without flanking gets -1/-1 per instance. */
  flanking?: number;
  /** Total rampage N (CR 702.23a, 702.23b): +N/+N for each creature blocking it beyond the first. */
  rampage?: number;
  /** Block pumps that apply only against some creatures ("blocks or becomes blocked by one or more blue and/or black creatures"). */
  pumpsVs?: readonly PumpVs[];
  /** "When ~ blocks a creature / becomes blocked by a creature, destroy that creature (and ~)", now or at end of combat. */
  kills?: readonly BlockKill[];
  /** The qualities it has protection from ("color:R", "everything"): damage from a source with one is prevented (CR 702.16e). */
  prot?: readonly string[];
  /** What another creature's protection reads of it as a damage source (CR 702.16a). */
  source?: SourceTraits;
  /**
   * A regeneration shield it has or can get before damage (CR 701.19a): its own "{cost}: Regenerate ~" with the mana open, or a shield already up. The first
   * time it would be destroyed it survives instead, its damage is removed and it is removed from combat (CR 701.19a, 506.4), so it deals no more damage.
   */
  regen?: boolean;
}

export interface SourceTraits { colors: readonly string[]; types: readonly string[]; subtypes: readonly string[]; supertypes: readonly string[]; manaValue?: number; onBattlefield: boolean }

/** Is damage `from` would deal to `to` prevented by a protection `to` has (CR 702.16e)? */
export const shielded = (to: Fighter, from: Fighter): boolean =>
  from.source !== undefined && (to.prot ?? []).some((q) => hasQuality(from.source!, q));

export interface Traits { colors: readonly string[]; types: readonly string[]; subtypes: readonly string[]; keywords: readonly string[] }
type Filter = Readonly<Record<string, unknown>>;
export interface PumpVs { on: 'blocks' | 'blocked'; vs: Filter; power: number; toughness: number; /** once for each such blocker (CR 509.3d), not once if any (CR 509.3c) */ each: boolean }
export interface BlockKill { on: 'blocks' | 'blocked'; vs?: Filter; other: boolean; self: boolean; /** at end of combat (after damage) rather than before damage */ late: boolean }

/** What one creature's combat damage to a player does: life lost and poison counters (CR 120.3a-b, 702.90b, 702.164c). */
export function toPlayer(f: Fighter, damage: number): { life: number; poison: number } {
  if (damage <= 0) return { life: 0, poison: 0 };
  const hits = f.double ? 2 : 1;
  return { life: f.infect ? 0 : damage, poison: (f.infect ? damage : 0) + f.toxic * hits };
}

export function fighter(ctx: Ctx, id: ObjectId, boost: { power: number; toughness: number } = { power: 0, toughness: 0 }): Fighter {
  const { power, toughness } = pt(ctx, id);
  // `value`: what a trade loses, the creature but not its Equipment, which stays on the battlefield (CR 301.5c)
  // the damage it assigns is its toughness under Felothar the Steadfast or Doran (CR 510.1a): a boost to its toughness then adds to that damage
  const hit = assignsByToughness(ctx, id) ? toughness + boost.toughness : power + boost.power;
  return {
    id, power: Math.max(0, hit), toughness: toughness + boost.toughness, damage: ctx.view.objects[id]?.damage ?? 0,
    first: kw(ctx, id, 'first strike'), double: kw(ctx, id, 'double strike'), deathtouch: kw(ctx, id, 'deathtouch'), trample: kw(ctx, id, 'trample'),
    indestructible: kw(ctx, id, 'indestructible') || umbraArmored(ctx, id), lifelink: kw(ctx, id, 'lifelink'), infect: kw(ctx, id, 'infect'), toxic: toxicValue(ctx, id),
    value: Math.max(1, value(ctx, id) - equipmentLent(ctx, id)), traits: traitsOf(ctx, id), ...protOf(ctx, id), ...(canRegenerate(ctx, id) ? { regen: true } : {}),
    ...(inBlock(ctx, id) ? { kills: blockKills(ctx, id).filter((k) => k.late) } : {
      asBlocker: blockPump(ctx, id, 'blocks'), asBlocked: blockPump(ctx, id, 'becomesBlocked'), pumpsVs: pumpsVs(ctx, id), kills: blockKills(ctx, id),
      flanking: keywordCount(ctx, id, 'flanking'), rampage: rampageTotal(ctx, id),
    }),
  };
}

/**
 * A regeneration shield already up (CR 701.19a), or the creature's own "Regenerate ~" ability (no tap, no other cost part) whose mana its controller's
 * untapped sources can pay now: one shield is assumed, as one activation is all most boards allow before damage.
 */
function canRegenerate(ctx: Ctx, id: ObjectId): boolean {
  try { if (regenerationAvailable(ctx.state, id)) return true; } catch { /* a view the reader can't read: no shield */ }
  const c = ctx.chars(id);
  const who = controller(ctx, id);
  if (!c || who === null) return false;
  let units: string[][] | undefined;
  for (const ab of c.abilities) {
    const d = ab.def;
    if (d.kind !== 'activated' || d.cost.tap || d.cost.untap || (d.cost.other ?? []).length > 0) continue;
    const steps = programOf(d)?.steps ?? [];
    if (steps.length === 0 || !steps.every((st) => st.op === 'regenerate' && (st.what as { ref?: string }).ref === 'self')) continue;
    const pool = (ctx.view.players.find((p) => p.id === who)?.manaPool ?? []).map((u) => [u.type as string]);
    units ??= [...pool, ...manaUnitsBy(ctx, ctx.state, who).filter((x) => x.id !== id).flatMap((x) => x.units.map((u) => [...u]))];
    if (payable(units, (d.cost.mana ?? []).filter((m) => m.kind !== 'variable'))) return true;
  }
  return false;
}

function protOf(ctx: Ctx, id: ObjectId): { prot?: string[]; source?: SourceTraits } {
  const c = ctx.chars(id);
  if (!c) return {};
  const prot = (c.keywords ?? []).flatMap((k) => (k.keyword === 'protection' && typeof k.quality === 'string' ? [k.quality] : []));
  const source: SourceTraits = { colors: c.colors, types: c.types, subtypes: c.subtypes, supertypes: c.supertypes, manaValue: c.manaValue, onBattlefield: true };
  return prot.length > 0 ? { prot, source } : { source };
}

function traitsOf(ctx: Ctx, id: ObjectId): Traits | undefined {
  const c = ctx.chars(id);
  if (!c) return undefined;
  return { colors: c.colors, types: c.types, subtypes: c.subtypes, keywords: (c.keywords ?? []).map((k) => k.keyword) };
}

/** Instances of a keyword: its expanded triggers when the abilities carry them, else the keyword entries. */
function keywordCount(ctx: Ctx, id: ObjectId, keyword: string): number {
  const c = ctx.chars(id);
  if (!c) return 0;
  const expanded = c.abilities.filter((ab) => ab.def.kind === 'triggered' && ab.def.prov?.id === keyword).length;
  return expanded > 0 ? expanded : (c.keywords ?? []).filter((k) => k.keyword === keyword).length;
}

/** Sum of a creature's rampage N (CR 702.23b: each instance triggers separately). */
function rampageTotal(ctx: Ctx, id: ObjectId): number {
  return (ctx.chars(id)?.keywords ?? []).reduce((n, k) => n + (k.keyword === 'rampage' ? qty(k.amount) : 0), 0);
}

interface TriggerShape { kind: string; interveningIf?: unknown; trigger?: { on?: readonly Record<string, unknown>[]; if?: unknown; batch?: boolean }; effect?: { targets?: readonly unknown[]; steps?: readonly Record<string, unknown>[] } }

/** The block events of a trigger with no condition: each with the filter on the other creature (undefined: any creature). */
function blockEvents(d: TriggerShape): { on: 'blocks' | 'blocked'; vs: Filter | undefined }[] {
  if (d.kind !== 'triggered' || !d.trigger?.on || d.trigger.if !== undefined || d.interveningIf !== undefined || (d.effect?.targets?.length ?? 0) > 0) return [];
  const out: { on: 'blocks' | 'blocked'; vs: Filter | undefined }[] = [];
  for (const t of d.trigger.on) {
    if ((t as { if?: unknown }).if !== undefined) return [];
    if (t['ev'] === 'blocks' && isSelf(t['blocker'])) out.push({ on: 'blocks', vs: t['attacker'] as Filter | undefined });
    else if (t['ev'] === 'becomesBlocked' && isSelf(t['attacker'])) out.push({ on: 'blocked', vs: t['by'] as Filter | undefined });
    else return [];
  }
  return out;
}

/** The +N/+N of a trigger whose only step pumps the creature itself, or undefined. */
function selfPump(d: TriggerShape): { power: number; toughness: number } | undefined {
  const steps = d.effect?.steps ?? [];
  if (steps.length !== 1 || steps[0]!['op'] !== 'effect') return undefined;
  let power = 0;
  let toughness = 0;
  for (const e of (steps[0]!['effects'] as readonly { s?: string; affects?: { ref?: string }; mods?: readonly { layer?: string; power?: unknown; toughness?: unknown }[] }[] | undefined) ?? []) {
    if (e.s !== 'continuous' || e.affects?.ref !== 'self') return undefined;
    for (const m of e.mods ?? []) {
      if (m.layer !== '7c' || typeof (m.power ?? 0) !== 'number' || typeof (m.toughness ?? 0) !== 'number') return undefined;
      power += (m.power as number | undefined) ?? 0;
      toughness += (m.toughness as number | undefined) ?? 0;
    }
  }
  return power === 0 && toughness === 0 ? undefined : { power, toughness };
}

/** Block pumps that name the other creature ("by one or more blue and/or black creatures", "by a creature with flying"). */
function pumpsVs(ctx: Ctx, id: ObjectId): PumpVs[] | undefined {
  const c = ctx.chars(id);
  if (!c) return undefined;
  const out: PumpVs[] = [];
  for (const ab of c.abilities) {
    const d = ab.def as TriggerShape;
    const evs = blockEvents(d);
    if (evs.length === 0) continue;
    const p = selfPump(d);
    if (!p) continue;
    for (const e of evs) if (e.vs !== undefined) out.push({ on: e.on, vs: e.vs, ...p, each: e.on === 'blocked' && d.trigger?.batch !== true });
  }
  return out.length > 0 ? out : undefined;
}

/**
 * "When ~ blocks a creature, destroy that creature and ~" (Loyal Sentry, Alaborn Zealot), "whenever ~ blocks or becomes blocked by a creature, destroy that
 * creature" (Engulfing Slagwurm) and the same "at end of combat" (Cockatrice, Defiant Vanguard). Only destroy steps (and steps that change no creature,
 * such as gaining life) are read; any other shape is left out of the estimate.
 */
function blockKills(ctx: Ctx, id: ObjectId): BlockKill[] {
  const c = ctx.chars(id);
  if (!c) return [];
  const out: BlockKill[] = [];
  for (const ab of c.abilities) {
    const d = ab.def as TriggerShape;
    const evs = blockEvents(d);
    if (evs.length === 0) continue;
    let steps = d.effect?.steps ?? [];
    let late = false;
    if (steps.length === 1 && steps[0]!['op'] === 'delay' && (steps[0]!['when'] as { at?: string } | undefined)?.at === 'endOfCombat') {
      steps = (steps[0]!['do'] as readonly Record<string, unknown>[] | undefined) ?? [];
      late = true;
    }
    const destroys = steps.filter((st) => st['op'] === 'destroy');
    if (destroys.length !== 1 || steps.some((st) => st['op'] !== 'destroy' && st['op'] !== 'gainLife')) continue;
    for (const e of evs) {
      const who = destroyed(destroys[0]!['what'], e.on);
      if (who && (who.other || who.self)) out.push({ on: e.on, ...(e.vs !== undefined && !onlyCreature(e.vs) ? { vs: e.vs } : {}), ...who, late });
    }
  }
  return out;
}

/** Which of the two creatures a destroy step's object reference names, from the trigger's point of view; null for anything else. */
function destroyed(what: unknown, on: 'blocks' | 'blocked'): { other: boolean; self: boolean } | null {
  const r = what as { ref?: string; role?: string; of?: readonly unknown[]; filter?: Record<string, unknown> } | undefined;
  if (!r) return null;
  if (r.ref === 'union') {
    let other = false;
    let self = false;
    for (const x of r.of ?? []) { const w = destroyed(x, on); if (!w) return null; other ||= w.other; self ||= w.self; }
    return { other, self };
  }
  if (r.ref === 'self') return { other: false, self: true };
  if (r.ref === 'event') {
    const mine = on === 'blocks' ? 'blocker' : 'attacker';
    if (r.role === mine) return { other: false, self: true };
    if (r.role === 'object' || r.role === (on === 'blocks' ? 'attacker' : 'blocker')) return { other: true, self: false };
    return null;
  }
  // "all creatures it blocked this turn" (Defiant Vanguard)
  if (r.ref === 'each' && on === 'blocks' && r.filter && 'blockedWithThisTurn' in r.filter) return { other: true, self: false };
  return null;
}

const onlyCreature = (f: Filter): boolean => Object.keys(f).length === 1 && Array.isArray(f['types']) && (f['types'] as unknown[]).length === 1 && (f['types'] as unknown[])[0] === 'Creature';

/** Whether the creature matches a block trigger's filter on the other creature; a filter with any other part does not match (fail closed). */
function matches(f: Fighter, vs: Filter | undefined): boolean {
  if (vs === undefined) return true;
  const t = f.traits;
  if (!t) return false;
  for (const [k, v] of Object.entries(vs)) {
    const list = Array.isArray(v) ? (v as string[]) : [];
    if (k === 'types') { if (!list.every((x) => t.types.includes(x))) return false; }
    else if (k === 'colors') { if (!list.some((x) => t.colors.includes(x))) return false; }
    else if (k === 'subtypes') { if (!list.some((x) => t.subtypes.includes(x))) return false; }
    else if (k === 'notSubtypes') { if (list.some((x) => t.subtypes.includes(x))) return false; }
    else if (k === 'keyword') { if (!t.keywords.includes(v as string)) return false; }
    else if (k === 'notKeyword') { if (t.keywords.includes(v as string)) return false; }
    else return false;
  }
  return true;
}

/**
 * What a creature gets when it blocks or becomes blocked: its bushido (CR 702.45a, every instance added) and the "whenever ~ blocks / becomes blocked,
 * ~ gets +N/+N until end of turn" triggers with no condition on the other creature.
 */
function blockPump(ctx: Ctx, id: ObjectId, ev: 'blocks' | 'becomesBlocked'): { power: number; toughness: number } | undefined {
  const c = ctx.chars(id);
  if (!c) return undefined;
  let power = 0;
  let toughness = 0;
  // bushido (CR 702.45a) is a triggered ability among the others; the keyword alone is counted only when no such ability carries it
  const bushidoTrigger = c.abilities.some((ab) => ab.def.kind === 'triggered' && ab.def.prov?.id === 'bushido');
  if (!bushidoTrigger) for (const k of c.keywords ?? []) if (k.keyword === 'bushido') { const n = qty(k.amount); power += n; toughness += n; }
  for (const ab of c.abilities) {
    const d = ab.def as { kind: string; trigger?: { on?: readonly Record<string, unknown>[] }; effect?: { targets?: readonly unknown[]; steps?: readonly Record<string, unknown>[] } };
    if (d.kind !== 'triggered' || !d.trigger?.on || (d.effect?.targets?.length ?? 0) > 0) continue;
    const on = d.trigger.on.find((t) => t['ev'] === ev && (ev === 'blocks' ? isSelf(t['blocker']) && t['attacker'] === undefined : isSelf(t['attacker']) && t['by'] === undefined));
    if (!on || (on as { if?: unknown }).if !== undefined || (d.trigger as { if?: unknown }).if !== undefined || (d as { interveningIf?: unknown }).interveningIf !== undefined) continue;
    const steps = d.effect?.steps ?? [];
    if (steps.length !== 1 || steps[0]!['op'] !== 'effect') continue;
    for (const e of (steps[0]!['effects'] as readonly { s?: string; affects?: { ref?: string }; mods?: readonly { layer?: string; power?: unknown; toughness?: unknown }[] }[] | undefined) ?? []) {
      if (e.s !== 'continuous' || e.affects?.ref !== 'self') continue;
      for (const m of e.mods ?? []) if (m.layer === '7c' && typeof m.power === 'number' && typeof m.toughness === 'number') { power += m.power; toughness += m.toughness; }
    }
  }
  return power === 0 && toughness === 0 ? undefined : { power, toughness };
}

/** A creature already in a block: its block pump has triggered (and, resolved, is in its power and toughness), so the estimate adds none. */
function inBlock(ctx: Ctx, id: ObjectId): boolean {
  const combat = ctx.view.combat;
  if (!combat) return false;
  return combat.blockers.some((b) => b.id === id) || combat.attackers.some((a) => a.id === id && a.blocked);
}

const isSelf = (f: unknown): boolean => (f as { self?: boolean } | undefined)?.self === true && Object.keys(f as object).length === 1;

const pumped = (f: Fighter, p: { power: number; toughness: number } | undefined): Fighter =>
  p === undefined ? f : { ...f, power: Math.max(0, f.power + p.power), toughness: f.toughness + p.toughness };

/** The sum of a creature's toxic N values (CR 702.164b). */
function toxicValue(ctx: Ctx, id: ObjectId): number {
  return (ctx.chars(id)?.keywords ?? []).reduce((n, k) => n + (k.keyword === 'toxic' ? qty(k.amount) : 0), 0);
}

/** Damage that destroys `f` (CR 704.5g, 704.5h): its remaining toughness, or 1 from a deathtouch source. */
const lethalFrom = (f: Fighter, src: Fighter): number => (src.deathtouch ? 1 : Math.max(1, f.toughness - f.damage));

export interface Outcome {
  attackerDies: boolean;
  /** Blockers the attacker destroys. */
  killed: ObjectId[];
  /** Damage that goes through to the player (trample) or, unblocked, the attacker's whole damage. */
  through: number;
}

/**
 * One attacker against its blockers. The attacker divides its damage to destroy the most valuable blockers first (CR 510.1c), trampling over what is left
 * (CR 702.19b); the blockers all hit the attacker.
 */
export function fight(attacker: Fighter, blocking: readonly Fighter[]): Outcome {
  if (blocking.length === 0) return { attackerDies: false, killed: [], through: attacker.power * (attacker.double ? 2 : 1) };
  // CR 702.45a, 509.1h: the block happens before any damage, so bushido and "whenever ~ blocks / becomes blocked" pumps count
  let att = pumped(attacker, attacker.asBlocked);
  for (const p of attacker.pumpsVs ?? []) {
    if (p.on !== 'blocked') continue;
    const n = blocking.filter((b) => matches(b, p.vs)).length;
    const times = p.each ? n : Math.min(1, n);
    if (times > 0) att = pumped(att, { power: p.power * times, toughness: p.toughness * times });
  }
  const ramp = (attacker.rampage ?? 0) * (blocking.length - 1); // CR 702.23a
  if (ramp > 0) att = pumped(att, { power: ramp, toughness: ramp });
  const flank = attacker.flanking ?? 0; // CR 702.25a: each blocking creature without flanking gets -1/-1
  let blockers = blocking.map((b) => {
    let x = pumped(b, b.asBlocker);
    for (const p of b.pumpsVs ?? []) if (p.on === 'blocks' && matches(attacker, p.vs)) x = pumped(x, p);
    if (flank > 0 && !(b.traits?.keywords.includes('flanking') ?? false)) x = pumped(x, { power: -flank, toughness: -flank });
    return x;
  });
  // "destroy that creature" block triggers (CR 603.2, 509.1h, 701.8a): before damage, or at end of combat (CR 511.2) after it
  const gone = new Set<ObjectId>();
  const late = new Set<ObjectId>();
  const doom = (f: Fighter, isLate: boolean): void => { if (!f.indestructible) (isLate ? late : gone).add(f.id); };
  for (const b of blockers) {
    for (const k of b.kills ?? []) if (k.on === 'blocks' && matches(attacker, k.vs)) { if (k.other) doom(att, k.late); if (k.self) doom(b, k.late); }
    for (const k of attacker.kills ?? []) if (k.on === 'blocked' && matches(b, k.vs)) { if (k.other) doom(b, k.late); if (k.self) doom(att, k.late); }
  }
  // CR 704.5f, 704.5g: a creature with toughness 0 or less, or with damage marked at least its toughness (a flanked 1/1), dies before combat damage
  for (const b of blockers) if (b.toughness <= 0 || (b.damage >= b.toughness && !b.indestructible)) gone.add(b.id);
  if (att.toughness <= 0 || (att.damage >= att.toughness && !att.indestructible)) gone.add(att.id);
  const before = blockers.filter((b) => gone.has(b.id)).map((b) => b.id);
  if (gone.has(att.id)) return { attackerDies: true, killed: blockers.filter((b) => gone.has(b.id) || late.has(b.id)).map((b) => b.id), through: 0 };
  blockers = blockers.filter((b) => !gone.has(b.id));
  if (blockers.length === 0) return { attackerDies: late.has(att.id), killed: before, through: att.trample ? att.power * (att.double ? 2 : 1) : 0 }; // CR 702.19e
  const alive = new Set(blockers.map((b) => b.id));
  const marked = new Map<ObjectId, number>(blockers.map((b) => [b.id, 0]));
  let attDamage = 0;
  let attDead = false;
  let through = 0;
  // CR 701.19a: a creature that regenerates is removed from combat and deals no more combat damage
  const saved = new Set<ObjectId>();
  const attackerHits = (): void => {
    let left = att.power;
    // CR 702.16e: damage to a blocker with protection from the attacker is prevented, so the attacker aims at the others first; a trampler still
    // assigns lethal damage to each before any goes through (CR 702.19b), and the damage it gives a shielded one is not marked
    const live = [...blockers].filter((b) => alive.has(b.id));
    const order = live.filter((b) => !shielded(b, att)).sort((a, b) => b.value - a.value);
    for (const b of order) {
      const need = Math.max(0, lethalFrom(b, att) - marked.get(b.id)!);
      if (need <= left) { marked.set(b.id, marked.get(b.id)! + need); left -= need; }
    }
    if (att.trample) { for (const b of live) if (shielded(b, att)) left -= Math.min(left, Math.max(0, lethalFrom(b, att) - marked.get(b.id)!)); through += left; }
    else if (order.length > 0) marked.set(order[0]!.id, marked.get(order[0]!.id)! + left);
  };
  const blockersHit = (strikers: readonly Fighter[]): void => {
    for (const b of strikers) {
      if (!alive.has(b.id) || shielded(att, b)) continue; // CR 702.16e
      attDamage += b.power;
      if (b.deathtouch && b.power > 0) attDead = true;
    }
  };
  const settle = (): void => {
    for (const b of blockers) {
      if (!alive.has(b.id) || b.indestructible || marked.get(b.id)! < lethalFrom(b, att)) continue;
      alive.delete(b.id);
      if (b.regen) saved.add(b.id);
    }
    if (saved.has(att.id)) return;
    attDead = !att.indestructible && (attDead || attDamage >= att.toughness - att.damage);
    if (attDead && att.regen) { attDead = false; saved.add(att.id); }
  };
  const hasFirstStep = att.first || att.double || blockers.some((b) => b.first || b.double);
  if (hasFirstStep) {
    if (att.first || att.double) attackerHits();
    blockersHit(blockers.filter((b) => b.first || b.double));
    settle();
    if (!attDead && !saved.has(att.id) && !att.first) attackerHits();
    if (!attDead && !saved.has(att.id)) blockersHit(blockers.filter((b) => !b.first));
    settle();
  } else {
    attackerHits();
    blockersHit(blockers);
    settle();
  }
  return { attackerDies: attDead || late.has(att.id), killed: [...before, ...blockers.filter((b) => (!alive.has(b.id) && !saved.has(b.id)) || late.has(b.id)).map((b) => b.id)], through };
}

/** Net value of one attacker meeting these blockers, from the attacker's side: blockers killed minus the attacker if it dies. */
export function fightGain(att: Fighter, blockers: readonly Fighter[]): number {
  const o = fight(att, blockers);
  const killed = blockers.filter((b) => o.killed.includes(b.id)).reduce((n, b) => n + b.value, 0);
  return killed - (o.attackerDies ? att.value : 0);
}
