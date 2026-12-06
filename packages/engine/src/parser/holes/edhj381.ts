/**
 * edhj381 ADDITION (Commander group B/D): `SacrificeQuote`, the quoted additional cost of a cost increase ("Spells cost an additional "Sacrifice a Swamp" to cast for each black mana
 * symbol in their mana costs", CR 601.2f, 118.8). Value: the filter of the permanent to sacrifice. Only "Sacrifice a/an <basic land type | permanent type>" (fail closed on any other cost).
 */
import type { Alt, HoleFn } from './core';

const LAND_TYPES: Readonly<Record<string, string>> = { plains: 'Plains', island: 'Island', swamp: 'Swamp', mountain: 'Mountain', forest: 'Forest' };
const PERMANENT_TYPES: Readonly<Record<string, string>> = { creature: 'Creature', artifact: 'Artifact', enchantment: 'Enchantment', land: 'Land' };

export const sacrificeQuote: HoleFn = (ctx, pos) => {
  const t = ctx.toks[pos];
  if (t?.kind !== 'QUOTE' || t.sub === undefined) return [];
  const w = t.sub.filter((x) => !(x.kind === 'PUNCT' && x.norm === '.')).map((x) => (x.kind === 'WORD' ? x.norm : '?'));
  if (w.length !== 3 || w[0] !== 'sacrifice' || (w[1] !== 'a' && w[1] !== 'an')) return [];
  const sub = LAND_TYPES[w[2]!];
  const type = PERMANENT_TYPES[w[2]!];
  if (sub === undefined && type === undefined) return [];
  return [{ end: pos + 1, value: sub !== undefined ? { subtypes: [sub] } : { types: [type] } } satisfies Alt];
};
