/**
 * CR 701.34a: proliferate. The engine asks for any number of the permanents and players that have a counter (option ids "object:<id>" and
 * "player:<id>"); each chosen one gets one more counter of EACH kind it already has. The bot chooses a holder when that helps its side: its own permanents
 * and itself where the counters are beneficial, the opponent's permanents and the opponent where they are harmful. A lore counter on the bot's own Saga
 * counts by the chapter it reaches next (CR 714.2b, 714.3b): good when that chapter is worth something to the bot, bad when it costs the bot more than it
 * gives. Counters of other kinds (oil, ...) are judged neither way and count for nothing; a holder whose counters do not add up to a gain is skipped.
 */
import type { AbilityDef, ChooseOptionDecision, ObjectId, PlayerId } from '@openmtg/engine';
import { controller, type Ctx } from './context';
import { summarize } from './intent';
import { effectWorth } from './own';

// time and fade counters on a permanent keep a vanishing or fading permanent around (CR 702.63a, 702.32a); rad counters mill and drain their player (CR 725.1)
// charge counters fuel their permanent's own abilities (Everflowing Chalice, Astral Cornucopia, Pentad Prism, Coalition Relic)
const BENEFICIAL = new Set(['+1/+1', 'loyalty', 'shield', 'energy', 'experience', 'time', 'fade', 'charge']);
const HARMFUL = new Set(['-1/-1', 'poison', 'stun', 'rad']);

/** Is this the proliferate decision (CR 701.34a)? */
export const isProliferate = (d: ChooseOptionDecision): boolean => (d.rules ?? []).includes('CR 701.34a');

/** +1 for a counter kind that helps its holder, -1 for one that hurts it, 0 otherwise. */
const polarity = (kind: string): number => (BENEFICIAL.has(kind) ? 1 : HARMFUL.has(kind) ? -1 : 0);

/**
 * One more lore counter on the bot's own Saga with `lore` counters (CR 714.2b, 714.3b): +1 when the chapter it reaches is worth nothing less to the bot,
 * -1 when it costs the bot more than it gives (a sweep of its own creatures), 0 past the final chapter or for a permanent with no chapters.
 */
function loreGain(ctx: Ctx, id: ObjectId, lore: number): number {
  const o = ctx.view.objects[id];
  const chapters = (ctx.view.defs[o?.defId ?? '']?.faces[0]?.abilities ?? []).filter((a): a is Extract<AbilityDef, { kind: 'chapter' }> => a.kind === 'chapter');
  const next = chapters.filter((a) => a.chapters.includes(lore + 1));
  if (next.length === 0) return 0;
  const worth = next.reduce((t, a) => t + effectWorth(ctx, summarize(a.effect), () => 0), 0);
  return worth < 0 ? -1 : 1;
}

/** What one more counter of each kind the holder has is worth to the bot. */
function gain(ctx: Ctx, optionId: string): number {
  const sep = optionId.indexOf(':');
  const kind = optionId.slice(0, sep);
  const ref = optionId.slice(sep + 1);
  let counters: Record<string, number> = {};
  let side: PlayerId | null = null;
  if (kind === 'player') {
    const p = ctx.view.players.find((x) => x.id === ref);
    if (p) counters = { ...p.counters, ...(p.poison > 0 ? { poison: p.poison } : {}) };
    side = p ? p.id : null;
  } else if (kind === 'object') {
    counters = ctx.view.objects[ref]?.counters ?? {};
    side = controller(ctx, ref);
  }
  if (side === null) return 0;
  const sign = side === ctx.me ? 1 : -1;
  return Object.entries(counters).reduce((n, [k, c]) => n + (c <= 0 ? 0 : k === 'lore' && kind === 'object' && side === ctx.me ? loreGain(ctx, ref, c) : sign * polarity(k)), 0);
}

export function chooseProliferate(ctx: Ctx, d: ChooseOptionDecision): string[] {
  const usable = d.options.filter((o) => !o.disabled);
  const ranked = usable.map((o) => ({ id: o.id, g: gain(ctx, o.id) })).sort((a, b) => b.g - a.g);
  const n = Math.min(d.max, Math.max(d.min, ranked.filter((r) => r.g > 0).length));
  return ranked.slice(0, n).map((r) => r.id);
}

/** Would a proliferate now give the bot anything (CR 701.34a)? Some permanent on the battlefield or some player whose counters add up to a gain. */
export function proliferateHelps(ctx: Ctx): boolean {
  const ids = [
    ...ctx.view.players.map((p) => `player:${p.id}`),
    ...Object.entries(ctx.view.objects).filter(([, o]) => o.zone === 'battlefield' && Object.keys(o.counters ?? {}).length > 0).map(([id]) => `object:${id}`),
  ];
  return ids.some((id) => gain(ctx, id) > 0);
}

/**
 * A counter on the bot's own permanent that it is better off without (a -1/-1 or stun counter, CR 122.1): the kinds the bot removes first when a cost
 * ("Remove a counter from a permanent you control", Power Conduit; CR 118.3) lets it choose.
 */
export const hurtsHolder = (kind: string): boolean => HARMFUL.has(kind);

/** The bot's own battlefield permanents carrying a counter that hurts them (`hurtsHolder`). */
export function ownHarmfulCounters(ctx: Ctx): ObjectId[] {
  return Object.entries(ctx.view.objects)
    .filter(([id, o]) => o.zone === 'battlefield' && controller(ctx, id) === ctx.me && Object.entries(o.counters ?? {}).some(([k, n]) => (n ?? 0) > 0 && hurtsHolder(k)))
    .map(([id]) => id);
}
