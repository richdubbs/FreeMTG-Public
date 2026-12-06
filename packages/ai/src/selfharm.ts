/**
 * Effects that hurt the bot by the numbers they give rather than by a target: a life total exchanged or set (CR 119.5, 701.12), its own creatures' base
 * power and toughness set (CR 613.4b, 704.5f), the two options of a villainous choice it faces (CR 701.55a), and, in combat, attack triggers that make
 * the attacking player lose life (CR 508.1, 603.2) and blockers that can block more than one creature (CR 509.1a).
 */
import type { EffectProgram, EffectStep, ObjectFilter, ObjectId, ObjRef, PlayerId, PlayerRef, Quantity, Ref } from '@openmtg/engine';
import { battlefield, controller, creatures, life, pt, stackTop, type Ctx } from './context';
import { qty } from './intent';
import { stackAbility } from './source';
import { programOf } from './intent';
import { value } from './value';

/** A filter read the simple way: card types, `anyOf` of them, controller and owner "you", zones; any other key matches nothing (an under-count). */
function matches(ctx: Ctx, id: ObjectId, f: ObjectFilter | undefined, me: PlayerId): boolean {
  if (!f) return true;
  const known = new Set(['types', 'allTypes', 'anyOf', 'controller', 'owner', 'zone', 'isCard']);
  if (Object.keys(f).some((k) => !known.has(k))) return false;
  const c = ctx.chars(id);
  if (!c) return false;
  const o = ctx.view.objects[id];
  const ff = f as ObjectFilter & { types?: readonly string[]; anyOf?: readonly ObjectFilter[]; controller?: unknown; owner?: unknown; isCard?: boolean };
  if (ff.types && !ff.types.some((t) => (c.types as readonly string[]).includes(t))) return false;
  const all = (f as { allTypes?: readonly string[] }).allTypes;
  if (all && !all.every((t) => (c.types as readonly string[]).includes(t))) return false;
  if (ff.anyOf && !ff.anyOf.some((g) => matches(ctx, id, { ...g, ...(ff.owner !== undefined ? { owner: ff.owner } : {}) } as ObjectFilter, me))) return false;
  if (ff.controller !== undefined && (ff.controller !== 'you' || (controller(ctx, id) ?? o?.owner) !== me)) return false;
  if (ff.owner !== undefined && (ff.owner !== 'you' || o?.owner !== me)) return false;
  if (ff.isCard && (o?.kind === 'token' || ctx.view.defs[o?.defId ?? '']?.isToken)) return false;
  return true;
}

/** The objects of an "each" reference in the zones its filter names (the battlefield when none), as the bot can see them. */
export function eachObjects(ctx: Ctx, r: ObjRef, me: PlayerId): ObjectId[] | null {
  if (r.ref !== 'each') return null;
  const f = (r as { filter?: ObjectFilter }).filter;
  const z = (f as { zone?: string | readonly string[] } | undefined)?.zone;
  const zones = z === undefined ? ['battlefield'] : typeof z === 'string' ? [z] : [...z];
  const ids: ObjectId[] = [];
  for (const zone of zones) {
    if (zone === 'battlefield') ids.push(...ctx.view.zones.battlefield);
    else {
      const held = (ctx.view.zones as unknown as Record<string, unknown>)[zone];
      if (Array.isArray(held)) ids.push(...(held as ObjectId[]));
      else if (held && typeof held === 'object') for (const v of Object.values(held as Record<string, ObjectId[]>)) ids.push(...v);
    }
  }
  const rest = f ? (({ zone: _z, ...o }) => o)(f as ObjectFilter & { zone?: unknown }) : undefined;
  return ids.filter((id) => matches(ctx, id, rest as ObjectFilter | undefined, me));
}

/** The number a quantity gives, for the few kinds the bot reads (plain numbers, counts, power/toughness sums, life totals); null when unknown. */
function amount(ctx: Ctx, q: Quantity, me: PlayerId): number | null {
  if (typeof q === 'number') return q;
  if (typeof q !== 'object' || q === null) return null;
  const v = q as { q: string; of?: unknown; stat?: string; sum?: boolean };
  if (v.q === 'count') {
    const ids = eachObjects(ctx, v.of as ObjRef, me);
    return ids === null ? null : ids.length;
  }
  if (v.q === 'stat' && v.sum === true && (v.stat === 'power' || v.stat === 'toughness')) {
    const ids = eachObjects(ctx, v.of as ObjRef, me);
    return ids === null ? null : ids.reduce((n, id) => n + pt(ctx, id)[v.stat as 'power' | 'toughness'], 0);
  }
  if (v.q === 'life' && (v.of as PlayerRef | undefined)?.ref === 'you') return life(ctx, me);
  return null;
}

/** Whose creatures an `affects` reference names: the bot's own ones ("creatures you control"), or null. */
function ownCreatures(ctx: Ctx, r: Ref, me: PlayerId): ObjectId[] | null {
  if ((r as ObjRef).ref !== 'each') return null;
  const f = (r as { filter?: ObjectFilter & { controller?: unknown; types?: readonly string[] } }).filter;
  if (f?.controller !== 'you' || !f.types?.includes('Creature')) return null;
  if (Object.keys(f).some((k) => k !== 'controller' && k !== 'types')) return null; // a narrower set: not judged on the whole board
  return creatures(ctx, me);
}

/**
 * Whether one step, done by the bot (`me` is "you"), leaves it worse off by the numbers: its life total exchanged with a smaller power or set lower
 * (CR 119.5, 701.12a), or its creatures' base power and toughness set so they die or shrink (CR 613.4b, 704.5f). A number the bot can't read counts as
 * harm for a life total set (it would be guessing at its own life).
 */
function harmsSelf(ctx: Ctx, st: EffectStep, source: ObjectId | null, me: PlayerId): boolean {
  if (st.op === 'exchange' && (st.what === 'lifePower' || st.what === 'lifeToughness')) {
    const you = (st.a as PlayerRef).ref === 'you' ? st.b : (st.b as PlayerRef).ref === 'you' ? st.a : null;
    if (you === null) return false;
    const id = (you as ObjRef).ref === 'self' ? source : null;
    if (id === null || !ctx.view.objects[id]) return true;
    const p = pt(ctx, id);
    return (st.what === 'lifePower' ? p.power : p.toughness) < life(ctx, me);
  }
  if (st.op === 'setLife' && st.who.ref === 'you') {
    const n = amount(ctx, st.value, me);
    return n === null || n < life(ctx, me);
  }
  if (st.op === 'effect') {
    for (const e of st.effects) {
      if (e.s !== 'continuous') continue;
      const mine = ownCreatures(ctx, e.affects as Ref, me);
      if (mine === null || mine.length === 0) continue;
      for (const m of e.mods) {
        if (m.layer !== '7b' || m.power === undefined || m.toughness === undefined) continue;
        const p = amount(ctx, m.power as Quantity, me);
        const t = amount(ctx, m.toughness as Quantity, me);
        if (p === null || t === null) continue; // a number the bot can't read ({X}): not judged here
        if (t <= 0) return true;
        const change = mine.reduce((n, id) => { const now = pt(ctx, id); return n + (p - now.power) + (t - now.toughness); }, 0);
        if (change < 0) return true;
      }
    }
  }
  return false;
}

/** The steps the bot would do for sure (not inside "you may", a condition or a choice), the ones `selfHarm` weighs. */
function sureSteps(steps: readonly EffectStep[]): EffectStep[] {
  return steps.filter((st) => st.op !== 'may' && st.op !== 'if' && st.op !== 'pay');
}

/** A spell or ability of the bot's whose sure effect only hurts it by the numbers: not cast or activated (CR 119.5, 613.4b). */
export function selfHarm(ctx: Ctx, program: EffectProgram | undefined, source: ObjectId | null): boolean {
  if (!program) return false;
  return sureSteps(program.steps).some((st) => harmsSelf(ctx, st, source, ctx.me));
}

/** The "you may" steps of the resolving object, every one of whose optional part hurts the bot by the numbers: declined (CR 608.2d, 603.5). */
export function optionalSelfHarm(ctx: Ctx): boolean {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return false;
  const program = programOf(stackAbility(ctx, top));
  if (!program) return false;
  const mays: EffectStep[] = [];
  const find = (steps: readonly EffectStep[]): void => {
    for (const st of steps) {
      if (st.op === 'may' && st.who.ref === 'you' && st.villainous !== true) mays.push(st);
      if (st.op === 'if') { find(st.then); find(st.else ?? []); }
    }
  };
  find(program.steps);
  const source = ctx.view.objects[top]?.stack?.sourceId ?? null;
  return mays.length > 0 && mays.every((m) => m.op === 'may' && m.do.some((st) => harmsSelf(ctx, st, source, ctx.me)));
}

// ---- a villainous choice ----------------------------------------------------------------------------------------------------------------------

/** What one option costs the bot facing the choice, in card points; Infinity when it loses the game (CR 704.5a). */
function optionCost(ctx: Ctx, steps: readonly EffectStep[], caster: PlayerId | null): number {
  let lost = 0;
  let cost = 0;
  const myLife = life(ctx, ctx.me);
  const opponentsYou = (r: PlayerRef | Ref | undefined): boolean => (r as PlayerRef | undefined)?.ref === 'you' && caster !== null && caster !== ctx.me;
  const cheapest = (f: ObjectFilter | undefined): number => {
    const mine = battlefield(ctx, ctx.me).filter((id) => matches(ctx, id, f ? (({ zone: _z, owner: _o, controller: _c, ...o }) => o)(f as ObjectFilter & { zone?: unknown; owner?: unknown; controller?: unknown }) as ObjectFilter : undefined, ctx.me));
    return mine.length === 0 ? 0 : Math.min(...mine.map((id) => value(ctx, id)));
  };
  const dearest = (f: ObjectFilter | undefined): number => {
    const mine = battlefield(ctx, ctx.me).filter((id) => matches(ctx, id, f ? (({ zone: _z, owner: _o, controller: _c, ...o }) => o)(f as ObjectFilter & { zone?: unknown; owner?: unknown; controller?: unknown }) as ObjectFilter : undefined, ctx.me));
    return mine.length === 0 ? 4 : Math.max(...mine.map((id) => value(ctx, id)));
  };
  for (const st of steps) {
    switch (st.op) {
      case 'loseLife': if (!opponentsYou(st.who)) lost += qty(st.amount); else cost -= qty(st.amount) * 0.3; break;
      case 'damage': {
        const to = st.to as { ref?: string; filter?: unknown };
        if (to.ref === 'target' || to.ref === 'self' || to.filter !== undefined) { cost += 2; break; } // damage to an object, not to the bot
        if (opponentsYou(st.to)) break;
        // "each artifact creature you control deals 1 damage" (`perSource`): once for each source (CR 120.3)
        const sources = st.perSource === true ? eachObjects(ctx, st.source, caster ?? ctx.me) : null;
        lost += qty(st.amount) * (sources === null ? 1 : sources.length);
        break;
      }
      case 'gainLife': if (opponentsYou(st.who)) cost += qty(st.amount) * 0.3; break;
      case 'draw': cost += (opponentsYou(st.who) ? 2.5 : -2) * qty(st.count); break;
      case 'discard': {
        const n = (st as { count?: Quantity | 'hand' | 'all' }).count;
        if (!opponentsYou(st.who)) cost += 3 * Math.min((ctx.view.zones.hand[ctx.me] ?? []).length, typeof n === 'number' ? n : n === undefined ? 1 : 7);
        break;
      }
      case 'chooseObjects': case 'sacrificeChoice': {
        // the bot picks its cheapest; the caster ("you") picks the bot's best (Midnight Crusader Shuttle)
        const f = (st as { from?: { filter?: ObjectFilter }; filter?: ObjectFilter }).from?.filter ?? (st as { filter?: ObjectFilter }).filter;
        cost += opponentsYou((st as { who?: PlayerRef }).who) ? dearest(f) : cheapest(f);
        break;
      }
      case 'move': case 'shuffle': case 'let': break;
      case 'createToken': cost += opponentsYou(st.who) ? 2 * qty(st.count) : -2 * qty(st.count); break;
      default: cost += 2;
    }
  }
  if (lost >= myLife) return Infinity;
  return cost + lost * 0.5 * (20 / Math.max(1, myLife - lost));
}

/** The villainous-choice step of a program, wherever it is. */
function villainousStep(steps: readonly EffectStep[]): Extract<EffectStep, { op: 'may' }> | null {
  for (const st of steps) {
    if (st.op === 'may' && st.villainous === true) return st;
    // "each opponent faces a villainous choice" (a `forEach`), a condition's branches: any nested steps
    for (const k of ['do', 'then', 'else', 'otherwise'] as const) {
      const inner = (st as unknown as Record<string, unknown>)[k];
      if (!Array.isArray(inner)) continue;
      const v = villainousStep(inner as EffectStep[]);
      if (v) return v;
    }
  }
  return null;
}

/**
 * A villainous choice the bot faces (CR 701.55a): "Yes" is the first option, "No" the second. It takes the one that costs it less, and never the one that
 * loses it the game while the other does not.
 */
export function villainousFirst(ctx: Ctx): boolean {
  const top = stackTop(ctx);
  const program = top !== null ? programOf(stackAbility(ctx, top)) : undefined;
  const v = program ? villainousStep(program.steps) : null;
  if (!v || top === null) return true;
  const caster = controller(ctx, top);
  return optionCost(ctx, v.do, caster) <= optionCost(ctx, v.otherwise ?? [], caster);
}

// ---- combat -----------------------------------------------------------------------------------------------------------------------------------

/** How many attackers one blocker can block, from its own abilities (CR 509.1a: "can block an additional creature", "can block any number"). */
export function blockSlots(ctx: Ctx, id: ObjectId): number {
  let n = 1;
  for (const ab of ctx.chars(id)?.abilities ?? []) {
    if (ab.def.kind !== 'static') continue;
    if ((ab.def as { condition?: unknown }).condition !== undefined) continue; // "as long as ~ is monstrous": not counted (the bot can't check it)
    for (const e of ab.def.effects) {
      const r = e as { s?: string; rule?: string; value?: Quantity | 'none'; of?: Record<string, unknown> };
      if (r.s !== 'rule' || r.rule !== 'extraBlockers') continue;
      if (r.of !== undefined && !(r.of['self'] === true && Object.keys(r.of).length === 1)) continue;
      if (r.value === undefined || r.value === 'none') return Infinity;
      n += Math.max(0, typeof r.value === 'number' ? r.value : 1);
    }
  }
  return n;
}

/**
 * Life the attacking player loses for each creature attacking `defender` (a player, or a planeswalker of theirs): "whenever a creature attacks you [or a
 * planeswalker you control], that creature's controller loses N life" on the defending player's permanents (Revenge of Ravens; CR 508.1, 603.2).
 */
export function attackLifeCost(ctx: Ctx, defender: PlayerId | ObjectId): number {
  const walker = ctx.view.objects[defender] !== undefined;
  const owner = walker ? controller(ctx, defender) : defender;
  if (owner === null) return 0;
  let n = 0;
  for (const id of battlefield(ctx, owner)) {
    for (const ab of ctx.chars(id)?.abilities ?? []) {
      const d = ab.def;
      if (d.kind !== 'triggered') continue;
      const on = d.trigger.on.find((t) => {
        const e = t as { ev?: string; defender?: unknown; orPlaneswalker?: boolean };
        return e.ev === 'attacks' && e.defender === 'you' && (!walker || e.orPlaneswalker === true);
      });
      if (!on) continue;
      for (const st of d.effect.steps) {
        if (st.op !== 'loseLife') continue;
        const who = st.who as { ref?: string; object?: { ref?: string; role?: string } };
        if (who.ref === 'controllerOf' && who.object?.ref === 'event' && who.object.role === 'attacker') n += typeof st.amount === 'number' ? st.amount : 1;
      }
    }
  }
  return n;
}

/**
 * Life the bot loses from its own attacker's "whenever ~ attacks" triggers (CR 603.2): "you lose N life", and "you lose life equal to that card's mana
 * value" for a card it reveals from its library (Caustic Bronco; counted as the greatest mana value among the bot's own cards it can see outside the
 * command zone, the worst
 * case of its deck). A branch on "if ~ isn't saddled" (CR 702.171b) reads the attacker's designation; any other condition is not counted.
 */
export function selfAttackLifeCost(ctx: Ctx, attacker: ObjectId): number {
  const o = ctx.view.objects[attacker];
  if (!o) return 0;
  let known: number | undefined;
  const worstCard = (): number => {
    if (known !== undefined) return known;
    known = 0;
    for (const [id, x] of Object.entries(ctx.view.objects)) {
      if (x.owner !== ctx.me || x.zone === 'library' || x.zone === 'command' || x.kind !== 'card') continue; // a card that could be in the library
      known = Math.max(known, ctx.chars(id as ObjectId)?.manaValue ?? 0);
    }
    return known;
  };
  const amountOf = (a: Quantity): number => {
    if (typeof a === 'number') return a;
    const q = a as { q?: string; stat?: string; of?: { ref?: string } };
    return q.q === 'stat' && q.stat === 'manaValue' && q.of?.ref === 'bound' ? worstCard() : 0;
  };
  const saddledCond = (c: unknown): boolean | undefined => {
    const x = c as { cond?: string; of?: unknown; object?: { ref?: string }; filter?: Record<string, unknown> };
    if (x.cond === 'not') { const r = saddledCond(x.of); return r === undefined ? undefined : !r; }
    if (x.cond === 'matches' && x.object?.ref === 'self' && x.filter && Object.keys(x.filter).length === 1 && x.filter['saddled'] === true) return o.saddled === true;
    return undefined;
  };
  const walk = (steps: readonly EffectStep[]): number => {
    let n = 0;
    for (const st of steps) {
      if (st.op === 'loseLife' && (st.who as { ref?: string }).ref === 'you') n += amountOf(st.amount);
      else if (st.op === 'if') {
        const r = st as { cond: unknown; then: EffectStep[]; else?: EffectStep[] };
        const holds = saddledCond(r.cond);
        if (holds !== undefined) n += walk(holds ? r.then : r.else ?? []);
      }
    }
    return n;
  };
  let n = 0;
  for (const ab of ctx.chars(attacker)?.abilities ?? []) {
    const d = ab.def;
    if (d.kind !== 'triggered' || (d as { interveningIf?: unknown }).interveningIf !== undefined) continue;
    if (!d.trigger.on.some((t) => { const e = t as { ev?: string; attacker?: { self?: boolean } }; return e.ev === 'attacks' && e.attacker?.self === true; })) continue;
    n += walk(d.effect.steps);
  }
  return n;
}
