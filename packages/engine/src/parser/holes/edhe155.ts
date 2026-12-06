/**
 * edh-e-155 ADDITION (Commander group E): `BandsWithOtherQuote`, the quoted words "bands with other" that name the whole family of "bands with other [quality]" abilities (CR 702.22b:
 * "Target creature loses banding and all "bands with other" abilities until end of turn", Tolaria; Shelkin Brownie). Only that exact quote (fail closed); the value is the keyword's name.
 */
import type { Alt, HoleFn } from './core';

export const bandsWithOtherQuote: HoleFn = (ctx, pos) => {
  const t = ctx.toks[pos];
  if (t?.kind !== 'QUOTE' || t.sub === undefined) return [];
  if (t.sub.map((x) => x.norm).join(' ') !== 'bands with other') return [];
  return [{ end: pos + 1, value: 'bands with other' } satisfies Alt];
};
