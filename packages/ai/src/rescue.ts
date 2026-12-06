/**
 * Saving the bot from combat damage and its creatures from death: a spell or ability that prevents the combat damage of the attackers (Fog, Holy Day,
 * Maze of Ith), removes them all from combat (Settle the Wreckage), or regenerates a creature about to be destroyed (Drudge Skeletons, River Boa).
 * The general scorer (score.ts) can't weigh these: what they are worth depends on the damage about to be dealt, which is read here from the combat
 * and the stack (CR 506-510, 615, 701.19).
 */
import { hasQuality, regenerationAvailable, type EffectProgram, type ObjectFilter, type EffectStep, type ObjectId, type TargetChoice, type ManaSymbol } from '@openmtg/engine';
import { attackIsLethal, couldBlock } from './attack';
import { canTapToAttack, controller, gainsNoLife, creatures, isMyTurn, kw, multi, pt, lethalDamage, life, poison, stackTop, step, type Ctx, umbraArmored } from './context';
import { fight, fighter, fightGain, type Fighter } from './fight';
import { chosenTargets, stackAbility, stackPrograms, stackSummary } from './source';
import { programOf, summarize } from './intent';
import { combatHits, stackBoosts, type Hit } from './stakes';
import { estimatePool, matches, stackSaveGain } from './targets';
import { value } from './value';
import { spellDamageLoss } from './boosters';
import { sweepTakes } from './own';
import { sweepReaches } from './own';

/**
 * The combat damage the opponent's attackers will deal to the bot (not to its planeswalkers): an unblocked attacker's whole damage, a blocked one's
 * trample excess (fight.ts), with the pumps on the stack (stakes.ts). Read from the declare attackers step until the last combat damage step (after
 * first-strike damage, the regular step's, CR 510.4); empty outside the opponent's combat.
 */
function incomingHits(ctx: Ctx): Hit[] {
  const combat = ctx.view.combat;
  if (!combat || isMyTurn(ctx)) return [];
  // before blocks only when the bot has nothing that could block: its blocks may stop the attack for free (CR 509)
  const canBlock = creatures(ctx, ctx.me).some((id) => !ctx.view.objects[id]?.tapped);
  const s = step(ctx);
  if (s !== 'declareBlockers' && s !== 'combatDamage' && !(s === 'declareAttackers' && !canBlock)) return [];
  return combatHits(ctx, ctx.me, stackBoosts(ctx));
}

/**
 * The damage the opponents' spells and abilities on the stack aim at the bot (CR 120.3), one hit per source: a spell is its own source, an ability's
 * source is the permanent it came from (CR 113.7a). Damage that can't be prevented ("Damage can't be prevented this turn", Skullcrack; CR 615.12) is left
 * out, as is all of it while such a rule is in force: no prevention shield stops it.
 */
function stackHits(ctx: Ctx): Hit[] {
  const ruled = (x: unknown): boolean => /"preventDamage"|"unpreventable":true/.test(JSON.stringify(x) ?? '');
  if (ctx.state.continuousEffects.some((rec) => ruled(rec.effect))) return [];
  if (ctx.view.zones.battlefield.some((id) => (ctx.chars(id)?.abilities ?? []).some((a) => a.def.kind === 'static' && ruled(a.def)))) return [];
  const hits: Hit[] = [];
  for (const sid of ctx.view.zones.stack) {
    if (controller(ctx, sid) === ctx.me || ruled(stackAbility(ctx, sid))) continue;
    const o = ctx.view.objects[sid];
    // the spell's own "If X is 5 or more, ... the damage can't be prevented" (Banefire): a static ability that works on the stack (CR 113.6b)
    const statics = o?.stack?.kind === 'spell' ? ctx.chars(sid)?.abilities.map((a) => a.def).filter((d) => d.kind === 'static') ?? [] : [];
    if (statics.some((d) => ruled((d as { effects?: unknown }).effects) && ((d as { condition?: { xAtLeast?: number } }).condition?.xAtLeast ?? 0) <= (o?.stack?.x ?? 0))) continue;
    const loss = o?.stack?.kind === 'spell' ? spellDamageLoss(ctx) : 0; // "that much damage minus 1" of a spell (Benevolent Unicorn)
    let n = 0;
    for (const u of stackSummary(ctx, sid).uses) {
      if (u.kind !== 'damage') continue;
      const ts = chosenTargets(ctx, sid, u.spec.id);
      const i = ts.findIndex((t) => t.kind === 'player' && t.id === ctx.me);
      if (i < 0) continue;
      // a divided spell's part announced for the bot (CR 601.2d)
      const part = o?.stack?.division?.[u.spec.id]?.[i] ?? u.amount;
      n += Math.max(0, part - loss);
    }
    if (n > 0) hits.push({ id: o?.stack?.kind === 'spell' ? sid : o?.stack?.sourceId ?? sid, life: n, poison: 0 });
  }
  return hits;
}

/**
 * What the bot is about to lose (CR 120.3, 119.3): damage and life loss aimed at it by the opponents' spells and abilities on the stack, and the
 * combat damage coming at it (`incomingHits`). `damage` is the part a prevention shield can stop (CR 615).
 */
export function pendingHarm(ctx: Ctx): { damage: number; loss: number; poison: number } {
  let damage = 0, loss = 0;
  for (const sid of ctx.view.zones.stack) {
    if (controller(ctx, sid) === ctx.me) continue;
    const s = stackSummary(ctx, sid);
    damage += s.oppDamage - (s.oppLoss ?? 0);
    loss += s.oppLoss ?? 0;
    for (const u of s.uses) {
      if (u.kind !== 'damage' && u.kind !== 'loseLife') continue;
      if (!chosenTargets(ctx, sid, u.spec.id).some((t) => t.kind === 'player' && t.id === ctx.me)) continue;
      if (u.kind === 'damage') damage += u.amount; else loss += u.amount;
    }
  }
  const hits = incomingHits(ctx);
  for (const h of hits) damage += h.life;
  return { damage, loss, poison: hits.reduce((n, h) => n + h.poison, 0) };
}

/**
 * Whether gaining `n` life (or, `prevent`, a shield against the next `n` damage, CR 615.7) now keeps the bot in the game: what it is about to lose
 * would kill it (CR 704.5a), and no longer does.
 */
export function savesLife(ctx: Ctx, n: number, prevent = false): boolean {
  if (n <= 0 || (!prevent && gainsNoLife(ctx))) return false;
  const h = pendingHarm(ctx);
  if (h.poison >= 10 - poison(ctx, ctx.me)) return false;
  const lost = h.damage + h.loss;
  const left = life(ctx, ctx.me);
  return lost >= left && (prevent ? Math.max(0, h.damage - n) + h.loss : lost) < left + (prevent ? 0 : n);
}

/** Would these hits end the game for the bot (life 0, CR 704.5a; ten poison counters, 704.5c)? */
function lethal(ctx: Ctx, hits: readonly Hit[]): boolean {
  return hits.reduce((n, h) => n + h.life, 0) >= life(ctx, ctx.me) || hits.reduce((n, h) => n + h.poison, 0) >= 10 - poison(ctx, ctx.me);
}

/** The steps of a program, nested ones included ("if", "may", ...). */
function allSteps(steps: readonly EffectStep[]): EffectStep[] {
  const out: EffectStep[] = [];
  const walk = (list: readonly EffectStep[]): void => {
    for (const st of list) {
      out.push(st);
      for (const k of ['then', 'else', 'do', 'otherwise'] as const) {
        const nested = (st as unknown as Record<string, unknown>)[k];
        if (Array.isArray(nested)) walk(nested as EffectStep[]);
      }
    }
  };
  walk(steps);
  return out;
}

type Rescue = { kind: 'all' } | { kind: 'target'; spec: string } | { kind: 'source'; filter: ObjectFilter | undefined };

/**
 * What a program does to the attackers' combat damage: `all` prevents all of it ("Prevent all combat damage that would be dealt this turn", CR 615.1;
 * "Exile all attacking creatures target player controls"), `target` that of the attacker one target spec names ("Prevent all combat damage that would
 * be dealt to and dealt by that creature", Maze of Ith). Undefined: none of these.
 */
export function rescueOf(program: EffectProgram | undefined): Rescue | undefined {
  if (!program || program.modes) return undefined;
  const chosen = new Map<string, ObjectFilter | undefined>();
  for (const st of allSteps(program.steps)) {
    // "The next time a red source of your choice would deal damage to you this turn, prevent that damage" (Circle of Protection: Red, CR 609.7a, 615.1)
    if (st.op === 'chooseObjects' && (st as { damageSource?: boolean }).damageSource === true && st.from?.ref === 'each') {
      const { zone: _z, ...rest } = st.from.filter ?? {};
      chosen.set(st.as, rest as ObjectFilter);
    }
    if (st.op === 'effect') {
      for (const e of st.effects) {
        if (e.s !== 'replace' || e.replaces.ev !== 'damage' || e.body.b !== 'prevent' || e.body.amount !== 'all') continue;
        const r = e.replaces as { combat?: boolean; source?: unknown; recipient?: unknown };
        const bound = (r.source as { is?: { ref?: string; name?: string } } | undefined)?.is;
        if (bound?.ref === 'bound' && bound.name !== undefined && chosen.has(bound.name) && (r.recipient as { player?: string } | undefined)?.player === 'you') return { kind: 'source', filter: chosen.get(bound.name) };
        if (r.combat !== true) continue;
        const src = r.source as { is?: { ref?: string; id?: string } } | undefined;
        if (src === undefined && r.recipient === undefined) return { kind: 'all' };
        if (src?.is?.ref === 'target' && src.is.id !== undefined && program.targets.some((t) => t.id === src.is!.id && t.filter?.attacking === true)) return { kind: 'target', spec: src.is.id };
      }
    }
    if (sweepsAttackers(st)) return { kind: 'all' };
  }
  return undefined;
}

/** A step that destroys every attacking creature or moves each one away (exile, hand, library): Settle the Wreckage, Aetherize. */
function sweepsAttackers(st: EffectStep): boolean {
  if (st.op !== 'move' && st.op !== 'destroy') return false;
  const what = (st as { what?: { ref?: string; filter?: { attacking?: boolean; types?: string[] } } }).what;
  const to = (st as { to?: { zone?: string } }).to?.zone;
  return what?.ref === 'each' && what.filter?.attacking === true && (st.op === 'destroy' || to === 'exile' || to === 'hand' || to === 'library');
}

/** Does this program take every attacking creature out of the game's battlefield (not only prevent their damage, as Fog does)? */
export function removesAttackers(program: EffectProgram | undefined): boolean {
  return program !== undefined && !program.modes && allSteps(program.steps).some(sweepsAttackers);
}

/**
 * The score of a spell or ability that saves the bot from the attackers' combat damage, or undefined when the program is not one (the general scorer
 * decides then). Used when the attack would kill the bot and this stops enough of it; a one-shot card also when it stops at least half the bot's
 * life; an ability the bot can use again next turn for only {T} of a noncreature (Maze of Ith) whenever it stops any damage. Otherwise 0: held.
 */
export function rescueScore(ctx: Ctx, program: EffectProgram | undefined, repeatable: boolean, source: ObjectId | null = null): number | undefined {
  const saver = lifeSaverScore(ctx, program);
  if (saver !== undefined && saver > 0) return saver;
  const phase = phaseOutScore(ctx, program);
  if (phase !== undefined) return phase;
  if (saver !== undefined) return saver;
  const shield = shieldScore(ctx, program, source) ?? teamShieldScore(ctx, program, source);
  if (shield !== undefined) return shield;
  const r = rescueOf(program);
  if (r === undefined) return undefined;
  // a "source of your choice" shield (Circle of Protection: Red) also stops a spell or ability aimed at the bot, and one on a permanent can be used again
  // each time its cost is paid: worth using on any damage it stops
  if (r.kind === 'source') {
    const all = stackHits(ctx);
    const best = [...sourceShieldable(ctx, all, r.filter)].sort((a, b) => b.life - a.life)[0];
    if (best !== undefined && (incomingHits(ctx).length === 0 || allCombatDamagePrevented(ctx))) {
      if (lethal(ctx, all)) return lethal(ctx, all.filter((h) => h !== best)) ? 0 : 500;
      return source !== null ? 10 + best.life : best.life * 2 >= life(ctx, ctx.me) ? 30 + best.life : 0;
    }
  }
  const hits = incomingHits(ctx);
  if (hits.length === 0 || allCombatDamagePrevented(ctx)) return 0;
  const covered = r.kind === 'source' ? sourceShieldable(ctx, hits, r.filter) : hits;
  if (covered.length === 0) return 0;
  const biggest = [...covered].sort((a, b) => b.life + b.poison * 2 - (a.life + a.poison * 2))[0]!;
  const after = r.kind === 'all' ? [] : hits.filter((h) => h !== biggest);
  const stopped = hits.reduce((n, h) => n + h.life + h.poison, 0) - after.reduce((n, h) => n + h.life + h.poison, 0);
  if (stopped <= 0) return 0;
  if (lethal(ctx, hits)) return lethal(ctx, after) ? 0 : 500;
  if (repeatable) return 10 + stopped;
  return stopped * 2 >= life(ctx, ctx.me) ? 30 + stopped : 0;
}

/**
 * All combat damage this turn is already prevented (CR 615.1, 615.3): an effect in force prevents it all ("Prevent all combat damage that would be dealt
 * this turn", Fog), or a spell or ability of the bot's on the stack will. Another such rescue then stops nothing more.
 */
function allCombatDamagePrevented(ctx: Ctx): boolean {
  const active = ctx.state.continuousEffects.some((rec) => {
    const e = rec.effect as { s?: string; replaces?: { ev?: string; combat?: boolean; source?: unknown; recipient?: unknown }; body?: { b?: string; amount?: unknown } };
    return e.s === 'replace' && e.replaces?.ev === 'damage' && e.replaces.combat === true && e.replaces.source === undefined && e.replaces.recipient === undefined
      && e.body?.b === 'prevent' && e.body.amount === 'all';
  });
  return active || ctx.view.zones.stack.some((sid) => controller(ctx, sid) === ctx.me && stackPrograms(ctx, sid).some((p) => rescueOf(p)?.kind === 'all'));
}

/** The sources whose damage to the bot a prevention shield in force names (the chosen source of Circle of Protection: Red, CR 615.1). */
function shieldedSources(ctx: Ctx): Set<ObjectId> {
  const named = new Set<ObjectId>();
  for (const rec of ctx.state.continuousEffects) {
    if (rec.controller !== ctx.me) continue;
    const e = rec.effect as { s?: string; replaces?: { ev?: string; source?: { is?: { ref?: string; objects?: readonly { id?: string }[] } }; recipient?: { player?: string } }; body?: { b?: string } };
    if (e.s !== 'replace' || e.replaces?.ev !== 'damage' || e.body?.b !== 'prevent' || e.replaces.recipient?.player !== 'you') continue;
    for (const o of e.replaces.source?.is?.objects ?? []) if (typeof o.id === 'string') named.add(o.id);
  }
  return named;
}

/** The hits a "source of your choice" shield can stop: their source matches its filter and no shield of the bot's already names it. */
function sourceShieldable(ctx: Ctx, hits: readonly Hit[], filter: ObjectFilter | undefined): Hit[] {
  const named = shieldedSources(ctx);
  const open = hits.filter((h) => !named.has(h.id) && matches(ctx, h.id, filter)).sort((a, b) => b.life + b.poison * 2 - (a.life + a.poison * 2));
  // each such shield of the bot's still on the stack will name one of them, the biggest first
  const waiting = ctx.view.zones.stack.filter((sid) => controller(ctx, sid) === ctx.me && stackPrograms(ctx, sid).some((p) => rescueOf(p)?.kind === 'source')).length;
  return open.slice(waiting);
}

/** The source a "source of your choice" shield of the bot's names (CR 609.7a): the attacker about to deal it the most damage; undefined when none fits. */
export function shieldSource(ctx: Ctx, options: readonly ObjectId[]): ObjectId | undefined {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me || !stackPrograms(ctx, top).some((p) => rescueOf(p)?.kind === 'source')) return undefined;
  const named = shieldedSources(ctx);
  const hits = [...incomingHits(ctx), ...stackHits(ctx)].filter((h) => options.includes(h.id) && !named.has(h.id));
  return [...hits].sort((a, b) => b.life + b.poison * 2 - (a.life + a.poison * 2))[0]?.id;
}

/** The target of a `target` rescue (Maze of Ith): the attacker whose damage to the bot is largest. Undefined when the spell on top is not one. */
export function rescueTargets(ctx: Ctx, top: ObjectId, program: EffectProgram | undefined, targetText: string): TargetChoice[] | undefined {
  const sh = shieldOf(program);
  if (sh !== undefined && sh.spec !== null && controller(ctx, top) === ctx.me && program!.targets.find((t) => t.id === sh.spec)?.text === targetText) {
    const src = ctx.view.objects[top]?.stack?.sourceId ?? null;
    const best = threatened(ctx, sh, src).sort((a, b) => value(ctx, b) - value(ctx, a))[0] ?? pushThrough(ctx, sh, src)?.ids[0] ?? combatShieldPlan(ctx, sh, src, creatures(ctx, ctx.me))?.id;
    return best !== undefined ? [{ kind: 'object', id: best }] : undefined;
  }
  const r = rescueOf(program);
  if (r?.kind !== 'target' || controller(ctx, top) !== ctx.me) return undefined;
  if (program!.targets.find((t) => t.id === r.spec)?.text !== targetText) return undefined;
  const best = [...incomingHits(ctx)].sort((a, b) => b.life + b.poison * 2 - (a.life + a.poison * 2))[0];
  return best ? [{ kind: 'object', id: best.id }] : undefined;
}

// ---- the bot's life: "you can't lose the game", "your life total can't change" (CR 104.3b, 119.7, 119.8, 615) ------------------------------------

/**
 * What an untargeted spell or ability does to the damage and life loss the bot would take this turn: `damage` when no damage would reduce its life
 * (its life can't change, it can't be dealt damage, or damage that would reduce it below 1 reduces it to 1: Teferi's Protection, Angel's Grace), `loss`
 * when it can't lose life either. Undefined: the program is not only such a shield (it has targets, or draws, makes tokens, hurts someone ...).
 */
function lifeSaverOf(program: EffectProgram | undefined): { damage: boolean; loss: boolean } | undefined {
  if (!program || program.modes || program.targets.length > 0) return undefined;
  const sm = summarize(program);
  if (sm.manual || sm.uses.length + sm.sweeps.length + sm.losses.length + sm.draws + sm.tokens + sm.lifeGain + sm.oppDamage + sm.sweepDamage > 0) return undefined;
  let damage = false, loss = false;
  for (const st of allSteps(program.steps)) {
    if (st.op !== 'effect') continue;
    for (const e of st.effects) {
      if (e.s === 'restrict' && (e.subject as { ref?: string }).ref === 'you' && e.mode === 'cant') {
        if (e.action === 'loseLife') { damage = true; loss = true; }
        if (e.action === 'receiveDamage') damage = true;
      }
      const r = e.s === 'replace' ? (e.replaces as { ev?: string; change?: string; player?: string; fromDamage?: boolean }) : undefined;
      if (r?.ev === 'life' && r.change === 'loss' && r.player === 'you' && r.fromDamage === true) damage = true;
    }
  }
  return damage || loss ? { damage, loss } : undefined;
}

/** A lasting effect of the bot's already covers what this saver would stop: its life can't change, or damage can't reduce it below 1 (CR 611.2). */
function alreadySaved(ctx: Ctx, saver: { damage: boolean; loss: boolean }): boolean {
  let damage = false, loss = false;
  for (const rec of ctx.state.continuousEffects) {
    if (rec.controller !== ctx.me) continue;
    const e = rec.effect as { s?: string; mode?: string; action?: string; replaces?: { ev?: string; change?: string; fromDamage?: boolean } };
    if (e.s === 'restrict' && e.mode === 'cant' && e.action === 'loseLife') { damage = true; loss = true; }
    if (e.s === 'restrict' && e.mode === 'cant' && e.action === 'receiveDamage') damage = true;
    if (e.s === 'replace' && e.replaces?.ev === 'life' && e.replaces.change === 'loss' && e.replaces.fromDamage === true) damage = true;
  }
  return (damage || !saver.damage) && (loss || !saver.loss);
}

/** The damage and life loss the opponents' spells and abilities on the stack would deal the bot: aimed at it, or at each opponent (CR 120.3, 119.3). */
function stackHarmToMe(ctx: Ctx): { damage: number; loss: number } {
  let damage = 0, loss = 0;
  for (const sid of ctx.view.zones.stack) {
    const o = ctx.view.objects[sid];
    if (!o?.stack || o.controller === ctx.me) continue;
    const s = stackSummary(ctx, sid);
    damage += s.oppDamage;
    for (const u of s.uses) {
      if (u.kind !== 'damage' && u.kind !== 'loseLife') continue;
      const n = chosenTargets(ctx, sid, u.spec.id).filter((t) => t.kind === 'player' && t.id === ctx.me).length * u.amount;
      if (u.kind === 'damage') damage += n; else loss += n;
    }
  }
  return { damage, loss };
}

/**
 * The score of a spell that keeps the bot's life from going to 0 (Angel's Grace, Teferi's Protection), or undefined when the program is not one: cast
 * only when the opponents' spells on the stack or the attack about to hit would take the bot to 0 life (CR 704.5a) and this stops it; otherwise held
 * (0): cast with nothing coming, it is wasted.
 */
function lifeSaverScore(ctx: Ctx, program: EffectProgram | undefined): number | undefined {
  const saver = lifeSaverOf(program);
  if (saver === undefined) return undefined;
  if (alreadySaved(ctx, saver)) return 0; // a second copy into the same threat does nothing more
  const now = life(ctx, ctx.me);
  const stack = stackHarmToMe(ctx);
  const combat = incomingHits(ctx).reduce((n, h) => n + h.life, 0);
  const damage = stack.damage + combat;
  if (damage + stack.loss < now || damage + stack.loss <= 0) return 0;
  const after = (saver.damage ? 0 : damage) + (saver.loss ? 0 : stack.loss);
  return after < now ? 500 : 0;
}

// ---- protection for a creature an opponent's spell is about to kill (CR 702.16b, 608.2b) -------------------------------------------------------

/**
 * "Target creature you control gains protection from the color of your choice" (Gods Willing, Mother of Runes): the target spec and the qualities it
 * can give (`null`: a color the controller chooses). Undefined: the program is not one.
 */
function shieldOf(program: EffectProgram | undefined): { spec: string | null; filter: ObjectFilter; qualities: string[] | null } | undefined {
  if (!program || program.modes || program.targets.length > 1) return undefined;
  // "White creatures you control gain protection from the chosen color" (Brave the Elements): no target, every creature of the bot's it names
  const spec = program.targets[0];
  if (spec !== undefined && (spec.kind !== 'object' || spec.filter?.controller !== 'you' || !(spec.filter.types ?? []).includes('Creature'))) return undefined;
  const steps = allSteps(program.steps);
  const qualities: string[] = [];
  let each: ObjectFilter | undefined;
  for (const st of steps) {
    if (st.op !== 'effect') continue;
    for (const e of st.effects) {
      if (e.s !== 'continuous') continue;
      const a = e.affects as { ref?: string; id?: string; filter?: ObjectFilter };
      const mass = spec === undefined && a.ref === 'each' && a.filter?.controller === 'you' && (a.filter.types ?? []).includes('Creature');
      if (!mass && (spec === undefined || a.ref !== 'target' || a.id !== spec.id)) continue;
      for (const m of e.mods) for (const k of ('add' in m ? m.add ?? [] : [])) if (k.kind === 'keyword' && k.keyword === 'protection' && typeof k.quality === 'string') { qualities.push(k.quality); if (mass) each = a.filter; }
    }
  }
  if (qualities.length === 0) return undefined;
  const chosen = steps.some((st) => st.op === 'chooseValue' && (st as { what?: string }).what === 'color');
  return { spec: spec?.id ?? null, filter: spec?.filter ?? each!, qualities: chosen ? null : qualities };
}

/** The topmost spell or ability on the stack an opponent controls (what the bot would answer). */
function opposingTop(ctx: Ctx): ObjectId | null {
  const st = ctx.view.zones.stack;
  for (let i = st.length - 1; i >= 0; i--) if (controller(ctx, st[i]!) !== ctx.me) return st[i]!;
  return null;
}

/** The colors of a stack object as a source (CR 105.2): a spell's own, an ability's source's (CR 113.7a, 602.2, 603.3). */
function sourceChars(ctx: Ctx, sid: ObjectId): { colors: readonly string[]; types: readonly string[]; subtypes: readonly string[]; supertypes: readonly string[]; manaValue?: number; isSpell: boolean; isAbility: boolean } | null {
  const info = ctx.view.objects[sid]?.stack;
  if (!info) return null;
  const c = info.kind === 'spell' ? ctx.chars(sid) : info.sourceId ? ctx.chars(info.sourceId) : null;
  return c ? { colors: c.colors, types: c.types, subtypes: c.subtypes, supertypes: c.supertypes, manaValue: c.manaValue, isSpell: info.kind === 'spell', isAbility: info.kind !== 'spell' } : null;
}

/** Is the bot's permanent already an illegal target of this opponent's spell or ability: shroud, hexproof, or a protection from it (CR 702.18a, 702.11a, 702.16b)? */
export function illegalTargetOf(ctx: Ctx, id: ObjectId, sid: ObjectId): boolean {
  const src = sourceChars(ctx, sid);
  const own = ctx.chars(id)?.keywords ?? [];
  return own.some((k) => k.keyword === 'shroud' || (k.keyword === 'hexproof' && k.quality === undefined)
    || (src !== null && k.keyword === 'protection' && typeof k.quality === 'string' && hasQuality(src, k.quality)));
}

/**
 * The bot's creatures that the opponent's topmost spell or ability would destroy, exile, bounce, take or kill with damage or -N/-N, and that the
 * shield's protection makes illegal targets of it, so it fizzles for them (CR 702.16b, 608.2b).
 */
function threatened(ctx: Ctx, sh: { filter?: ObjectFilter; qualities: string[] | null }, source: ObjectId | null = null): ObjectId[] {
  const top = opposingTop(ctx);
  if (top === null) return [];
  const src = sourceChars(ctx, top);
  if (!src) return [];
  const covered = sh.qualities === null ? src.colors.length > 0 : sh.qualities.some((q) => hasQuality(src, q));
  if (!covered) return [];
  const out: ObjectId[] = [];
  for (const u of stackSummary(ctx, top).uses) {
    if (u.polarity !== 'harm') continue;
    for (const t of chosenTargets(ctx, top, u.spec.id)) {
      if (t.kind !== 'object' || controller(ctx, t.id) !== ctx.me || !creatures(ctx, ctx.me).includes(t.id) || out.includes(t.id)) continue;
      // a target the shield itself may take ("another target creature": not its source, CR 109.5)
      if (sh.filter && ((sh.filter as { other?: boolean }).other === true && t.id === source || !matches(ctx, t.id, { ...sh.filter, other: undefined } as ObjectFilter))) continue;
      if (illegalTargetOf(ctx, t.id, top)) continue;
      const dies = u.kind === 'destroy' ? !kw(ctx, t.id, 'indestructible') && !umbraArmored(ctx, t.id)
        : u.kind === 'damage' ? !kw(ctx, t.id, 'indestructible') && !umbraArmored(ctx, t.id) && u.amount > 0 && u.amount >= lethalDamage(ctx, t.id)
        : u.kind === 'debuff' ? -u.amount >= lethalDamage(ctx, t.id) && lethalDamage(ctx, t.id) > 0
        : u.kind === 'exile' || u.kind === 'bounce' || u.kind === 'steal';
      if (dies) out.push(t.id);
    }
  }
  return out;
}

/**
 * The score of a protection shield (Gods Willing, Mother of Runes) when an opponent's spell is about to take a creature of the bot's, or when it makes
 * the bot's attack this turn lethal (`pushThrough`); else undefined.
 */
function shieldScore(ctx: Ctx, program: EffectProgram | undefined, source: ObjectId | null): number | undefined {
  const sh = shieldOf(program);
  if (sh === undefined) return undefined;
  const ids = threatened(ctx, sh, source);
  if (ids.length > 0) return 20 + Math.max(...ids.map((id) => value(ctx, id)));
  if (!shieldWaiting(ctx) && pushThrough(ctx, sh.spec === null ? { ...sh, team: true } : sh, source) !== undefined) return 500;
  // no spell to answer: a fight it wins, or an attack no one can block (CR 702.16e, 702.16f)
  const plan = combatShieldPlan(ctx, sh, source);
  if (plan !== undefined) return 20 + plan.gain;
  // a shield for every creature of the bot's it names (Brave the Elements) lasts this turn only (CR 611.2a): with nothing to save and no combat, it is kept
  return sh.spec === null && !ctx.view.combat ? 0 : undefined;
}

/** The score of a protection shield for a group of the bot's creatures (Brave the Elements, Akroma's Will): 500 when it pushes the attack through. */
function teamShieldScore(ctx: Ctx, program: EffectProgram | undefined, source: ObjectId | null): number | undefined {
  const team = teamShieldOf(program);
  if (team === undefined) return undefined;
  return !shieldWaiting(ctx) && pushThrough(ctx, { ...team, team: true }, source) !== undefined ? 500 : undefined;
}

/** A protection shield of the bot's is already on the stack: it is the one pushing the attack through, so no second one is spent on it. */
function shieldWaiting(ctx: Ctx): boolean {
  return ctx.view.zones.stack.some((sid) => controller(ctx, sid) === ctx.me && stackPrograms(ctx, sid).some((p) => shieldOf(p) !== undefined || teamShieldOf(p) !== undefined));
}

/**
 * "White creatures you control gain protection from the chosen color" (Brave the Elements), "Creatures you control gain lifelink, indestructible, and
 * protection from each color" (Akroma's Will's second mode): the creatures it covers and the qualities it can give (`null`: a color the controller
 * chooses), and which mode it is when the spell is modal (CR 700.2). Undefined: the program has no such part.
 */
function teamShieldOf(program: EffectProgram | undefined): { filter: ObjectFilter; qualities: string[] | null; mode?: number } | undefined {
  if (!program) return undefined;
  if (program.modes) {
    for (const [i, o] of program.modes.options.entries()) {
      const t = teamShieldOf(o.program);
      if (t !== undefined && t.mode === undefined) return { ...t, mode: i };
    }
    return undefined;
  }
  if (program.targets.length > 0) return undefined;
  const steps = allSteps(program.steps);
  const chooses = steps.some((st) => st.op === 'chooseValue' && (st as { what?: string }).what === 'color');
  for (const st of steps) {
    if (st.op !== 'effect') continue;
    for (const e of st.effects) {
      if (e.s !== 'continuous') continue;
      const a = e.affects as { ref?: string; filter?: ObjectFilter };
      if (a?.ref !== 'each' || a.filter?.controller !== 'you' || !(a.filter.types ?? []).includes('Creature')) continue;
      const qs: string[] = [];
      let chosen = false;
      for (const m of e.mods) for (const k of ('add' in m ? m.add ?? [] : [])) {
        if (k.kind !== 'keyword' || k.keyword !== 'protection' || typeof k.quality !== 'string') continue;
        if (k.quality === 'chosen:color') chosen = true; else qs.push(k.quality);
      }
      if (chosen && chooses) return { filter: a.filter, qualities: null };
      if (qs.length > 0) return { filter: a.filter, qualities: qs };
    }
  }
  return undefined;
}

const COLORS = ['W', 'U', 'B', 'R', 'G'];

/**
 * Before the bot's attackers are declared (its precombat main phase or beginning of combat, two players, nothing of an opponent's on the stack): the
 * creature a protection shield should go on and the quality it should name, when the attack is not lethal through the opponent's untapped creatures
 * now but is once that creature has the protection, because none of them can block it then (CR 702.16f). `team`: the shield covers each of the bot's
 * creatures its filter matches at once (Brave the Elements). The shield's own source (Mother of Runes taps) is not counted as an attacker. Undefined
 * otherwise: the shield is kept.
 */
function pushThrough(ctx: Ctx, sh: { filter?: ObjectFilter; qualities: string[] | null; team?: boolean }, source: ObjectId | null): { ids: ObjectId[]; quality: string } | undefined {
  if (multi(ctx) || !isMyTurn(ctx) || (step(ctx) !== 'main1' && step(ctx) !== 'beginCombat')) return undefined;
  if (ctx.view.zones.stack.some((sid) => controller(ctx, sid) !== ctx.me)) return undefined;
  const attackers = creatures(ctx, ctx.me).filter((id) => id !== source && canTapToAttack(ctx, id) && !kw(ctx, id, 'defender'));
  if (attackers.length === 0 || attackIsLethal(ctx, attackers)) return undefined;
  const qualities = sh.qualities ?? COLORS.map((c) => `color:${c}`);
  const pool = attackers.filter((id) => !sh.filter || matches(ctx, id, sh.filter));
  if (sh.team) {
    if (pool.length === 0) return undefined;
    for (const quality of qualities) if (attackIsLethal(ctx, attackers, 0, { ids: pool, quality })) return { ids: pool, quality };
    return undefined;
  }
  for (const id of [...pool].sort((a, b) => pt(ctx, b).power - pt(ctx, a).power)) {
    for (const quality of qualities) if (attackIsLethal(ctx, attackers, 0, { ids: [id], quality })) return { ids: [id], quality };
  }
  return undefined;
}

/** The quality a protection shield of the bot's on top of the stack should name to push its attack through (`pushThrough`): "color:G", "colorless". */
export function pushQuality(ctx: Ctx): string | undefined {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return undefined;
  const src = ctx.view.objects[top]?.stack?.sourceId ?? null;
  for (const p of stackPrograms(ctx, top)) {
    const sh = shieldOf(p);
    const team = sh === undefined ? teamShieldOf(p) : undefined;
    const plan = sh !== undefined ? pushThrough(ctx, sh.spec === null ? { ...sh, team: true } : sh, src) : team !== undefined ? pushThrough(ctx, { ...team, team: true }, src) : undefined;
    if (plan !== undefined) return plan.quality;
  }
  return undefined;
}

/** CR 700.2: the mode of the bot's modal spell being cast that pushes its attack through (Akroma's Will's protection mode), as an option id. */
export function pushMode(ctx: Ctx): string | undefined {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return undefined;
  const team = teamShieldOf(programOf(stackAbility(ctx, top)));
  if (team?.mode === undefined) return undefined;
  return pushThrough(ctx, { ...team, team: true }, ctx.view.objects[top]?.stack?.sourceId ?? null) !== undefined ? String(team.mode) : undefined;
}

/** The color a protection shield should name to push the attack through ("G"), if any. */
export function pushColor(ctx: Ctx): string | undefined {
  const q = pushQuality(ctx);
  return q?.startsWith('color:') ? q.slice('color:'.length) : undefined;
}

const COLOR_WORDS: Readonly<Record<string, string>> = { colorless: 'colorless', white: 'color:W', blue: 'color:U', black: 'color:B', red: 'color:R', green: 'color:G' };

/** "Protection from colorless or from the color of your choice" (Giver of Runes) asked as options: the one `pushQuality` names, if any. */
export function pushOption(ctx: Ctx, options: readonly { id: string; label: string }[]): string | undefined {
  const q = pushQuality(ctx);
  return q === undefined ? undefined : options.find((o) => COLOR_WORDS[o.label.toLowerCase()] === q)?.id;
}

// ---- protection to win a fight or to get past the blockers (CR 702.16e, 702.16f) -------------------------------------------------------------

const COLOR_QUALITIES = ['W', 'U', 'B', 'R', 'G'].map((c) => `color:${c}`);

/** What another creature's protection reads of this one (CR 702.16a). */
function traitsFor(ctx: Ctx, id: ObjectId): { colors: readonly string[]; types: readonly string[]; subtypes: readonly string[]; supertypes: readonly string[]; manaValue?: number; onBattlefield: boolean } | null {
  const c = ctx.chars(id);
  return c ? { colors: c.colors, types: c.types, subtypes: c.subtypes, supertypes: c.supertypes, manaValue: c.manaValue, onBattlefield: true } : null;
}

/** The bot's creature as a fighter, with the pumps on the stack, and with protection from `quality` when given. */
function shieldFighter(ctx: Ctx, id: ObjectId, quality?: string): Fighter {
  const s = stackBoosts(ctx).get(id);
  const f = fighter(ctx, id, { power: s?.power ?? 0, toughness: s?.toughness ?? 0 });
  const out = { ...f, ...(s?.trample ? { trample: true } : {}), ...(s?.double ? { double: true } : {}) };
  return quality === undefined ? out : { ...out, prot: [...(out.prot ?? []), quality] };
}

/**
 * What protection from `quality` on the bot's creature `id` wins in the combat as it stands, after blockers are declared: an attacker or a blocker
 * that would die and lives (the damage of the creatures with that quality is prevented, CR 702.16e; a block already made stays, CR 509.1, 702.16f).
 * 0 when the creature would live anyway or still dies.
 */
function fightShieldGain(ctx: Ctx, id: ObjectId, quality: string): number {
  const combat = ctx.view.combat;
  if (!combat || (combat.damageSteps ?? 0) > 0) return 0;
  const f = (x: ObjectId): Fighter => shieldFighter(ctx, x);
  const a = combat.attackers.find((x) => x.id === id);
  if (a && a.blocked && a.blockedBy.length > 0) {
    const blockers = a.blockedBy.map(f);
    const shielded = shieldFighter(ctx, id, quality);
    if (!fight(f(id), blockers).attackerDies || fight(shielded, blockers).attackerDies) return 0;
    return fightGain(shielded, blockers) - fightGain(f(id), blockers);
  }
  const b = combat.blockers.find((x) => x.id === id);
  if (!b) return 0;
  let gain = 0;
  for (const att of b.blocking) {
    const group = combat.attackers.find((x) => x.id === att)?.blockedBy ?? [id];
    const base = group.map(f);
    const withIt = group.map((x) => (x === id ? shieldFighter(ctx, x, quality) : f(x)));
    if (!fight(f(att), base).killed.includes(id) || fight(f(att), withIt).killed.includes(id)) continue;
    gain += fightGain(f(att), base) - fightGain(f(att), withIt);
  }
  return gain;
}

/**
 * The bot's main phase before its attack: protection from `quality` on its creatures `shielded` makes enough of its attackers unblockable to kill the
 * opponent (every untapped creature that could block them has the quality, CR 702.16f), when its unblockable attackers alone did not already.
 */
function unblockableLethal(ctx: Ctx, shielded: readonly ObjectId[], quality: string): boolean {
  if (!isMyTurn(ctx) || step(ctx) !== 'main1' || ctx.view.combat || ctx.view.zones.stack.some((sid) => controller(ctx, sid) !== ctx.me)) return false;
  const attackers = creatures(ctx, ctx.me).filter((id) => canTapToAttack(ctx, id) && !kw(ctx, id, 'defender') && !kw(ctx, id, 'infect'));
  if (!shielded.some((id) => attackers.includes(id))) return false;
  return ctx.opps.some((p) => {
    const blockers = creatures(ctx, p).filter((b) => !ctx.view.objects[b]?.tapped);
    const free = (id: ObjectId, withIt: boolean): boolean => blockers.every((b) => !couldBlock(ctx, b, id)
      || (withIt && shielded.includes(id) && hasQuality(traitsFor(ctx, b) ?? { colors: [], types: [], subtypes: [], supertypes: [], onBattlefield: true }, quality)));
    const dmg = (withIt: boolean): number => attackers.filter((id) => free(id, withIt)).reduce((n, id) => n + Math.max(0, pt(ctx, id).power) * (kw(ctx, id, 'double strike') ? 2 : 1), 0);
    const left = life(ctx, p);
    return blockers.length > 0 && dmg(false) < left && dmg(true) >= left;
  });
}

/**
 * A protection shield of the bot's used in combat (Gods Willing, Mother of Runes, Brave the Elements): the creature it goes on, the quality it names
 * and what it wins. Undefined when it wins nothing, or a shield of the bot's is already on the stack.
 */
function combatShieldPlan(ctx: Ctx, sh: { spec: string | null; filter: ObjectFilter; qualities: string[] | null }, source: ObjectId | null, only?: readonly ObjectId[]): { id: ObjectId; quality: string; gain: number } | undefined {
  if (only === undefined && ctx.view.zones.stack.some((sid) => controller(ctx, sid) === ctx.me && stackPrograms(ctx, sid).some((p) => shieldOf(p) !== undefined))) return undefined;
  const filter = { ...sh.filter, other: undefined } as ObjectFilter;
  const mine = (only ?? creatures(ctx, ctx.me)).filter((id) => creatures(ctx, ctx.me).includes(id) && matches(ctx, id, filter)
    && !((sh.filter as { other?: boolean }).other === true && id === source));
  if (mine.length === 0) return undefined;
  let best: { id: ObjectId; quality: string; gain: number } | undefined;
  for (const q of sh.qualities ?? COLOR_QUALITIES) {
    // one creature for a targeted shield, every one it names for an untargeted one (Brave the Elements)
    const groups = sh.spec === null ? [mine] : mine.map((id) => [id]);
    for (const g of groups) {
      const gain = unblockableLethal(ctx, g, q) ? 100 : g.reduce((n, id) => n + fightShieldGain(ctx, id, q), 0);
      if (gain > 0 && (best === undefined || gain > best.gain)) best = { id: g[0]!, quality: q, gain };
    }
  }
  return best;
}

/**
 * The color a protection shield of the bot's names in combat (CR 702.16a): for the creature its spell or ability on the stack targets, the color
 * that wins its fight or gets its attack past the blockers; undefined when none does.
 */
export function combatShieldColor(ctx: Ctx): string | undefined {
  for (const sid of [...ctx.view.zones.stack].reverse()) {
    if (controller(ctx, sid) !== ctx.me) continue;
    for (const p of stackPrograms(ctx, sid)) {
      const sh = shieldOf(p);
      if (sh === undefined) continue;
      const only = sh.spec === null ? undefined : chosenTargets(ctx, sid, sh.spec).flatMap((t) => (t.kind === 'object' ? [t.id] : []));
      const plan = combatShieldPlan(ctx, sh, ctx.view.objects[sid]?.stack?.sourceId ?? null, only ?? creatures(ctx, ctx.me));
      return plan?.quality.startsWith('color:') ? plan.quality.slice('color:'.length) : undefined;
    }
  }
  return undefined;
}

/**
 * The colors a protection shield should name: those of the opponent's topmost spell or ability, when it would kill a creature of the bot's or
 * damage the bot (empty otherwise).
 */
export function threatColors(ctx: Ctx): readonly string[] {
  const top = opposingTop(ctx);
  if (top === null) return [];
  const harm = stackHarmToMe(ctx);
  if (threatened(ctx, { qualities: null }).length === 0 && harm.damage + harm.loss <= 0) return [];
  return sourceChars(ctx, top)?.colors ?? [];
}

/** Is the opponent's topmost spell or ability, when it threatens the bot (`threatColors`), from an artifact source (CR 702.16b "protection from artifacts")? */
export function threatFromArtifact(ctx: Ctx): boolean {
  const top = opposingTop(ctx);
  if (top === null) return false;
  const harm = stackHarmToMe(ctx);
  if (threatened(ctx, { qualities: null }).length === 0 && harm.damage + harm.loss <= 0) return false;
  return sourceChars(ctx, top)?.types.includes('Artifact') ?? false;
}

// ---- phasing out everything the bot controls (Teferi's Protection, CR 702.26) --------------------------------------------------------------------

/**
 * "All permanents you control phase out" (CR 702.26b, 702.26d: a phased-out permanent is treated as though it doesn't exist, so nothing on the stack
 * can destroy, exile or target it): worth casting when an opponent's spell or ability on the stack would take two or more of the bot's creatures (a
 * sweep, a split of damage); one creature is left to a cheaper answer. Undefined when the program does not phase out the bot's permanents.
 */
function phaseOutScore(ctx: Ctx, program: EffectProgram | undefined): number | undefined {
  if (!program || program.modes) return undefined;
  const all = allSteps(program.steps).some((st) => st.op === 'phaseOut' && (st as { what?: { ref?: string; filter?: ObjectFilter } }).what?.ref === 'each'
    && (st as { what: { filter?: ObjectFilter } }).what.filter?.controller === 'you' && Object.keys((st as { what: { filter?: ObjectFilter } }).what.filter ?? {}).length === 1);
  if (!all) return undefined;
  const saved = creatures(ctx, ctx.me).map((id) => stackSaveGain(ctx, id, { power: 0, toughness: 0 }, ['phaseOut'])).filter((v) => v > 0);
  return saved.length >= 2 ? 100 + saved.reduce((n, v) => n + v, 0) : 0;
}

// ---- regeneration (CR 701.19) ------------------------------------------------------------------------------------------------------------------

/** "Regenerate ~" (the source itself): the creature it shields, or undefined when the program is not only that. */
function regeneratesSelf(program: EffectProgram | undefined, source: ObjectId | null): ObjectId | undefined {
  if (!program || program.modes || source === null) return undefined;
  const steps = program.steps;
  return steps.length > 0 && steps.every((st) => st.op === 'regenerate' && (st.what as { ref?: string }).ref === 'self') ? source : undefined;
}

/**
 * The mana the creature's own "Regenerate ~" ability costs (Drudge Skeletons {B}, Troll Ascetic {1}{G}), when it has one paid with mana alone: [] when
 * it already has a regeneration shield. Undefined: it has neither.
 */
export function selfRegenCost(ctx: Ctx, id: ObjectId): ManaSymbol[] | undefined {
  if (regenerationAvailable(ctx.state, id)) return [];
  for (const { def } of ctx.chars(id)?.abilities ?? []) {
    if (def.kind !== 'activated' || def.isMana || def.cost.tap || def.cost.untap || (def.cost.other ?? []).length > 0 || def.cost.loyalty !== undefined) continue;
    if (regeneratesSelf(programOf(def), id) === id) return def.cost.mana ?? [];
  }
  return undefined;
}

/**
 * Is the bot's creature about to be destroyed (CR 701.19a: what a regeneration shield replaces)? An opponent's spell or ability on top of the stack
 * that destroys it or deals it lethal damage (not one that exiles it or gives -N/-N, which no shield stops, nor one that says it can't be regenerated), or, before combat damage, the damage of the creatures
 * it blocks or is blocked by (fight.ts).
 */
export function aboutToDie(ctx: Ctx, id: ObjectId, pastOwn = false): boolean {
  if (kw(ctx, id, 'indestructible') || umbraArmored(ctx, id)) return false;
  // `pastOwn`: read the opponent's topmost object, below the bot's own (the save being cast or targeted; the caller checks for one already saving it)
  const top = pastOwn ? [...ctx.view.zones.stack].reverse().find((sid) => controller(ctx, sid) !== ctx.me) ?? null : stackTop(ctx);
  if (top !== null) {
    if (controller(ctx, top) === ctx.me) return false;
    // "It can't be regenerated" (Terminate): a shield does nothing (CR 701.19c)
    const o = ctx.view.objects[top];
    if (/can't be regenerated/i.test(o ? ctx.view.defs[o.defId]?.faces[o.stack?.face ?? 0]?.oracleText ?? '' : '')) return false;
    let damage = 0;
    for (const u of stackSummary(ctx, top).uses) {
      if (!chosenTargets(ctx, top, u.spec.id).some((t) => t.kind === 'object' && t.id === id)) continue;
      if (u.kind === 'destroy') return true;
      if (u.kind === 'damage') damage += u.amount; // a -N/-N is not destruction (CR 704.5f): no shield saves from it
    }
    // "Destroy all creatures" (Day of Judgment), "deals 2 damage to each creature" (Pyroclasm): untargeted, it destroys the creature all the same
    const caster = controller(ctx, top);
    for (const w of stackSummary(ctx, top).sweeps) {
      if (caster === null || w.choice !== undefined || !sweepReaches(ctx, id, w, caster)) continue;
      if (w.kind === 'destroy') return true;
      if (w.kind === 'damage') damage += w.damage;
    }
    return damage > 0 && damage >= lethalDamage(ctx, id);
  }
  const combat = ctx.view.combat;
  if (!combat || step(ctx) !== 'declareBlockers' || (combat.damageSteps ?? 0) > 0) return false;
  // the estimate without the shield this would make (fight.ts counts a shield the creature can still get)
  const bare = { ...fighter(ctx, id), regen: false };
  const att = combat.attackers.find((a) => a.id === id);
  if (att && att.blockedBy.length > 0) return fight(bare, att.blockedBy.map((b) => fighter(ctx, b))).attackerDies;
  const blk = combat.blockers.find((b) => b.id === id);
  if (blk) return blk.blocking.some((a) => fight(fighter(ctx, a), [bare]).killed.includes(id));
  return false;
}

/**
 * The score of "Regenerate ~" (Drudge Skeletons), or undefined when the program is not one: the creature's value when it is about to be destroyed and
 * has no shield yet, else 0. Without this the shield would be made at the end of the opponent's turn for nothing (a shield lasts only this turn,
 * CR 701.19a).
 */
export function regenerateScore(ctx: Ctx, program: EffectProgram | undefined, source: ObjectId | null): number | undefined {
  const id = regeneratesSelf(program, source);
  if (id === undefined) return undefined;
  if (regenerationAvailable(ctx.state, id) || !aboutToDie(ctx, id)) return 0;
  return 20 + value(ctx, id);
}

// ---- sacrifice outlets (CR 701.21a) ---------------------------------------------------------------------------------------------------------------

/**
 * What the bot's creature leaves behind when it dies (put into a graveyard from the battlefield, CR 700.4): persist with no -1/-1 counter on it
 * (CR 702.79a), undying with no +1/+1 counter on it (CR 702.93a), or a "when this dies" trigger of its own (CR 603.6c, 603.10a).
 */
export function diesValue(ctx: Ctx, id: ObjectId): boolean {
  const o = ctx.view.objects[id];
  if (kw(ctx, id, 'persist') && (o?.counters['-1/-1'] ?? 0) === 0) return true;
  if (kw(ctx, id, 'undying') && (o?.counters['+1/+1'] ?? 0) === 0) return true;
  return (ctx.chars(id)?.abilities ?? []).some(({ def: a }) => a.kind === 'triggered'
    && a.trigger.on.some((e) => e.ev === 'zoneChange' && e.subject?.self === true && e.to === 'graveyard' && (e.from === undefined || e.from === 'battlefield')));
}

/**
 * The life an opponent loses when the bot's creature `dying` dies, from the "whenever ~ or another creature [you control] dies, target player / each
 * opponent loses N life" triggers of the bot's permanents `alive` (Blood Artist, Zulaport Cutthroat; CR 603.6c, 603.10a: the dying creature's own
 * ability sees its death, so it is one of `alive`).
 */
export function deathDrain(ctx: Ctx, dying: ObjectId, alive: readonly ObjectId[]): number {
  let n = 0;
  for (const id of alive) {
    for (const { def: a } of ctx.chars(id)?.abilities ?? []) {
      if (a.kind !== 'triggered' || a.interveningIf !== undefined) continue;
      const dies = a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'graveyard' && e.from === 'battlefield' && e.subject !== undefined
        && (e.subject.self !== true || id === dying) && (e.subject.self === true || matches(ctx, dying, e.subject as ObjectFilter)));
      if (!dies) continue;
      for (const st of a.effect.steps) {
        if (st.op !== 'loseLife' || typeof st.amount !== 'number') continue;
        const who = st.who as { ref?: string; who?: string; id?: string };
        const targetsPlayer = who.ref === 'target' && a.effect.targets.some((t) => t.id === who.id && t.kind === 'player');
        if (targetsPlayer || (who.ref === 'each' && who.who === 'opponent')) n += st.amount;
      }
    }
  }
  return n;
}

/**
 * A permanent of an opponent's the bot controls only until end of turn ("gain control of target creature until end of turn", Threaten, Act of Treason;
 * CR 611.2a, 613.1b), once the bot's combat this turn is over (its second main phase or end step): it goes back to its owner at the cleanup (CR 514.2),
 * so a sacrifice outlet takes it for free.
 */
export function borrowedSpent(ctx: Ctx, id: ObjectId): boolean {
  return isMyTurn(ctx) && ['main2', 'end'].includes(step(ctx)) && borrowedThisTurn(ctx, id);
}

/**
 * A permanent of an opponent's the bot controls only until end of turn (Threaten, Act of Treason, Zealous Conscripts; CR 611.2a, 613.1b): it goes back to
 * its owner at the cleanup (CR 514.2), so it is never one of the bot's blockers on the opponent's next turn, and losing it costs the bot nothing.
 */
export function borrowedThisTurn(ctx: Ctx, id: ObjectId): boolean {
  if (ctx.view.objects[id]?.owner === ctx.me) return false;
  return (ctx.state.continuousEffects ?? []).some((r) => r.controller === ctx.me && r.duration.d === 'endOfTurn' && r.effect.s === 'continuous'
    && r.effect.mods.some((m) => m.layer === 2)
    && r.effect.affects.ref === 'fixed' && 'objects' in r.effect.affects && r.effect.affects.objects.some((o) => o.id === id));
}

/**
 * A permanent of the bot's own that an opponent controls only until end of turn (Act of Treason, Threaten; CR 611.2a, 613.1b): it comes back to the bot at
 * the cleanup (CR 514.2), so killing it costs the bot its own card, and its death triggers are that opponent's (CR 603.3a).
 */
export function lentThisTurn(ctx: Ctx, id: ObjectId): boolean {
  if (ctx.view.objects[id]?.owner !== ctx.me) return false;
  const holder = controller(ctx, id);
  if (holder === ctx.me) return false;
  return (ctx.state.continuousEffects ?? []).some((r) => r.controller === holder && r.duration.d === 'endOfTurn' && r.effect.s === 'continuous'
    && r.effect.mods.some((m) => m.layer === 2)
    && r.effect.affects.ref === 'fixed' && 'objects' in r.effect.affects && r.effect.affects.objects.some((o) => o.id === id));
}

/**
 * Is the topmost object on the stack the permanent's own triggered ability that sacrifices or exiles it ("At the beginning of the end step, sacrifice
 * ~": Ball Lightning; CR 603.2, 701.21a)? It goes as that ability resolves, so a sacrifice outlet takes it first for free.
 */
function sacrificesItselfNow(ctx: Ctx, id: ObjectId): boolean {
  // under the bot's own ability being activated, whose cost is paid once it is on the stack (CR 602.2a-b)
  const top = [...ctx.view.zones.stack].reverse().find((sid) => ctx.view.objects[sid]?.stack?.kind !== 'activated' || controller(ctx, sid) !== ctx.me);
  const o = top !== undefined ? ctx.view.objects[top] : undefined;
  if (!o?.stack || o.stack.kind !== 'triggered' || o.stack.sourceId !== id || controller(ctx, top!) !== ctx.me) return false;
  return stackPrograms(ctx, top!).some((p) => p.steps.some((st) => {
    const x = st as { op: string; what?: { ref?: string }; to?: { zone?: string } };
    return x.what?.ref === 'self' && (x.op === 'sacrifice' || (x.op === 'move' && x.to?.zone === 'exile'));
  }));
}

/** Whether the bot's own topmost triggered ability is about to sacrifice or exile its source (`sacrificesItselfNow`), which an outlet can take first. */
export function ownTriggerTakesSource(ctx: Ctx): boolean {
  const top = ctx.view.zones.stack.at(-1);
  const src = top !== undefined ? ctx.view.objects[top]?.stack?.sourceId : undefined;
  return src !== undefined && sacrificesItselfNow(ctx, src);
}

/**
 * Does the opponent's spell or ability `top` take the bot's permanent away for good in some way `lostAnyway` does not read from its targeted uses: an
 * Aura spell that gains control of what it enchants (Control Magic; CR 303.4a, 613.1b), a targeted "gain control" with no duration (CR 611.2a),
 * a targeted bounce of a token (it ceases to exist, CR 111.7, 704.5d), or an untargeted sweep that kills it ("destroy all creatures", CR 701.8a;
 * a bounce or exile sweep only for a token) outside a choice its controller makes (CR 608.2d)?
 */
function takenAnyway(ctx: Ctx, top: ObjectId, id: ObjectId): boolean {
  const o = ctx.view.objects[top];
  const token = ctx.view.objects[id]?.kind === 'token';
  if (o?.stack?.kind === 'spell' && ctx.chars(top)?.subtypes.includes('Aura') && (o.stack.targets ?? []).flat().some((t) => t.kind === 'object' && t.id === id)) {
    const abilities = ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.abilities ?? [];
    if (abilities.some((a) => a.kind === 'static' && a.effects.some((e) => e.s === 'continuous' && (e.affects as { ref?: string }).ref === 'attachedTo'
      && e.mods.some((m) => m.layer === 2)))) return true;
  }
  const s = stackSummary(ctx, top);
  const src = o?.stack?.sourceId ?? top;
  const temporary = stackPrograms(ctx, top).some((p) => p.steps.some((st) => st.op === 'effect' && (st as { duration?: unknown }).duration !== undefined
    && JSON.stringify(st).includes('"layer":2')));
  for (const u of s.uses) {
    if (!chosenTargets(ctx, top, u.spec.id).some((t) => t.kind === 'object' && t.id === id)) continue;
    if (!estimatePool(ctx, u.spec, src).objects.includes(id)) continue;
    if (u.kind === 'steal' && !temporary) return true;
    if (u.kind === 'bounce' && token) return true;
  }
  const caster = controller(ctx, top);
  if (caster === null || regenerationAvailable(ctx.state, id)) return false;
  return s.sweeps.some((w) => w.choice === undefined && (w.kind !== 'remove' || token) && sweepTakes(ctx, id, w, caster));
}

/**
 * The bot's own permanent an opponent controls only until end of turn (Threaten, Act of Treason aimed at it; CR 611.2a, 613.1b): it comes back to the
 * bot at the cleanup (CR 514.2), so killing it is killing the bot's own.
 */
export function loanedAway(ctx: Ctx, id: ObjectId): boolean {
  if (ctx.view.objects[id]?.owner !== ctx.me || controller(ctx, id) === ctx.me) return false;
  return (ctx.state.continuousEffects ?? []).some((r) => r.controller !== ctx.me && r.duration.d === 'endOfTurn' && r.effect.s === 'continuous'
    && r.effect.mods.some((m) => m.layer === 2)
    && r.effect.affects.ref === 'fixed' && 'objects' in r.effect.affects && r.effect.affects.objects.some((o) => o.id === id));
}

/**
 * The toughness an opponent's Aura spell on the stack takes from the bot's creature it targets ("Enchanted creature gets -2/-2.": Dead Weight;
 * CR 303.4f, 613.4c): attached as it resolves, the creature dies to the state-based action if that is all its toughness (CR 704.5f).
 */
function auraShrinks(ctx: Ctx, top: ObjectId, id: ObjectId): number {
  const o = ctx.view.objects[top];
  if (o?.stack?.kind !== 'spell' || !ctx.chars(top)?.subtypes.includes('Aura')) return 0;
  if (!(o.stack.targets ?? []).flat().some((t) => t.kind === 'object' && t.id === id)) return 0;
  let n = 0;
  for (const a of ctx.view.defs[o.defId]?.faces[o.stack.face ?? 0]?.abilities ?? []) {
    if (a.kind !== 'static' || a.condition !== undefined) continue;
    for (const e of a.effects) {
      if (e.s !== 'continuous' || (e.affects as { ref?: string }).ref !== 'attachedTo') continue;
      for (const m of e.mods) if (m.layer === '7c' && typeof m.toughness === 'number' && m.toughness < 0) n += -m.toughness;
    }
  }
  return n;
}

/**
 * Is the bot's creature about to leave the battlefield whatever it does, so that sacrificing it loses nothing (CR 701.21a)? An opponent's spell or ability
 * on top of the stack that targets it to exile or destroy it (not an indestructible one), or deals it lethal damage or gives it lethal -N/-N with what it
 * already has (CR 704.5f-g); or, in the declare blockers step before combat damage, a fight it loses without killing what it fights (fight.ts), where the
 * attacker it blocks has no trample (CR 702.19e: with its blocker gone, a trampler assigns all its damage to the player). A removal that pays its controller
 * back ("its controller gains life equal to its power", "its controller may search ...": Swords to Plowshares, Path to Exile) does not count unless the
 * creature leaves something behind when it dies (`diesValue`): sacrificing it would only give up the payment.
 */
export function lostAnyway(ctx: Ctx, id: ObjectId): boolean {
  return lostTo(ctx, id, false);
}

/**
 * The life an opponent's removal on top of the stack gives back for the bot's creature it takes ("Exile target creature. Its controller gains life equal
 * to its power.": Swords to Plowshares), when that is all it gives back (no land searched for: Path to Exile) and the creature leaves nothing behind
 * (`diesValue`); undefined for anything else. A "sacrifice this" ability of the creature used in response gives up only that life (CR 608.2b).
 */
export function lifeBackOnly(ctx: Ctx, id: ObjectId): number | undefined {
  if (!lostTo(ctx, id, true) || lostTo(ctx, id, false)) return undefined;
  const top = [...ctx.view.zones.stack].reverse().find((sid) => controller(ctx, sid) !== ctx.me);
  if (top === undefined) return undefined;
  const steps = JSON.stringify(stackPrograms(ctx, top).map((p) => p.steps));
  if (/"op":"search"/.test(steps) || !/"op":"gainLife"/.test(steps)) return undefined;
  return Math.max(0, pt(ctx, id).power);
}

function lostTo(ctx: Ctx, id: ObjectId, paidBackToo: boolean): boolean {
  if (controller(ctx, id) !== ctx.me) return false;
  if (borrowedSpent(ctx, id)) return true;
  if (sacrificesItselfNow(ctx, id)) return true;
  // the opponent's topmost object: the bot's own ability above it is the one being activated, whose cost is paid once it is on the stack (CR 602.2a-b)
  const stack = ctx.view.zones.stack;
  const top = [...stack].reverse().find((sid) => controller(ctx, sid) !== ctx.me) ?? null;
  if (top !== null) {
    let gone = false;
    let damage = 0;
    // a target it can no longer be (protection or hexproof gained since, CR 608.2b) is not hit; a regeneration shield replaces destruction (CR 701.19a)
    const src = ctx.view.objects[top]?.stack?.sourceId ?? top;
    const shielded = kw(ctx, id, 'indestructible') || regenerationAvailable(ctx.state, id) || umbraArmored(ctx, id); // and umbra armor (CR 702.89a)
    damage += auraShrinks(ctx, top, id);
    // the target words are the caster's ("target creature an opponent controls": Ravenous Chupacabra), and so is who may not target it (hexproof)
    const caster = controller(ctx, top);
    const side: Ctx = caster === null ? ctx : { ...ctx, me: caster };
    for (const u of stackSummary(ctx, top).uses) {
      if (!chosenTargets(ctx, top, u.spec.id).some((t) => t.kind === 'object' && t.id === id)) continue;
      if (!estimatePool(side, u.spec, src).objects.includes(id)) continue;
      if (u.kind === 'exile' || (u.kind === 'destroy' && !shielded)) gone = true;
      else if (u.kind === 'damage' && !shielded) damage += u.amount;
      else if (u.kind === 'debuff' && u.amount < 0) damage += -u.amount; // -N/-N kills an indestructible creature too (CR 704.5f): toughness N or less, less the damage it has
      else if (u.kind === 'counters' && u.polarity === 'harm') damage += u.amount; // N -1/-1 counters (Skinrender) take N toughness the same way (CR 122.1, 704.5f)
    }
    if (!gone && takenAnyway(ctx, top, id)) gone = true;
    if (!gone && !(damage > 0 && damage >= lethalDamage(ctx, id))) return false;
    const paysBack = stackPrograms(ctx, top).some((p) => /"ref":"controllerOf","object":\{"ref":"target"/.test(JSON.stringify(p.steps)));
    return paidBackToo || !paysBack || diesValue(ctx, id);
  }
  const combat = ctx.view.combat;
  if (!combat || step(ctx) !== 'declareBlockers' || (combat.damageSteps ?? 0) > 0) return false;
  const att = combat.attackers.find((a) => a.id === id);
  if (att && att.blockedBy.length > 0) {
    const o = fight(fighter(ctx, id), att.blockedBy.map((b) => fighter(ctx, b)));
    return o.attackerDies && o.killed.length === 0;
  }
  const blk = combat.blockers.find((b) => b.id === id);
  if (!blk || blk.blocking.length === 0) return false;
  // with it gone, the attacker's damage goes to the other blockers (CR 510.1c): it is lost anyway only if they lose no one more for it
  return blk.blocking.every((a) => {
    const ids = combat.blockers.filter((b) => b.blocking.includes(a)).map((b) => b.id);
    const o = fight(fighter(ctx, a), ids.map((b) => fighter(ctx, b)));
    if (!o.killed.includes(id) || o.attackerDies || kw(ctx, a, 'trample')) return false;
    const rest = ids.filter((b) => b !== id);
    return rest.length === 0 || fight(fighter(ctx, a), rest.map((b) => fighter(ctx, b))).killed.length <= o.killed.length - 1;
  });
}

/**
 * The bot's permanent leaves the battlefield at the next end step whatever it does (CR 603.7, 513.1a): its own "At the beginning of the end step,
 * sacrifice ~" (Ball Lightning) or "exile ~", or a delayed trigger waiting to sacrifice or exile it (Sneak Attack, Kiki-Jiki's tokens). Giving it up
 * to an edict or a sacrifice costs hardly anything.
 */
export function leavesAtEndStep(ctx: Ctx, id: ObjectId): boolean {
  const o = ctx.view.objects[id];
  if (o?.zone !== 'battlefield' || controller(ctx, id) !== ctx.me) return false;
  const gone = (st: EffectStep, self: (what: { ref?: string; name?: string } | undefined) => boolean): boolean =>
    (st.op === 'sacrifice' || (st.op === 'move' && st.to.zone === 'exile')) && self((st as { what?: { ref?: string; name?: string } }).what);
  const own = (ctx.chars(id)?.abilities ?? []).some(({ def: a }) => a.kind === 'triggered' && !(a.trigger as { if?: unknown }).if
    && a.trigger.on.length === 1 && a.trigger.on[0]!.ev === 'step' && (a.trigger.on[0] as { step?: string }).step === 'end'
    && a.effect.steps.some((st) => gone(st, (w) => w?.ref === 'self')));
  if (own) return true;
  return (ctx.state.delayedTriggers ?? []).some((r) => (r.when as { step?: string }).step === 'end'
    && r.do.some((st) => gone(st, (w) => w?.ref === 'bound' && w.name !== undefined && (r.captured[w.name] ?? []).some((h) => h.id === id && h.zone === 'battlefield'))));
}

/**
 * The bot's permanent that the spell or ability on top of the stack, an opponent's, targets to destroy, exile, take, or kill with damage or -N/-N
 * (CR 608.2b): returning it to its owner's hand first leaves that spell without its target, so it does nothing to it.
 */
export function takenByTop(ctx: Ctx, id: ObjectId): boolean {
  const st = ctx.view.zones.stack;
  // the bot's own spell still being cast, its targets not chosen yet (CR 601.2c), sits above the spell it answers
  const casting = (sid: ObjectId | undefined): boolean => sid !== undefined && controller(ctx, sid) === ctx.me && (ctx.view.objects[sid]?.stack?.targets ?? []).every((ts) => ts.length === 0);
  const top = casting(st[st.length - 1]) ? st[st.length - 2] : st[st.length - 1];
  if (top === undefined || controller(ctx, top) === ctx.me || controller(ctx, id) !== ctx.me) return false;
  return stackSummary(ctx, top).uses.some((u) => u.polarity === 'harm' && chosenTargets(ctx, top, u.spec.id).some((t) => t.kind === 'object' && t.id === id) && (
    u.kind === 'destroy' ? !kw(ctx, id, 'indestructible') && !umbraArmored(ctx, id)
      : u.kind === 'damage' ? !kw(ctx, id, 'indestructible') && !umbraArmored(ctx, id) && u.amount > 0 && u.amount >= lethalDamage(ctx, id)
      : u.kind === 'debuff' ? -u.amount >= lethalDamage(ctx, id) && lethalDamage(ctx, id) > 0
      : u.kind === 'exile' || u.kind === 'steal'));
}

/** The protection shield a spell or ability program gives (Gods Willing, Mother of Runes, Brave the Elements), read by the block planner (block-tricks.ts). */
export const shieldOfProgram = shieldOf;
