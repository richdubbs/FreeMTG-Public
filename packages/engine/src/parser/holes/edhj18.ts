/**
 * edh-j-18 (Commander worker 18): the hole readings of its templates (parser/templates/zz-cloud/edh-j-18.json). CR cites are from memory, unverified.
 */
import type { Condition, ObjectFilter } from '../../types/ability';
import { P, phraseAt, type Alt, type HoleCtx } from './core';
import { npAlts } from './filter';

const W_A = [P('a'), P('an')];
const W_SAME_NAME = P('with the same name');
const W_IN_A_GRAVEYARD = P('is in a graveyard');
const W_ON_THE_BATTLEFIELD = P('is on the battlefield');

/** The spell the sentence "Counter it if ..." is about: the spell of the cast event that triggered the ability (the lint refuses the reference in any other ability). */
const THE_SPELL = { ref: 'event', role: 'spell' } as const;

/** "a <description> with the same name" followed by `tail`: the description (singular, no zone, controller or owner of its own) sharing a name with the spell, or null. */
function sameNameThen(ctx: HoleCtx, pos: number, tail: readonly string[][]): { end: number; filter: ObjectFilter; flags: string[] } | null {
  for (const w of W_A) {
    const a = phraseAt(ctx, pos, w);
    if (a < 0) continue;
    for (const n of npAlts(ctx, a)) {
      const f = n.filter;
      if (n.number !== 'singular' || f.controller !== undefined || f.owner !== undefined || f.other !== undefined || f.sharesWith !== undefined || f.zone !== undefined) continue;
          const s = phraseAt(ctx, n.end, W_SAME_NAME);
      if (s < 0) continue;
      for (const t of tail) {
        const e = phraseAt(ctx, s, t);
        if (e >= 0) return { end: e, filter: { ...f, sharesWith: { with: THE_SPELL as never, quality: 'name' } }, flags: n.flags };
      }
    }
  }
  return null;
}

/**
 * Cond (CR 201.2, 603.4, 608.2c, 404.1, 110.1; Bazaar of Wonders: "Counter it if a card with the same name is in a graveyard or a nontoken permanent with the same name is on the
 * battlefield."): in the sentence "Counter it if C" of a triggered ability about a spell, "with the same name" is the name of that spell. A card of the description in a graveyard
 * (any player's) and/or a permanent of the description on the battlefield, either one of them or either of the two joined by "or" (`any` of one `exists` each).
 */
export function edhj18CondAt(ctx: HoleCtx, pos: number): Alt[] {
  if (ctx.toks[0]?.norm !== 'counter' || ctx.toks[1]?.norm !== 'it' || ctx.toks[2]?.norm !== 'if' || pos !== 3) return [];
  const out: Alt[] = [];
  const exists = (f: ObjectFilter): Condition => ({ cond: 'exists', of: { ref: 'each', filter: f } });
  const gy = sameNameThen(ctx, pos, [W_IN_A_GRAVEYARD]);
  const gyCond = gy === null || gy.filter.types !== undefined || gy.filter.isCard !== true ? null : { end: gy.end, cond: exists({ ...gy.filter, zone: 'graveyard' }), flags: gy.flags.filter((x) => x !== 'zone-unstated') /* the zone is stated by "is in a graveyard" */ };
  const bf = (p: number) => sameNameThen(ctx, p, [W_ON_THE_BATTLEFIELD]);
  const bfCond = (p: number): { end: number; cond: Condition; flags: string[] } | null => {
    const b = bf(p);
    return b === null ? null : { end: b.end, cond: exists(b.filter), flags: b.flags };
  };
  if (gyCond !== null) {
    out.push({ end: gyCond.end, value: gyCond.cond, ...(gyCond.flags.length > 0 ? { flags: gyCond.flags } : {}) });
    if (ctx.toks[gyCond.end]?.norm === 'or') {
      const b = bfCond(gyCond.end + 1);
      if (b !== null) out.push({ end: b.end, value: { cond: 'any', of: [gyCond.cond, b.cond] }, ...(gyCond.flags.length + b.flags.length > 0 ? { flags: [...gyCond.flags, ...b.flags] } : {}) });
    }
  }
  const b0 = bfCond(pos);
  if (b0 !== null) out.push({ end: b0.end, value: b0.cond, ...(b0.flags.length > 0 ? { flags: b0.flags } : {}) });
  return out;
}
