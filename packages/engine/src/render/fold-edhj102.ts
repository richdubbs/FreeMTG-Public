/**
 * edh-j-102 (Commander group B/D, part 2): the folds of its templates, called from render/fold.ts#foldAt. CR cites are from memory: unverified.
 *
 * `gainControlOneOfThose` (CR 108.4, 608.2d, 613.1b, 701.26b; Turf War, template eff.edhj102.gainControl.oneOfThose.untap): three consecutive instructions, a player's choice of one of the
 * permanents a description matches, that same player gaining control of the chosen one for good, and untapping it: "<player> gains control of one of those <kind> of their choice and untaps
 * it." (the description is the one the ability's intervening "if" said exist, parser/holes/object.ts: "those lands"). Only those exact shapes, a group of one card type.
 */
import type { EffectStep } from '../types/ability';
import { acting } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { pluralize } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function gainControlOneOfThose(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  const c = list[i + 2];
  if (a?.op !== 'chooseObjects' || b?.op !== 'effect' || c?.op !== 'untap') return null;
  if (a.guard !== undefined || b.guard !== undefined || c.guard !== undefined || b.as !== undefined || c.as !== undefined || a.as === undefined) return null;
  if (a.min !== 1 || a.max !== 1 || a.from.ref !== 'each' || !('filter' in a.from) || (a.from.filter.types?.length ?? 0) !== 1 || a.from.filter.controller === undefined) return null;
  if (a.who.ref === 'you') return null;
  const chosen = { ref: 'bound', name: a.as };
  if (!same(b.duration, { d: 'permanent' }) || b.effects.length !== 1) return null;
  const e = b.effects[0]!;
  if (e.s !== 'continuous' || !same(e.affects, chosen) || !same(e.mods, [{ layer: 2, controller: a.who }])) return null;
  if (!same(c.what, chosen)) return null;
  const kind = a.from.filter.types![0]!.toLowerCase();
  const who = K.player(a.who, st, 'subject');
  return { clauses: [acting(who.text, `gain control of one of those ${pluralize(kind)} of your choice and untap it`, `${who.text} gains control of one of those ${pluralize(kind)} of their choice and untaps it`, { standalone: true })], consumed: 3 };
}

/** The folds of edh-j-102 (render/fold.ts#foldAt). */
export function foldEdhJ102(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return gainControlOneOfThose(list, i, st);
}
