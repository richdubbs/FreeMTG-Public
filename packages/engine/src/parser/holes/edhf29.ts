/**
 * edh-f-29 (Commander group F, part 4): the hole readings of the round. CR cites are from memory (unverified).
 */
import type { Condition, ObjectFilter } from '../../types/ability';
import { P, phraseAt, type Alt, type HoleCtx } from './core';
import { npAlts } from './filter';

const W_DEFENDING_CONTROLS = [P('defending player controls'), P('the defending player controls')];

/**
 * Cond (CR 506.2, 602.5b, 603.4; Arcum's Sleigh: "Activate only during combat and only if defending player controls a snow land"): "defending player controls a <description>": the
 * defending player controls at least one such permanent (`exists` with the controller `defending`; the negative form, "controls no ...", is cond.ts's). Weak (design 6.3 rule 2): the
 * templates that read "unless defending player controls an Island" in their own JSON keep their sentences. Only a singular description after "a" / "an" with no controller, owner or
 * zone of its own.
 */
export function edhf29CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  for (const w of W_DEFENDING_CONTROLS) {
    const e = phraseAt(ctx, pos, w);
    const t = e >= 0 ? ctx.toks[e]?.norm : undefined;
    if (t !== 'a' && t !== 'an') continue;
    for (const n of npAlts(ctx, e + 1)) {
      const f: ObjectFilter = n.filter;
      if (n.number !== 'singular' || f.controller !== undefined || f.owner !== undefined || f.zone !== undefined || f.other !== undefined) continue;
      out.push({ end: n.end, value: { cond: 'exists', of: { ref: 'each', filter: { ...f, controller: { ref: 'defending' } } } } as unknown as Condition, weak: 1, ...(n.flags.length > 0 ? { flags: n.flags } : {}) });
    }
  }
  return out;
}
