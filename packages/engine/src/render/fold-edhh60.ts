/**
 * edh-h-60 (Commander group F, third wave, part 20, third round): the fold of its template (parser/templates/zz-cloud/edh-h-60.json), called from render/fold.ts#foldAt.
 *
 * `basePtOfDamagers` (CR 120.1, 613.4b, 611.2a, 611.2c; Brine Hag, eff.edhh60.basePT.eachCreatureThatDealtDamageToIt.become): "the base power and toughness of each creature that
 * dealt damage to it this turn become 0/2": one resolved effect with no duration that sets the base power and toughness of the creatures that dealt damage to the source this turn
 * (the set is fixed as the ability resolves). Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function basePtOfDamagers(list: EffectStep[], i: number): Folded | null {
  const e = list[i];
  if (e?.op !== 'effect' || e.guard !== undefined || e.as !== undefined || e.effects.length !== 1 || !same(e.duration, { d: 'permanent' }) || Object.keys(e).length !== 3) return null;
  const c = e.effects[0]!;
  if (c.s !== 'continuous' || !same(c.affects, { ref: 'each', filter: { types: ['Creature'], dealtDamageToSourceThisTurn: true } }) || c.mods.length !== 1 || Object.keys(c).length !== 3) return null;
  const m = c.mods[0]!;
  if (m.layer !== '7b' || typeof m.power !== 'number' || typeof m.toughness !== 'number' || Object.keys(m).length !== 3) return null;
  return { clauses: [plain(`the base power and toughness of each creature that dealt damage to it this turn become ${m.power}/${m.toughness}`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-h-60 (render/fold.ts#foldAt). */
export function foldEdhH60(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  return basePtOfDamagers(list, i);
}
