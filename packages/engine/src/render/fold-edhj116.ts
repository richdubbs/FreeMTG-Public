/**
 * edh-j-116 (Commander worker 116): the folds of its templates (parser/templates/zz-cloud/edh-j-116.json), called from render/fold.ts#foldAt. Each applies only when every part is
 * exactly what the idiom says.
 *
 * `eachBasePtGainBecome` (CR 611.2a, 613.1d-f, 613.4b, 205.1b, 105.3; Phantasmal Form, eff.edhj116.durFirst.each.basept.gain.becomeColorSubtypes): "Until end of turn, up to two target
 * creatures each have base power and toughness 3/3, gain flying, and become blue Illusions in addition to their other colors and types.": one lasting effect on a group of targets that
 * adds a creature type and a color (layers 4 and 5), grants abilities (layer 6) and sets a base power and toughness (layer 7b), said in this order.
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { abilityList } from './mods';
import { areCreatureTypes } from './np';
import { cloneState, type RenderState } from './state';
import { lasting } from './stat';
import { COLOR_WORD, pluralize } from './text';

function eachBasePtGainBecome(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'effect' || s.guard !== undefined || s.as !== undefined || s.duration === undefined || s.duration.d === 'permanent' || s.effects.length !== 1) return null;
  const e = s.effects[0]!;
  if (e.s !== 'continuous' || e.cda === true || e.mods.length !== 4 || !('ref' in e.affects) || e.affects.ref !== 'target') return null;
  const [a, c, g, b] = e.mods as unknown as [Record<string, any>, Record<string, any>, Record<string, any>, Record<string, any>];
  if (a.layer !== 4 || Object.keys(a).sort().join() !== 'layer,subtypes' || Object.keys(a.subtypes).join() !== 'add' || !areCreatureTypes(a.subtypes.add)) return null;
  if (c.layer !== 5 || Object.keys(c).sort().join() !== 'colors,layer' || Object.keys(c.colors).join() !== 'add' || c.colors.add.length !== 1 || COLOR_WORD[c.colors.add[0]] === undefined) return null;
  if (g.layer !== 6 || Object.keys(g).sort().join() !== 'add,layer' || g.add.length === 0) return null;
  if (b.layer !== '7b' || typeof b.power !== 'number' || typeof b.toughness !== 'number' || Object.keys(b).length !== 3) return null;
  if (!K.obj(e.affects as ObjRef, cloneState(st), 'subject').plural) return null; // a probe on a copy: naming an object changes how later words say it
  const who = K.obj(e.affects as ObjRef, st, 'subject');
  const subs = (a.subtypes.add as string[]).map((x) => pluralize(x)).join(' ');
  const text = `${who.text} each have base power and toughness ${b.power}/${b.toughness}, gain ${abilityList(g.add, st, 'creature')}, and become ${COLOR_WORD[c.colors.add[0]]} ${subs} in addition to their other colors and types`;
  return { clauses: [plain(lasting(text, s.duration, st), { standalone: true })], consumed: 1 };
}

/** The folds of edh-j-116 (render/fold.ts#foldAt). */
export function foldEdhJ116(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachBasePtGainBecome(list, i, st);
}
