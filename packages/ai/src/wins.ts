/**
 * "You win the game" read ahead (CR 104.2a, 104.3a): whether a spell or ability on the stack, or a permanent's ability, would make its controller win as
 * things stand now. The conditions read are the ones the bot can count from what it sees: library, hand and graveyard sizes, devotion (CR 700.5), counts
 * and colors of permanents, and the spells cast this game from the public history. Anything else (life totals among them) is "can't tell": no win is read.
 *
 * Approach of the Second Sun ("If this spell was cast from your hand and you've cast another spell named Approach of the Second Sun this game, you win the
 * game"), Coalition Victory, Thassa's Oracle ("If X is greater than or equal to the number of cards in your library, you win the game"), Laboratory Maniac
 * and Jace, Wielder of Mysteries ("If you would draw a card while your library has no cards in it, you win the game instead").
 */
import type { AbilityDef, ObjectId, PlayerId } from '@openmtg/engine';
import { controller, type Ctx } from './context';
import { programOf } from './intent';
import { stackAbility } from './source';
import { matches } from './targets';

type Node = { [k: string]: unknown };
const obj = (x: unknown): Node | undefined => (x !== null && typeof x === 'object' ? (x as Node) : undefined);
const isYou = (r: unknown): boolean => r === 'you' || obj(r)?.ref === 'you';

/** Who and what the conditions are read for: "you" is `you`; `self` is the object the ability belongs to; `entering` counts as on the battlefield. */
interface Reading { you: PlayerId; self: ObjectId; entering?: ObjectId }

/** The permanents of the battlefield, with the one entering (a permanent spell whose "enters" ability is read: CR 603.6a). */
function permanents(ctx: Ctx, r: Reading): ObjectId[] {
  const ids = [...ctx.view.zones.battlefield];
  if (r.entering !== undefined && !ids.includes(r.entering)) ids.push(r.entering);
  return ids;
}
const controls = (ctx: Ctx, r: Reading, id: ObjectId): boolean => (id === r.entering ? controller(ctx, id) ?? ctx.view.objects[id]?.controller : controller(ctx, id)) === r.you;

/** The objects a "each <filter>" reference names: the battlefield, or the zone the filter names (a graveyard: CR 404). */
function each(ctx: Ctx, r: Reading, ref: unknown): ObjectId[] | undefined {
  const o = obj(ref);
  if (o?.ref !== 'each') return undefined;
  const filter = obj(o.filter) ?? {};
  const zone = filter.zone;
  const pool = zone === undefined || zone === 'battlefield' ? permanents(ctx, r)
    : zone === 'graveyard' ? Object.values(ctx.view.zones.graveyard).flat() : undefined;
  if (pool === undefined) return undefined;
  const as = { ...ctx, me: r.you };
  const { zone: _z, ...rest } = filter;
  return pool.filter((id) => (id === r.entering && filter.controller === 'you' ? controls(ctx, r, id) : true) && matches(as, id, rest as never));
}

/** The player a reference names, when it is "you". */
const playerOf = (r: Reading, ref: unknown): PlayerId | undefined => (ref === undefined || isYou(ref) ? r.you : undefined);

/** A number the bot can read now, or undefined. */
function quantity(ctx: Ctx, r: Reading, q: unknown): number | undefined {
  if (typeof q === 'number') return q;
  const n = obj(q);
  if (!n) return undefined;
  switch (n.q) {
    case 'zoneSize': {
      const p = playerOf(r, n.of);
      const z = ctx.view.zones[n.zone as 'library' | 'hand' | 'graveyard'] as Record<string, readonly ObjectId[]> | undefined;
      return p === undefined || !z ? undefined : z[p]?.length;
    }
    case 'devotion': {
      // CR 700.5: the mana symbols of those colors in the mana costs of the permanents "you" control (a hybrid symbol of one of them counts once)
      if (playerOf(r, n.of) === undefined) return undefined;
      const colors = (n.to as string[] | undefined) ?? [];
      let d = 0;
      for (const id of permanents(ctx, r)) {
        if (!controls(ctx, r, id)) continue;
        for (const m of ctx.chars(id)?.manaCost ?? []) {
          const s = m as { color?: string; colors?: string[] };
          if ((s.color !== undefined && colors.includes(s.color)) || (s.colors ?? []).some((c) => colors.includes(c))) d++;
        }
      }
      return d;
    }
    case 'count': return each(ctx, r, n.of)?.length;
    case 'distinct': {
      if (n.what !== 'colors') return undefined;
      const ids = each(ctx, r, n.among);
      return ids === undefined ? undefined : new Set(ids.flatMap((id) => ctx.chars(id)?.colors ?? [])).size;
    }
    case 'math': {
      const args = (n.args as unknown[]).map((a) => quantity(ctx, r, a));
      if (args.some((a) => a === undefined)) return undefined;
      const v = args as number[];
      return n.op === '+' ? v.reduce((a, b) => a + b, 0) : n.op === 'min' ? Math.min(...v) : n.op === 'max' ? Math.max(...v) : undefined;
    }
    default: return undefined;
  }
}

function compare(op: unknown, a: number, b: number): boolean | undefined {
  switch (op) {
    case '>=': return a >= b;
    case '>': return a > b;
    case '<=': return a <= b;
    case '<': return a < b;
    case '==': return a === b;
    case '!=': return a !== b;
    default: return undefined;
  }
}

/** Whether a condition holds now: true, false, or undefined when the bot can't tell. */
function holds(ctx: Ctx, r: Reading, cond: unknown): boolean | undefined {
  const c = obj(cond);
  if (!c) return undefined;
  switch (c.cond) {
    case 'all': {
      const v = (c.of as unknown[]).map((x) => holds(ctx, r, x));
      return v.includes(false) ? false : v.includes(undefined) ? undefined : true;
    }
    case 'any': {
      const v = (c.of as unknown[]).map((x) => holds(ctx, r, x));
      return v.includes(true) ? true : v.includes(undefined) ? undefined : false;
    }
    case 'not': { const v = holds(ctx, r, c.of ?? c.cond); return v === undefined ? undefined : !v; }
    case 'compare': {
      const a = quantity(ctx, r, c.left);
      const b = quantity(ctx, r, c.right);
      return a === undefined || b === undefined ? undefined : compare(c.op, a, b);
    }
    case 'exists': {
      const ids = each(ctx, r, c.of);
      return ids === undefined ? undefined : ids.length >= (typeof c.atLeast === 'number' ? c.atLeast : 1);
    }
    // CR 601.2: a spell on the stack was cast; read as cast from the hand, where nearly every spell is cast from
    case 'wasCast': return ctx.view.objects[r.self]?.zone === 'stack' && ctx.view.objects[r.self]?.stack?.kind === 'spell' && (c.from === undefined || c.from === 'hand') ? true : undefined;
    // "you've cast another spell named N this game": the public history (CR 400.2: the view hides only what the bot can't see)
    case 'happened': {
      const ev = obj(c.event);
      const spell = obj(ev?.spell);
      if (ev?.ev !== 'cast' || c.scope !== 'game' || !isYou(ev.player) || typeof spell?.name !== 'string' || Object.keys(spell).some((k) => k !== 'name' && k !== 'other')) return undefined;
      const n = ctx.view.history.filter((e) => e.ev === 'cast' && e.actor === r.you && !e.hidden && e.facts['name'] === spell.name && !(spell.other === true && e.subject === r.self)).length;
      const t = obj(c.times);
      return t ? compare(t.op, n, quantity(ctx, r, t.value) ?? Infinity) : n >= 1;
    }
    default: return undefined;
  }
}

/** Whether these steps make "you" win the game now: a "you win the game" step, at the top or inside an "if" whose branch the bot can tell (CR 608.2c). */
function stepsWin(ctx: Ctx, r: Reading, steps: readonly unknown[] | undefined): boolean {
  for (const st of steps ?? []) {
    const s = obj(st);
    if (!s) continue;
    if (s.op === 'winGame' && isYou(s.who)) return true;
    if (s.op === 'if') {
      const v = holds(ctx, r, s.cond);
      if (v === true && stepsWin(ctx, r, s.then as unknown[])) return true;
      if (v === false && stepsWin(ctx, r, s.else as unknown[])) return true;
    }
  }
  return false;
}

/** "When this enters" (CR 603.6a): a triggered ability on a zone change of the object itself to the battlefield. */
const entersTrigger = (a: AbilityDef): boolean => a.kind === 'triggered'
  && ((obj(a.trigger)?.on as unknown[] | undefined) ?? []).some((e) => obj(e)?.ev === 'zoneChange' && obj(obj(e)?.subject)?.self === true && obj(e)?.to === 'battlefield');

/**
 * Whether the spell or ability `id` on the stack wins the game for its controller when it resolves, as things stand: its own effect, or, for a permanent
 * spell, its "enters" ability once it is on the battlefield (Thassa's Oracle: its own {U}{U} counts toward the devotion).
 */
export function stackWins(ctx: Ctx, id: ObjectId): boolean {
  const o = ctx.view.objects[id];
  const you = controller(ctx, id) ?? o?.controller;
  if (!o?.stack || you == null) return false;
  try {
    const r: Reading = { you, self: id };
    if (stepsWin(ctx, r, programOf(stackAbility(ctx, id))?.steps)) return true;
    const c = ctx.chars(id);
    if (o.stack.kind !== 'spell' || !c || c.types.every((t) => t === 'Instant' || t === 'Sorcery' || t === 'Kindred')) return false;
    return c.abilities.some(({ def }) => entersTrigger(def) && stepsWin(ctx, { ...r, entering: id }, programOf(def)?.steps));
  } catch { return false; }
}

/**
 * Whether the permanent `id` is about to win the game for its controller: a replacement "you win the game instead" whose condition holds now (Laboratory
 * Maniac with an empty library: the next draw wins, CR 614.1a, 121.4), or a triggered ability that would win if it triggered now (an upkeep "you win the
 * game if ..."). Removing such a permanent is worth as much as winning or not losing.
 */
export function winsSoon(ctx: Ctx, id: ObjectId): boolean {
  const you = controller(ctx, id);
  if (you == null) return false;
  const r: Reading = { you, self: id };
  try {
    return (ctx.chars(id)?.abilities ?? []).some(({ def: a }) => {
      if (a.kind === 'static') {
        return a.effects.some((e) => {
          const x = obj(e);
          const body = obj(x?.body);
          if (x?.s !== 'replace' || !body || !stepsWin(ctx, r, body.do as unknown[])) return false;
          return x.condition !== undefined && holds(ctx, r, x.condition) === true;
        });
      }
      // an "if" on the trigger itself (CR 603.4: "At the beginning of your upkeep, if ..."): only one the bot can tell holds now
      const intervening = (a as { interveningIf?: unknown }).interveningIf;
      return a.kind === 'triggered' && !entersTrigger(a) && intervening !== undefined && holds(ctx, r, intervening) === true && stepsWin(ctx, r, programOf(a)?.steps);
    });
  } catch { return false; }
}
