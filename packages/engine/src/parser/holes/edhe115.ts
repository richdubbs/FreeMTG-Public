/**
 * edh-e-115 (CR 205.2, 608.2d; Capricious Hellraiser): `CardDescNoZone`, "a noncreature, nonland card" / "an artifact card": the description of ONE card of a plain description (types, types it is
 * not, supertypes, colors, subtypes) with no zone of its own, the zone being the template's ("choose a noncreature, nonland card from among them": the cards of an earlier sentence).
 * Value: the description's filter without `isCard`. Like `AdjCard` (edh-zones-12) but for type words; a description with a zone, a controller or a mana value is never read here.
 */
import type { Alt, HoleFn } from './core';
import { npAlts } from './filter';

const KEYS: ReadonlySet<string> = new Set(['types', 'notTypes', 'supertypes', 'notSupertypes', 'subtypes', 'colors', 'colorless', 'multicolored', 'monocolored']);

export const cardDescNoZone: HoleFn = (ctx, pos) => {
  const t = ctx.toks[pos]?.norm;
  if (t !== 'a' && t !== 'an') return [];
  const out: Alt[] = [];
  for (const n of npAlts(ctx, pos + 1)) {
    if (n.number !== 'singular' || n.head !== 'card' || n.filter.zone !== undefined) continue;
    const { isCard: _isCard, ...rest } = n.filter;
    const keys = Object.keys(rest).filter((k) => (rest as Record<string, unknown>)[k] !== undefined);
    if (keys.length === 0 || !keys.every((k) => KEYS.has(k))) continue;
    const flags = n.flags.filter((f) => f !== 'zone-unstated');
    out.push({ end: n.end, value: rest, ...(n.weak ? { weak: n.weak } : {}), ...(flags.length > 0 ? { flags } : {}) });
  }
  return out;
};
