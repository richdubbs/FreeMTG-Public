/**
 * edh-h-48 (group F, round edh-h-48): the folds of its readings, called from render/fold.ts#foldAtPlain. Each applies only when every part is exactly what the idiom says.
 * A new fold file never imports a value from render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { alt } from './text';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const END = { d: 'endOfCombat' };

/**
 * `mustAndCant` (CR 508.1d, 509.1c, 506.4; Boros Battleshaper): "<target> attacks or blocks this combat if able and <target> can't attack or block this combat.": the two
 * sentences the older templates read ("... if able." / "... can't attack or block this combat."), said as one sentence joined by "and" (parser/lower/join-edhh48.ts).
 */
function mustAndCant(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'effect' || b?.op !== 'effect' || a.effects.length !== 2) return null;
  const x = (a.effects[0] as { subject?: { ref?: string } }).subject;
  const y = (b.effects[0] as { subject?: { ref?: string } }).subject;
  if (x?.ref !== 'target' || y?.ref !== 'target' || same(x, y)) return null;
  const must = (s: unknown): unknown[] => [{ s: 'restrict', subject: s, mode: 'mustIfAble', action: 'attack' }, { s: 'restrict', subject: s, mode: 'mustIfAble', action: 'block' }];
  const cant = (s: unknown): unknown[] => [{ s: 'restrict', subject: s, mode: 'cant', action: 'attack' }, { s: 'restrict', subject: s, mode: 'cant', action: 'block' }];
  if (!same(a, { op: 'effect', duration: END, effects: must(x) }) || !same(b, { op: 'effect', duration: END, effects: cant(y) })) return null;
  const first = K.obj(x as never, st, 'object').text;
  const second = K.obj(y as never, st, 'object').text;
  const text = alt(`${first} attacks or blocks this combat if able and ${second} can't attack or block this combat`, `${first} attacks or blocks this combat if able. ${second} can't attack or block this combat`);
  return { clauses: [plain(text, { standalone: true })], consumed: 2 };
}

export function foldEdhH48(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return mustAndCant(list, i, st);
}
