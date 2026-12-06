/**
 * edh-j-102 (Commander group B/D, part 2): the hole readings of the round. CR cites are from memory (unverified).
 */
import type { Condition, ObjectFilter } from '../../types/ability';
import { P, phraseAt, type Alt, type HoleCtx } from './core';
import { npAlts } from './filter';

const W_CONTROLS = P('controls');
const W_ONE_OR_MORE = P('one or more');

/**
 * Cond (CR 603.4, 109.4; Turf War: "if that player controls one or more lands with contested counters on them"): "<the player an event or earlier phrase named> controls one or more
 * <plural description>": that player controls at least one such permanent (`exists` with the anaphoric player as controller, bound by the anaphora pass as the singular "that player
 * controls a land" is). Only one player reference of the anaphoric kind ("that player", "that opponent") and a plural description with no controller, owner or zone of its own.
 */
export function edhj102CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  for (const p of ctx.call('Player', pos)) {
    const v = p.value as unknown as Record<string, unknown> | null;
    if (v === null || typeof v !== 'object' || !('$anaphor' in v)) continue;
    const ctl = phraseAt(ctx, p.end, W_CONTROLS);
    const oom = ctl < 0 ? -1 : phraseAt(ctx, ctl, W_ONE_OR_MORE);
    if (oom < 0) continue;
    for (const n of npAlts(ctx, oom)) {
      const f: ObjectFilter = n.filter;
      if (n.number !== 'plural' || f.controller !== undefined || f.owner !== undefined || f.zone !== undefined || f.other !== undefined) continue;
      const flags = [...(p.flags ?? []), ...n.flags];
      out.push({ end: n.end, value: { cond: 'exists', of: { ref: 'each', filter: { ...f, controller: v } }, atLeast: 1 } as unknown as Condition, ...(flags.length > 0 ? { flags } : {}) });
    }
  }
  return out;
}
