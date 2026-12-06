/**
 * edh-j-411 ADDITION (CR 301.5, 702.6a, 613.1f, 202.3; cites from memory, unverified): `EquipPumpQuote`, the quoted ability a permanent that is made an Equipment gets beside its
 * equip ability, "Equipped creature gets +X/+0" with the X the one the sentence defines as the permanent's mana value (Bludgeon Brawl). Value: that one static ability, whose pump is the
 * mana value of the permanent that has it (`{q: 'stat', stat: 'manaValue', of: {ref: 'self'}}`). Nothing else parses (fail closed): another stat change, another X, a toughness change.
 */
import type { AbilityDef } from '../../types/ability';
import type { Alt, HoleFn } from './core';

export const equipPumpQuote: HoleFn = (ctx, pos) => {
  const t = ctx.toks[pos];
  if (t?.kind !== 'QUOTE' || t.sub === undefined) return [];
  const sub = t.sub.length === 5 && t.sub[4]!.kind === 'PUNCT' && t.sub[4]!.norm === ',' ? t.sub.slice(0, 4) : t.sub; // the comma that closes the quoted words
  const words = ['equipped', 'creature', 'gets'];
  if (sub.length !== 4 || words.some((w, i) => sub[i]!.kind !== 'WORD' || sub[i]!.norm !== w)) return [];
  const mod = sub[3]!;
  if ((mod.kind !== 'MOD' && mod.kind !== 'PT') || mod.norm.toLowerCase() !== '+x/+0') return [];
  const ability: AbilityDef = {
    kind: 'static',
    text: 'Equipped creature gets +X/+0',
    effects: [{ s: 'continuous', affects: { ref: 'attachedTo' }, mods: [{ layer: '7c', power: { q: 'stat', stat: 'manaValue', of: { ref: 'self' } }, toughness: 0 }] }],
  };
  return [{ end: pos + 1, value: ability } satisfies Alt];
};
