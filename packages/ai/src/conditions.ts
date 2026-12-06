/**
 * Whether a spell's or ability's "if" condition holds now, as the bot's view shows it: the ability-word counts (CR 207.2c) such as metalcraft ("if you
 * control three or more artifacts"), threshold, spell mastery, delirium ("four or more card types among cards in your graveyard"), and the turn's
 * history for morbid ("if a creature died this turn") and revolt. `undefined` when the bot can't read it; the summary then keeps its usual branch.
 * Everything read is public (CR 400.2): the battlefield, the bot's graveyard, and the history entries its view keeps (a hidden entry is skipped).
 */
import type { Condition, EventPattern, ObjectFilter, ObjRef, Quantity } from '@openmtg/engine';
import type { Ctx } from './context';
import { countOf } from './readings';

/** The filter keys `countOf` (targets.ts#matches) reads exactly; a filter with any other key is not counted, so a guess never decides the branch. */
const READ_KEYS = new Set(['types', 'controller', 'owner', 'zone', 'isCard', 'subtypes', 'power', 'toughness', 'manaValue', 'colors']);

function counted(ctx: Ctx, of: ObjRef): number | undefined {
  const f = (of as { filter?: ObjectFilter }).filter as Record<string, unknown> | undefined;
  if (of.ref !== 'each' || !f || !Object.keys(f).every((k) => READ_KEYS.has(k))) return undefined;
  return countOf(ctx, of);
}

function num(ctx: Ctx, q: Quantity): number | undefined {
  if (typeof q === 'number') return q;
  if (typeof q !== 'object' || q === null) return undefined;
  if (q.q === 'count') return counted(ctx, q.of);
  // "the number of card types among cards in your graveyard" (CR 205.2a; delirium)
  if (q.q === 'distinct' && q.what === 'cardTypes') {
    const f = (q.among as { ref?: string; filter?: Record<string, unknown> }).filter;
    if ((q.among as { ref?: string }).ref !== 'each' || !f || f['zone'] !== 'graveyard' || f['owner'] !== 'you' || !Object.keys(f).every((k) => k === 'zone' || k === 'owner' || k === 'isCard')) return undefined;
    return new Set((ctx.view.zones.graveyard[ctx.me] ?? []).flatMap((id) => ctx.chars(id)?.types ?? [])).size;
  }
  return undefined;
}

/** "A creature died this turn", "a permanent you controlled left the battlefield this turn" (CR 700.4): the turn's zone changes the view shows. */
function happenedThisTurn(ctx: Ctx, e: EventPattern): boolean | undefined {
  if (e.ev !== 'zoneChange') return undefined;
  const p = e as { ev: string; from?: unknown; to?: unknown; subject?: Record<string, unknown> };
  if (!Object.keys(p).every((k) => k === 'ev' || k === 'from' || k === 'to' || k === 'subject')) return undefined;
  if ((p.from !== undefined && typeof p.from !== 'string') || (p.to !== undefined && typeof p.to !== 'string')) return undefined;
  const sub = p.subject ?? {};
  if (!Object.keys(sub).every((k) => k === 'types' || k === 'controller') || (sub['controller'] !== undefined && sub['controller'] !== 'you')) return undefined;
  const types = sub['types'] as string[] | undefined;
  return (ctx.view.history ?? []).some((h) => h.turn === ctx.view.turn.number && !h.hidden && h.ev === 'zoneChange'
    && (p.from === undefined || h.facts['from'] === p.from) && (p.to === undefined || h.facts['to'] === p.to)
    && (sub['controller'] === undefined || h.facts['controller'] === ctx.me)
    && (types === undefined || types.some((t) => String(h.facts['types'] ?? '').includes(`|${t}|`))));
}

export function holdsNow(ctx: Ctx, c: Condition): boolean | undefined {
  switch (c.cond) {
    case 'not': { const v = holdsNow(ctx, c.of); return v === undefined ? undefined : !v; }
    case 'exists': {
      const n = counted(ctx, c.of);
      const need = c.atLeast === undefined ? 1 : num(ctx, c.atLeast);
      return n === undefined || need === undefined ? undefined : n >= need;
    }
    case 'compare': {
      const l = num(ctx, c.left);
      const r = num(ctx, c.right);
      if (l === undefined || r === undefined) return undefined;
      switch (c.op) {
        case '>=': return l >= r;
        case '>': return l > r;
        case '<=': return l <= r;
        case '<': return l < r;
        case '==': return l === r;
        default: return undefined;
      }
    }
    case 'happened':
      if (c.scope !== 'turn' || c.times !== undefined || c.by !== undefined) return undefined;
      return happenedThisTurn(ctx, c.event);
    default:
      return undefined;
  }
}
