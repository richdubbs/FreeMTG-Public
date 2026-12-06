/**
 * edh-h-1 (Commander group F, round edh-h-1): the render parts of its cards. CR cites are from memory (unverified).
 * Imports no value from render/fold.ts (an import cycle).
 *
 * `spentIfPair` (CR 601.2h, 608.2c; Unnerving Assault, River's Grasp): two instructions each done only if mana of one color was spent to cast the spell, said in sequence
 * ("If {U} was spent to cast ~, A. If {R} was spent to cast ~, B.") as well as with each condition following its instruction ("A if {U} was spent to cast ~, and B if {R} was spent
 * to cast ~."): the same two guarded instructions. Only two `if` steps with no else, each with one instruction and a condition that only names the mana of one color spent.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { cloneState, type RenderState } from './state';
import { alt } from './text';

const onlyKeys = (x: object, keys: readonly string[]): boolean => Object.entries(x).every(([k, v]) => v === undefined || keys.includes(k));

/** The steps whose plain reading is being rendered (by the general renderers) right now. */
const RENDERING = new Set<EffectStep>();

const spentOnly = (c: unknown): boolean => {
  const x = c as { cond?: string; spent?: { color?: string; atLeast?: number } } | null;
  return x?.cond === 'wasCast' && x.spent !== undefined && typeof x.spent.color === 'string' && Number.isInteger(x.spent.atLeast) && onlyKeys(x, ['cond', 'spent']);
};

function spentIfPair(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'if' || b?.op !== 'if' || RENDERING.has(a)) return null;
  for (const s of [a, b]) {
    if (!onlyKeys(s, ['op', 'cond', 'then']) || s.then.length !== 1 || !spentOnly(s.cond)) return null;
  }
  if (JSON.stringify(a.cond) === JSON.stringify(b.cond)) return null;
  RENDERING.add(a);
  let plainText: string;
  try { plainText = K.steps([a, b], cloneState(st)).replace(/\.$/, ''); } finally { RENDERING.delete(a); }
  const c = cloneState(st);
  const [x, y] = [K.steps([a.then[0]!], c).replace(/\.$/, ''), K.steps([b.then[0]!], c).replace(/\.$/, '')];
  const trailing = `${x} if ${K.cond(a.cond, cloneState(st))}, and ${y} if ${K.cond(b.cond, cloneState(st))}`;
  return { clauses: [plain(alt(plainText, trailing), { standalone: true })], consumed: 2 };
}

/** The folds of edh-h-1 (render/fold.ts#foldAt). */
export function foldEdhH1(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return spentIfPair(list, i, st);
}
