/**
 * edh-j-411 (CR 301.5, 702.6a, 613.1d, 613.1f, 202.3; cites from memory, unverified): "Each noncreature, non-Equipment artifact is an Equipment with equip {X} and "Equipped creature gets
 * +X/+0," where X is that artifact's mana value." (Bludgeon Brawl). One continuous effect on a group: the Equipment subtype (layer 4), then (layer 6) the equip ability whose cost is the
 * permanent's mana value and the static pump of the same value. Parser: sta.edhj411.each.isEquipment.equipMv.pump. Anything else is not said here (null).
 */
import type { AbilityDef, StaticEffect } from '../types/ability';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The sentence (no final period) of the static effects `effects`, or null when they are not exactly that shape. */
export function eachIsEquipmentWithEquipMv(effects: readonly StaticEffect[], st: RenderState): string | null {
  const e = effects.length === 1 ? effects[0]! : undefined;
  if (e === undefined || e.s !== 'continuous' || e.cda === true || e.affects.ref !== 'each' || !('filter' in e.affects) || Object.keys(e).some((k) => !['s', 'affects', 'mods'].includes(k))) return null;
  if (e.mods.length !== 2 || !same(e.mods[0], { layer: 4, subtypes: { add: ['Equipment'] } })) return null;
  const m = e.mods[1]!;
  if (m.layer !== 6 || m.add === undefined || Object.keys(m).filter((k) => (m as Record<string, unknown>)[k] !== undefined).join() !== 'layer,add' || m.add.length !== 2) return null;
  const [kw, pump] = m.add as [AbilityDef, AbilityDef];
  if (!same(kw, { kind: 'keyword', keyword: 'equip', text: 'equip', costIsManaValue: true })) return null;
  const want = { kind: 'static', text: 'Equipped creature gets +X/+0', effects: [{ s: 'continuous', affects: { ref: 'attachedTo' }, mods: [{ layer: '7c', power: { q: 'stat', stat: 'manaValue', of: { ref: 'self' } }, toughness: 0 }] }] };
  if (!same(pump, want)) return null;
  const group = e.affects.filter;
  if (group.types?.[0] !== 'Artifact') return null;
  return `${K.np(group, st, { det: 'each' })} is an Equipment with equip {x} and "equipped creature gets +x/+0," where x is that artifact's mana value`;
}
