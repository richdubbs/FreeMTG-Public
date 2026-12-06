/**
 * edh-k-1103 (CR 601.2b-c, 611.2a, 611.2c, 613.1f, 702.1, 607.2d; Phyrexian Splicer, template eff.edhk1103.loseGain.chosenAbility): the fold of its one template, called from
 * render/fold.ts#foldAt. "Until end of turn, target creature with the chosen ability loses it and another target creature gains it.": one continuous effect until end of turn that
 * takes the chosen ability away from the first target and one that gives it to a second, different target. Applies only when every part is exactly that. A new fold file never imports
 * a value from render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function foldEdhK1103(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'effect' || s.guard !== undefined || !same(s.duration, { d: 'endOfTurn' }) || s.effects.length !== 2) return null;
  const [lose, gain] = s.effects;
  if (lose?.s !== 'continuous' || gain?.s !== 'continuous' || lose.affects.ref !== 'target' || gain.affects.ref !== 'target') return null;
  if (!same(lose.mods, [{ layer: 6, removeChosen: 'ability' }]) || !same(gain.mods, [{ layer: 6, addChosen: 'ability' }])) return null;
  if (Object.keys(s).some((k) => !['op', 'effects', 'duration', 'prov', 'id'].includes(k) && (s as unknown as Record<string, unknown>)[k] !== undefined)) return null;
  const first = K.obj(lose.affects, st, 'subject').text;
  const second = K.obj(gain.affects, st, 'subject').text;
  return { clauses: [plain(`until end of turn, ${first} loses it and ${second} gains it`, { standalone: true })], consumed: 1 };
}
