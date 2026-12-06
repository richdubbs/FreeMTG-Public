/**
 * The order of the bot's own simultaneous triggered abilities (CR 603.3b): the first one in the answer goes on the stack first and resolves last. The bot
 * lets the abilities that only build up its side (it gains life, creates tokens for itself, puts +1/+1 counters on its own creatures) resolve first, so
 * the others see the result: a life gain before "you lose 1 life" at 1 life (CR 704.5a is checked between resolutions, CR 117.5), a +1/+1 counter before
 * "deals damage equal to its power" (CR 608.2h reads the power on resolution). The others keep the engine's order.
 */
import { findAbility, type AbilityDef, type OrderDecision, type PendingTrigger } from '@openmtg/engine';
import type { Ctx } from './context';

/** The ability behind one of the bot's pending triggers, as the view shows it: its inline ability, its printed one, else the one its source has with that key. */
function pendingDef(ctx: Ctx, t: PendingTrigger): AbilityDef | undefined {
  if (t.inline) return t.inline;
  const o = ctx.view.objects[t.sourceId] ?? ctx.view.lki?.[t.sourceId]?.object;
  const ref = t.abilityRef;
  if (ref.source === 'printed' && ref.index >= 0) {
    const a = ctx.view.defs[o?.defId ?? '']?.faces[ref.face]?.abilities[ref.index];
    if (a) return a;
  }
  if (ref.key !== undefined && ctx.view.objects[t.sourceId]) {
    try { return findAbility(ctx.state, t.sourceId, ref.key)?.def; } catch { return undefined; }
  }
  return undefined;
}

const isYou = (w: unknown): boolean => (w as { ref?: string } | undefined)?.ref === 'you';
/** "on each creature you control" or "on ~": the bot's own permanents only. */
function ownPermanents(on: unknown): boolean {
  const r = on as { ref?: string; filter?: { controller?: string } } | undefined;
  return r?.ref === 'self' || (r?.ref === 'each' && r.filter?.controller === 'you');
}

/** Every effect step of an ability, nested ones included (an "if", a "may", a choice of modes). */
function steps(node: unknown, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(node)) { for (const n of node) steps(n, out); return out; }
  if (!node || typeof node !== 'object') return out;
  const o = node as Record<string, unknown>;
  if (typeof o['op'] === 'string') out.push(o);
  for (const v of Object.values(o)) steps(v, out);
  return out;
}

/** An ability that only adds to the bot's side: some step gains it life, makes it tokens or puts +1/+1 counters on its own permanents, and no step costs it life or a discard, and none sacrifices anything. */
function buildsUp(a: AbilityDef | undefined): boolean {
  if (!a || a.kind !== 'triggered') return false;
  const all = steps(a.effect);
  const gains = all.some((s) => (s['op'] === 'gainLife' && isYou(s['who'])) || (s['op'] === 'createToken' && isYou(s['who']))
    || (s['op'] === 'putCounters' && s['kind'] === '+1/+1' && ownPermanents(s['on'])));
  const costs = all.some((s) => ((s['op'] === 'loseLife' || s['op'] === 'discard') && isYou(s['who'])) || s['op'] === 'sacrifice');
  return gains && !costs;
}

/** The bot's order for its own pending triggers; undefined when the question is not about its pending triggers (cards on top of a library and the like). */
export function triggerOrder(ctx: Ctx, d: OrderDecision): string[] | undefined {
  const pending = new Map((ctx.state.pendingTriggers ?? []).map((t) => [t.id, t]));
  if (d.items.length < 2 || !d.items.every((i) => pending.get(i.id)?.controller === ctx.me)) return undefined;
  const up = new Set(d.items.filter((i) => buildsUp(pendingDef(ctx, pending.get(i.id)!))).map((i) => i.id));
  if (up.size === 0 || up.size === d.items.length) return undefined;
  const ids = d.items.map((i) => i.id);
  return [...ids.filter((id) => !up.has(id)), ...ids.filter((id) => up.has(id))];
}
