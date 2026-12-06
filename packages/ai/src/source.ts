/**
 * Finding the ability model behind a card, a spell on the stack or an ability on the stack (CR 113, 601.2, 602.2, 603.3), as the view shows it.
 */
import { findAbility, ptNumbers, type AbilityDef, type CardDef, type EffectProgram, type ObjectId, type Quantity, type TargetChoice } from '@openmtg/engine';
import { countedAs, modePrograms, programOf, summarizeWith, type Summary } from './intent';
import { battlefield, controller, type Ctx } from './context';
import { matchesFor } from './stakes';

/** The spell ability of a card face (an instant's or sorcery's effect, CR 113.3a). */
export function spellAbilityOf(def: CardDef | undefined, face: number): AbilityDef | undefined {
  return def?.faces[face]?.abilities.find((a) => a.kind === 'spell' || (a.kind === 'manual' && a.shape === 'spell'));
}

/** The ability definition of a spell or ability on the stack. */
export function stackAbility(ctx: Ctx, id: ObjectId): AbilityDef | undefined {
  const o = ctx.view.objects[id];
  const info = o?.stack;
  if (!o || !info) return undefined;
  if (info.kind === 'spell') return spellAbilityOf(ctx.view.defs[o.defId], info.face ?? 0);
  if (info.inline) return info.inline;
  const ref = info.abilityRef;
  if (!ref) return undefined;
  if (ref.source === 'printed' && ref.index >= 0) {
    const def = ctx.view.defs[o.defId] ?? (info.sourceId ? ctx.view.defs[ctx.view.objects[info.sourceId]?.defId ?? ''] : undefined);
    const a = def?.faces[ref.face]?.abilities[ref.index];
    if (a) return a;
  }
  if (info.sourceId && ref.key !== undefined && ctx.view.objects[info.sourceId]) {
    try { return findAbility(ctx.state, info.sourceId, ref.key)?.def; } catch { return undefined; }
  }
  return undefined;
}

/** The effect program of a stack object, and the programs of its modes. */
export function stackPrograms(ctx: Ctx, id: ObjectId): EffectProgram[] {
  const p = programOf(stackAbility(ctx, id));
  return p ? [p, ...modePrograms(p)] : [];
}

/** What a stack object does, summarized over its program and the modes that were chosen (all modes when none are recorded yet). */
export function stackSummary(ctx: Ctx, id: ObjectId): Summary {
  return countedAs(ctx.view.objects[id]?.controller, () => stackSummaryOf(ctx, id)); // its counts read from its controller's seat
}

function stackSummaryOf(ctx: Ctx, id: ObjectId): Summary {
  const p = programOf(stackAbility(ctx, id));
  const x = ctx.view.objects[id]?.stack?.x ?? 0;
  const read = stackQuantity(ctx, id);
  const s = summarizeWith(p, x, read);
  const modes = ctx.view.objects[id]?.stack?.modes;
  modePrograms(p).forEach((mp, i) => {
    if (modes && !modes.includes(i)) return;
    const m = summarizeWith(mp, x, read);
    s.uses.push(...m.uses);
    s.draws += m.draws; s.eachDraws += m.eachDraws; s.mayDraws += m.mayDraws;
    s.tokens += m.tokens; s.lifeGain += m.lifeGain; s.oppDamage += m.oppDamage; s.other += m.other;
    s.sweepDamage = Math.max(s.sweepDamage, m.sweepDamage);
    s.sweeps.push(...m.sweeps); s.losses.push(...m.losses); s.lifeSets.push(...m.lifeSets);
    s.manual ||= m.manual;
    if (m.massBoosts) (s.massBoosts ??= []).push(...m.massBoosts);
    if (m.selfPump) s.selfPump = m.selfPump;
    if (m.oppLoss) s.oppLoss = (s.oppLoss ?? 0) + m.oppLoss;
    if (m.oppPoison) s.oppPoison = (s.oppPoison ?? 0) + m.oppPoison;
  });
  return s;
}

/**
 * The quantities of a spell or ability on the stack the view can count (CR 608.2h): "the sacrificed creature's power" from the creature as it last
 * existed on the battlefield (CostsPaid.sacrificed, its last known information), "the number of Swamps you control" from the battlefield, read from
 * the side of the object's controller. Undefined for anything else.
 */
function stackQuantity(ctx: Ctx, id: ObjectId): (q: Quantity) => number | undefined {
  const o = ctx.view.objects[id];
  const who = controller(ctx, id) ?? o?.controller;
  return (q) => {
    const r = q as { q?: string; stat?: string; of?: { ref?: string; filter?: Record<string, unknown> } };
    if (r.q === 'stat' && (r.stat === 'power' || r.stat === 'toughness') && r.of?.ref === 'costSacrificed') {
      const sac = o?.stack?.costsPaid?.sacrificed?.[0];
      const c = sac !== undefined ? ctx.view.lki?.[sac]?.chars : undefined;
      const n = c ? ptNumbers(c)[r.stat] : undefined;
      return typeof n === 'number' ? Math.max(0, n) : undefined;
    }
    if (r.q === 'count' && r.of?.ref === 'each' && r.of.filter !== undefined && who && (r.of.filter['zone'] === undefined || r.of.filter['zone'] === 'battlefield')) {
      const f = r.of.filter as never;
      return ctx.view.players.flatMap((p) => battlefield(ctx, p.id)).filter((x) => matchesFor(ctx, x, f, who)).length;
    }
    return undefined;
  };
}

/** Damage the opponent's spells and abilities on the stack will deal to this object (CR 608.2). */
export function incomingDamage(ctx: Ctx, id: ObjectId): number {
  let n = 0;
  for (const sid of ctx.view.zones.stack) {
    const o = ctx.view.objects[sid];
    if (!o?.stack || o.controller === ctx.me) continue;
    const s = stackSummary(ctx, sid);
    for (const u of s.uses) {
      const chosen = chosenTargets(ctx, sid, u.spec.id);
      if (!chosen.some((t) => t.kind === 'object' && t.id === id)) continue;
      if (u.kind === 'damage') n += u.amount;
      if (u.kind === 'debuff') n += -u.amount;
      if (u.kind === 'destroy' || u.kind === 'exile') n += 1000;
    }
  }
  return n;
}

/** The targets chosen for one target spec of a stack object (CR 601.2c, 602.2b, 603.3d). */
export function chosenTargets(ctx: Ctx, sid: ObjectId, specId: string): TargetChoice[] {
  const idx = specIndex(ctx, sid, specId);
  return idx >= 0 ? ctx.view.objects[sid]?.stack?.targets[idx] ?? [] : [];
}

/** Index of a target spec among the specs of a stack object's programs (the order `StackInfo.targets` uses). */
function specIndex(ctx: Ctx, sid: ObjectId, specId: string): number {
  const specs = stackPrograms(ctx, sid).flatMap((p) => p.targets);
  const modes = ctx.view.objects[sid]?.stack?.modes;
  const p = programOf(stackAbility(ctx, sid));
  if (p?.modes && modes) {
    // CR 700.2: the targets of the chosen modes follow the main program's, in mode order.
    const ordered = [...p.targets, ...modes.flatMap((m) => p.modes!.options[m]?.program.targets ?? [])];
    return ordered.findIndex((t) => t.id === specId);
  }
  return specs.findIndex((t) => t.id === specId);
}

/**
 * "This spell deals damage equal to the sacrificed creature's power" (Fling; CR 601.2h, 608.2h): the damage the stack object would deal to each of its
 * chosen targets if `sacrificed` paid its cost, read from that creature's power now. Undefined when the object's effect does not read the sacrificed
 * creature's power or toughness.
 */
export function damageIfSacrificed(ctx: Ctx, sid: ObjectId, sacrificed: ObjectId): { target: TargetChoice; amount: number }[] | undefined {
  const o = ctx.view.objects[sid];
  const p = programOf(stackAbility(ctx, sid));
  if (!o?.stack || !p) return undefined;
  let reads = false;
  const c = ctx.chars(sacrificed);
  const s = countedAs(o.controller, () => summarizeWith(p, o.stack?.x ?? 0, (q) => {
    const r = q as { q?: string; stat?: string; of?: { ref?: string } };
    if (r.q !== 'stat' || (r.stat !== 'power' && r.stat !== 'toughness') || r.of?.ref !== 'costSacrificed' || !c) return undefined;
    reads = true;
    return Math.max(0, ptNumbers(c)[r.stat] ?? 0);
  }));
  if (!reads) return undefined;
  return s.uses.filter((u) => u.kind === 'damage').flatMap((u) => chosenTargets(ctx, sid, u.spec.id).map((target) => ({ target, amount: u.amount })));
}
