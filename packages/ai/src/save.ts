/**
 * Saving the bot's creature from an opponent's removal with a spell or ability that names it: "Regenerate target creature" (Regenerate, CR 701.19a)
 * against destruction or lethal damage, and "Exile target creature you control, then return it to the battlefield" (Ephemerate, Cloudshift; CR 400.7,
 * 608.2b) against any removal that targets it, so the removal has no legal target left. Held otherwise: a shield lasts only this turn; a blink with
 * nothing to dodge is weighed as a blink for value.
 */
import { regenerationAvailable, type EffectProgram, type ManaSymbol, type ObjectFilter, type ObjectId, type TargetChoice } from '@openmtg/engine';
import { controller, creatures, kw, lethalDamage, pt, type Ctx } from './context';
import { chosenTargets, stackPrograms, stackSummary } from './source';
import { aboutToDie, illegalTargetOf } from './rescue';
import { modePrograms, programOf } from './intent';
import { matches } from './targets';
import { value } from './value';

type Save = { kind: 'regenerate' | 'blink'; spec: string };

/** What a one-target program does to save its target: regenerates it, or exiles it and returns it at once. Undefined: neither. */
export function saveOf(program: EffectProgram | undefined): Save | undefined {
  if (!program || program.modes || program.targets.length !== 1) return undefined;
  const spec = program.targets[0]!;
  if (spec.kind !== 'object' || !(spec.filter?.types ?? []).includes('Creature')) return undefined;
  const steps = program.steps as readonly { op: string; what?: { ref?: string; id?: string; name?: string }; to?: { zone?: string }; as?: string }[];
  if (steps.length > 0 && steps.every((st) => st.op === 'regenerate' && st.what?.ref === 'target' && st.what.id === spec.id)) return { kind: 'regenerate', spec: spec.id };
  if (spec.filter?.controller === 'you' && steps.length === 2 && steps[0]!.op === 'move' && steps[0]!.what?.ref === 'target' && steps[0]!.what.id === spec.id
    && steps[0]!.to?.zone === 'exile' && steps[0]!.as !== undefined && steps[1]!.op === 'move' && steps[1]!.what?.ref === 'bound'
    && steps[1]!.what.name === steps[0]!.as && steps[1]!.to?.zone === 'battlefield') return { kind: 'blink', spec: spec.id };
  return undefined;
}

/** The topmost spell or ability on the stack an opponent controls. */
function opposingTop(ctx: Ctx): ObjectId | null {
  const st = ctx.view.zones.stack;
  for (let i = st.length - 1; i >= 0; i--) if (controller(ctx, st[i]!) !== ctx.me) return st[i]!;
  return null;
}

/** A spell or ability of the bot's already on the stack that saves this creature the same way (one is enough). */
function alreadySaving(ctx: Ctx, id: ObjectId, kind: Save['kind']): boolean {
  const top = opposingTop(ctx);
  const st = ctx.view.zones.stack;
  for (let i = st.length - 1; i >= 0 && st[i] !== top; i--) {
    const sid = st[i]!;
    if (controller(ctx, sid) !== ctx.me) continue;
    for (const p of stackPrograms(ctx, sid)) {
      const sv = saveOf(p);
      if (sv?.kind === kind && chosenTargets(ctx, sid, sv.spec).some((t) => t.kind === 'object' && t.id === id)) return true;
    }
  }
  return false;
}

/**
 * The bot's creatures the opponent's topmost spell or ability would take, that this save covers: for a regeneration, destruction or lethal damage
 * (not exile, -N/-N or "can't be regenerated", CR 701.19a, 701.19c); for a blink, any removal that targets it (a new object is not its target,
 * CR 400.7, 608.2b), but never a token (it would cease to exist in exile, CR 111.7).
 */
function saveable(ctx: Ctx, save: Save, program: EffectProgram): ObjectId[] {
  const top = opposingTop(ctx);
  // no removal on the stack: a creature about to die in combat (Asceticism on a blocker the attacker kills, CR 701.19a, 510.2)
  if (top === null) {
    const f = program.targets.find((t) => t.id === save.spec)?.filter;
    return save.kind !== 'regenerate' ? [] : creatures(ctx, ctx.me).filter((id) => (!f || matches(ctx, id, f)) && !regenerationAvailable(ctx.state, id)
      && aboutToDie(ctx, id, true) && !alreadySaving(ctx, id, 'regenerate'));
  }
  const o = ctx.view.objects[top];
  const text = o ? ctx.view.defs[o.defId]?.faces[o.stack?.face ?? 0]?.oracleText ?? '' : '';
  if (save.kind === 'regenerate' && /can't be regenerated/i.test(text)) return [];
  const filter = program.targets.find((t) => t.id === save.spec)?.filter;
  const damage = new Map<ObjectId, number>();
  const out: ObjectId[] = [];
  for (const u of stackSummary(ctx, top).uses) {
    if (u.polarity !== 'harm') continue;
    for (const t of chosenTargets(ctx, top, u.spec.id)) {
      if (t.kind !== 'object' || controller(ctx, t.id) !== ctx.me || !creatures(ctx, ctx.me).includes(t.id) || out.includes(t.id)) continue;
      if (filter && !matches(ctx, t.id, filter)) continue;
      if (illegalTargetOf(ctx, t.id, top) || kw(ctx, t.id, 'indestructible') && u.kind !== 'exile' && u.kind !== 'bounce' && u.kind !== 'steal' && u.kind !== 'debuff') continue;
      if (save.kind === 'regenerate') {
        if (regenerationAvailable(ctx.state, t.id)) continue;
        if (u.kind === 'destroy') out.push(t.id);
        if (u.kind === 'damage') damage.set(t.id, (damage.get(t.id) ?? 0) + u.amount);
        continue;
      }
      const x = ctx.view.objects[t.id];
      if (x?.kind === 'token' || ctx.view.defs[x?.defId ?? '']?.isToken) continue;
      const lost = u.kind === 'destroy' || u.kind === 'exile' || u.kind === 'bounce' || u.kind === 'steal'
        || (u.kind === 'damage' && u.amount > 0 && u.amount >= lethalDamage(ctx, t.id))
        || (u.kind === 'debuff' && -u.amount >= lethalDamage(ctx, t.id) && lethalDamage(ctx, t.id) > 0);
      if (lost) out.push(t.id);
    }
  }
  for (const [id, n] of damage) if (n > 0 && n >= lethalDamage(ctx, id) && !out.includes(id)) out.push(id);
  return out.filter((id) => !alreadySaving(ctx, id, save.kind));
}

/** The score of a regeneration or blink that saves a creature of the bot's from the opponent's removal on the stack; 0 when a regeneration saves nothing; undefined: not one, or a blink that saves nothing. */
export function saveScore(ctx: Ctx, program: EffectProgram | undefined): number | undefined {
  const save = saveOf(program);
  if (save === undefined) return undefined;
  const ids = saveable(ctx, save, program!);
  // a blink with nothing to dodge is left to the blink-for-value reading (targets.ts#blinkScore): an enters ability to use again
  if (ids.length === 0) return save.kind === 'blink' ? undefined : 0;
  return 20 + Math.max(...ids.map((id) => value(ctx, id)));
}

/** The target of the bot's own save on top of the stack: the most valuable creature it saves. Undefined: not one, or nothing to save. */
export function saveTargets(ctx: Ctx, top: ObjectId, program: EffectProgram | undefined, targetText: string): TargetChoice[] | undefined {
  const save = saveOf(program);
  if (save === undefined || controller(ctx, top) !== ctx.me || program!.targets.find((t) => t.id === save.spec)?.text !== targetText) return undefined;
  const best = saveable(ctx, save, program!).sort((a, b) => value(ctx, b) - value(ctx, a))[0];
  return best !== undefined ? [{ kind: 'object', id: best }] : undefined;
}

/** "Regenerate each creature you control" (Golgari Charm's third mode): the filter of the creatures it shields. Undefined: the program is not only that. */
function teamRegenOf(program: EffectProgram | undefined): ObjectFilter | undefined {
  if (!program || program.modes || program.targets.length > 0 || program.steps.length !== 1) return undefined;
  const st = program.steps[0] as { op: string; what?: { ref?: string; filter?: ObjectFilter } };
  return st.op === 'regenerate' && st.what?.ref === 'each' && st.what.filter?.controller === 'you' ? st.what.filter : undefined;
}

/**
 * What a "regenerate each creature you control" saves now: the value of the bot's creatures it covers that are about to be destroyed (CR 701.19a).
 * `pastOwn`: the spell is the bot's own on top of the stack, its mode being chosen.
 */
export function teamRegenGain(ctx: Ctx, program: EffectProgram | undefined, pastOwn = false): number | undefined {
  const f = teamRegenOf(program);
  if (f === undefined) return undefined;
  return creatures(ctx, ctx.me).filter((id) => matches(ctx, id, f) && !regenerationAvailable(ctx.state, id) && aboutToDie(ctx, id, pastOwn))
    .reduce((n, id) => n + value(ctx, id), 0);
}

/**
 * The score of a spell or ability that regenerates each creature of the bot's (Golgari Charm), or of one of its modes: 20 plus what it saves. 0 for a
 * program that is only that and saves nothing (a shield lasts only this turn); undefined otherwise, or when no mode saves anything.
 */
export function teamRegenScore(ctx: Ctx, program: EffectProgram | undefined): number | undefined {
  const own = teamRegenGain(ctx, program);
  if (own !== undefined) return own > 0 ? 20 + own : 0;
  const best = Math.max(0, ...modePrograms(program).map((m) => teamRegenGain(ctx, m) ?? 0));
  return best > 0 ? 20 + best : undefined;
}

/** The program without its modes that only regenerate each creature of the bot's while that saves nothing (a shield lasts only this turn, CR 701.19a). */
export function withoutIdleTeamRegen(ctx: Ctx, program: EffectProgram | undefined): EffectProgram | undefined {
  if (!program?.modes) return program;
  const options = program.modes.options.filter((o) => (teamRegenGain(ctx, o.program) ?? 1) > 0);
  return options.length === program.modes.options.length ? program : { ...program, modes: { ...program.modes, options } };
}

/** The mana cost and creature filter of each "{cost}: Regenerate target creature" ability of the bot's permanents paid with mana alone (Asceticism). */
export function targetRegenAbilities(ctx: Ctx): { cost: ManaSymbol[]; filter: ObjectFilter | undefined }[] {
  const out: { cost: ManaSymbol[]; filter: ObjectFilter | undefined }[] = [];
  for (const id of ctx.view.zones.battlefield) {
    if (controller(ctx, id) !== ctx.me) continue;
    for (const { def } of ctx.chars(id)?.abilities ?? []) {
      if (def.kind !== 'activated' || def.isMana || def.cost.tap || def.cost.untap || (def.cost.other ?? []).length > 0 || def.cost.loyalty !== undefined) continue;
      const p = programOf(def);
      if (saveOf(p)?.kind === 'regenerate') out.push({ cost: def.cost.mana ?? [], filter: p!.targets[0]!.filter });
    }
  }
  return out;
}

/**
 * "{4}{G}: Transform this creature." (Kessig Prowler) in answer to damage aimed at it: the other face is a new set of characteristics on the same object
 * (CR 712.8d-e, 712.18), so a bigger back face survives the damage the spell or ability on the stack will deal (Lightning Bolt on a 2/1 that becomes a
 * 4/4). The score of saving it; undefined when the program is not such a transform, nothing aims lethal damage at it, or its other face would die too.
 */
export function transformSaveScore(ctx: Ctx, program: EffectProgram | undefined, source: ObjectId | null): number | undefined {
  if (!program || source === null || program.modes || program.targets.length > 0 || program.steps.length !== 1) return undefined;
  const st = program.steps[0] as { op: string; what?: { ref?: string }; to?: string };
  if (st.op !== 'changeFace' || st.what?.ref !== 'self' || st.to !== 'transform') return undefined;
  const o = ctx.view.objects[source];
  const def = o ? ctx.view.defs[o.defId] : undefined;
  // only a transforming double-faced card can transform (CR 701.27c, 712.9): a Clone of Kessig Prowler does nothing
  if (!o || !def || def.layout !== 'transform' || def.faces.length !== 2 || controller(ctx, source) !== ctx.me) return undefined;
  const top = opposingTop(ctx);
  if (top === null) return undefined;
  let damage = 0;
  for (const u of stackSummary(ctx, top).uses) {
    if (u.polarity !== 'harm' || !chosenTargets(ctx, top, u.spec.id).some((t) => t.kind === 'object' && t.id === source)) continue;
    if (u.kind !== 'damage') return undefined; // destroy, exile, bounce: the other face goes the same way
    damage += u.amount;
  }
  if (damage <= 0 || damage < lethalDamage(ctx, source)) return undefined;
  const face = Math.min(o.face, 1);
  const now = Number(def.faces[face]!.toughness);
  const other = Number(def.faces[1 - face]!.toughness);
  if (!Number.isFinite(now) || !Number.isFinite(other)) return undefined;
  // the other face keeps the pumps and the damage already marked (CR 712.18)
  const after = other + (pt(ctx, source).toughness - now) - (o.damage ?? 0);
  return after > damage ? 20 + value(ctx, source) : undefined;
}
