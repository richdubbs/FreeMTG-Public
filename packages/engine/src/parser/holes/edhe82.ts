/**
 * edh-e-82 (CR 400.11b, 205.2a; Fae of Wishes // Granted): `NegCardDesc`, a card description that only NEGATES card types ("noncreature", "nonland", "nonartifact"): the card a wish
 * names by what it is not. Narrower than `CardDesc` (parser/holes/sxp23.ts): any other description (an artifact card, a card) is left to the templates that read it.
 */
import type { Alt, HoleFn } from './core';
import { cardDesc } from './sxp23';

export const negCardDesc: HoleFn = (ctx, pos) => {
  const out: Alt[] = [];
  for (const a of cardDesc(ctx, pos)) {
    const f = a.value as Record<string, unknown>;
    const keys = Object.keys(f).filter((k) => f[k] !== undefined);
    if (keys.length === 1 && keys[0] === 'notTypes') out.push(a);
  }
  return out;
};
