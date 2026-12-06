/**
 * edh-j-502 ADDITION (Commander replacement round of group B/D): `PaidMana`, a mana cost that names an optional additional cost ("you may pay {1}{R} and/or {1}{G} any number of
 * times", CR 601.2b, 118.8; "For each additional {1}{R} you paid, ..."). Value: `{ name, cost }`, the cost's symbols as `ManaCost` gives them and the name the cost is recorded under in
 * the spell's costs paid (`kickCount.name`, effects/eval.ts): the symbols as written, lower case ("{1}{r}"), so the cost a later sentence counts is the one it spells out.
 */
import type { HoleFn } from './core';
import { manaCost } from './misc';

export const paidMana: HoleFn = (ctx, pos) =>
  manaCost(ctx, pos).map((a) => ({ end: a.end, value: { name: ctx.toks.slice(pos, a.end).map((t) => t.norm).join(''), cost: a.value } }));
