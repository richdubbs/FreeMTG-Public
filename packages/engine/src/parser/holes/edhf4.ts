/**
 * edh-f-4 (Commander group F, part 4): the hole readings of its templates (parser/templates/zz-cloud/edh-f-4.json). CR cites are from the Comprehensive Rules text of 2026-09-25.
 */
import type { Condition, ObjectFilter } from '../../types/ability';
import { P, phraseAt, type Alt, type HoleCtx } from './core';
import { npAlts } from './filter';

const W_A = [P('a'), P('an')];
const W_IS_ON_THE_BATTLEFIELD = P('is on the battlefield');

/**
 * Cond (CR 603.4, 608.2c, 110.1; Pious Kitsune: "Then if a creature named Eight-and-a-Half-Tails is on the battlefield, ..."): "a <description> is on the battlefield": at least one
 * permanent of the description is on the battlefield, whoever controls it (`exists`, the value "there is a <description> on the battlefield" has). Only a singular description after
 * "a" / "an" that names no zone, controller or owner of its own and is not "another" (what "another" excludes depends on the sentence around it: not read).
 */
export function edhf4CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  for (const w of W_A) {
    const a = phraseAt(ctx, pos, w);
    if (a < 0) continue;
    for (const n of npAlts(ctx, a)) {
      const f: ObjectFilter = n.filter;
      if (n.number !== 'singular' || f.zone !== undefined || f.controller !== undefined || f.owner !== undefined || f.other !== undefined) continue;
      const e = phraseAt(ctx, n.end, W_IS_ON_THE_BATTLEFIELD);
      if (e >= 0) out.push({ end: e, value: { cond: 'exists', of: { ref: 'each', filter: f } } as Condition, ...(n.flags.length > 0 ? { flags: n.flags } : {}) });
    }
  }
  return out;
}
