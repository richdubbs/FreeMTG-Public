/**
 * edh-e-144 (Commander group E, worker lane 144): the holes of its templates (parser/templates/zz-cloud/edh-e-144.json). CR cites are from the Comprehensive Rules text of 2026-09-25.
 */
import type { Quantity } from '../../types/ability';
import type { HoleFn } from './core';
import { P, phraseAt } from './core';

const W_SPENT_TO_CAST = P('spent to cast');

/**
 * SymbolsSpent (CR 601.2h, 106.1, 107.4; Bladecoil Serpent, Clay Champion): "{U}{U} spent to cast it" after "for each": how many whole groups of that much mana of one color were
 * spent to cast the spell itself (`symbolsSpent`). The object is the spell itself only: `~`, "this spell" or "this creature".
 */
function symbolsSpentAt(ctx: Parameters<HoleFn>[0], pos: number, bareIt: boolean): ReturnType<HoleFn> {
  const sym = ctx.toks[pos];
  if (sym === undefined || sym.kind !== 'MANA' || !/^\{[wubrgc]\}$/.test(sym.norm)) return [];
  let end = pos;
  while (ctx.toks[end] !== undefined && ctx.toks[end]!.kind === 'MANA' && ctx.toks[end]!.norm === sym.norm) end++;
  const cast = phraseAt(ctx, end, W_SPENT_TO_CAST);
  if (cast < 0) return [];
  const out: { end: number; value: Quantity; flags?: string[] }[] = [];
  for (const o of ctx.call('Obj', cast)) {
    // only the object itself ("~", "this spell", "this creature"): a bare "it" or "that spell" may be another object (the spell of a cast trigger), so it is not read (review of edh-e-144)
    const a = (o.value as { $anaphor?: { head?: string; text?: string } }).$anaphor;
    if ((o.value as { ref?: string }).ref === 'self' || (bareIt && a !== undefined && a.head === undefined && a.text === 'it')) {
      out.push({ end: o.end, value: { q: 'symbolsSpent', color: sym.norm[1]!.toUpperCase(), count: end - pos } as unknown as Quantity, ...(o.flags ? { flags: o.flags } : {}) });
    }
    // edh-f-9 (CR 601.2h, 608.2c; Bladecoil Serpent: "When this creature enters, for each {U}{U} spent to cast it, draw a card"): a bare "it" elsewhere is read too, but only as the object
    // itself: the pronoun stays in the value (`of`) for the anaphora pass, and parser/lower/normalize.ts keeps the reading only when it resolved to ~ (any other object: the sentence is manual)
    else if (!bareIt && a !== undefined && a.head === undefined && a.text === 'it') {
      out.push({ end: o.end, value: { q: 'symbolsSpent', color: sym.norm[1]!.toUpperCase(), count: end - pos, of: o.value } as unknown as Quantity, ...(o.flags ? { flags: o.flags } : {}) });
    }
  }
  return out;
}

export const symbolsSpentHole: HoleFn = (ctx, pos) => symbolsSpentAt(ctx, pos, false);

/**
 * SymbolsSpentIt: the same, and the bare "it" too. Only for a pattern that begins "~ enters with ..." (Clay Champion: "enters with three +1/+1 counters on it for each {G}{G} spent to
 * cast it"), where "it" can only be the object itself.
 */
export const symbolsSpentItHole: HoleFn = (ctx, pos) => symbolsSpentAt(ctx, pos, true);
