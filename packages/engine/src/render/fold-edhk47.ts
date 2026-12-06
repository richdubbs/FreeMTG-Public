/**
 * edh-k-47 (CR 123.8, 208.1, 611.2a, 611.2c, 613.4b; Ambassador Blorpityblorpboop, eff.edhk47.mayHaveSelf.baseSticker.totals): "you may have ~'s base power become equal to the total power of all stickers on
 * permanents you control and its base toughness become equal to those stickers' total toughness.": one optional step of you that sets the source's base power and toughness (a layer 7b effect with no duration,
 * its two amounts read once, as it resolves) to the total power and total toughness of the power and toughness stickers on the same group of objects. Null for any other shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function foldEdhK47(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const may = list[i];
  if (may?.op !== 'may' || !same(may.who, { ref: 'you' }) || may.otherwise !== undefined || may.as !== undefined || may.guard !== undefined || may.anyOne !== undefined || may.villainous !== undefined || may.gather !== undefined || may.do.length !== 1) return null;
  if (Object.keys(may).some((k) => !['op', 'who', 'do'].includes(k) && (may as unknown as Record<string, unknown>)[k] !== undefined)) return null;
  const e = may.do[0];
  if (e?.op !== 'effect' || !same(e.duration, { d: 'permanent' }) || e.effects.length !== 1 || e.guard !== undefined || e.as !== undefined) return null;
  const c = e.effects[0]!;
  if (c.s !== 'continuous' || c.mods.length !== 1 || Object.keys(c).some((k) => !['s', 'affects', 'mods'].includes(k))) return null;
  const m = c.mods[0]!;
  if (m.layer !== '7b' || m.power === undefined || m.toughness === undefined || Object.keys(m).length !== 3) return null;
  const p = m.power, t = m.toughness;
  if (typeof p !== 'object' || typeof t !== 'object' || p.q !== 'stickerTotal' || t.q !== 'stickerTotal' || p.stat !== 'power' || t.stat !== 'toughness' || !same(p.of, t.of)) return null;
  if (c.affects.ref !== 'self') return null;
  if (p.of.ref !== 'each') return null;
  const group = K.np(p.of.filter, st, { det: 'none', plural: true }); // "permanents you control" (a description of several objects)
  return { clauses: [plain(`you may have ~'s base power become equal to the total power of all stickers on ${group} and its base toughness become equal to those stickers' total toughness`, { standalone: true })], consumed: 1 };
}
