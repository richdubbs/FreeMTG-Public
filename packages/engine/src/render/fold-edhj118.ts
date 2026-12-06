/**
 * edh-j-118 (Commander round edh-j-118): the folds of its templates (parser/templates/zz-cloud/edh-j-118.json), called from render/fold.ts#foldAt. As every fold, one applies only
 * when every part is exactly what the idiom says. No value import of render/fold.ts (an import cycle).
 */
import type { EffectStep, ObjectFilter } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Sands of Time (CR 701.26a, 701.26b, 608.2c, 109.4; template eff.edhj118.player.simultaneously.untapsTapped.tapsUntapped): "That player simultaneously untaps each tapped artifact,
 * creature, and land they control and taps each untapped artifact, creature, and land they control.": every permanent of the types the player controls that is tapped untaps, and every one
 * that was untapped (never one the first part just untapped) becomes tapped. Exactly those two steps.
 */
function swapPlayersTapped(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [u, t] = [list[i], list[i + 1]];
  if (u?.op !== 'untap' || t?.op !== 'tap' || typeof u.as !== 'string' || u.what.ref !== 'each' || t.what.ref !== 'each') return null;
  const fu = u.what.filter as ObjectFilter & { anyOf?: ObjectFilter[] };
  const inner = fu.anyOf?.[0];
  if (inner?.types === undefined || inner.types.length === 0 || fu.controller === undefined) return null;
  const types = inner.types;
  const who = fu.controller;
  if (typeof who !== 'object' || who === null) return null;
  if (!same(u, { op: 'untap', what: { ref: 'each', filter: { anyOf: [{ tapped: true, types }], controller: who } }, as: u.as })) return null;
  if (!same(t, { op: 'tap', what: { ref: 'each', filter: { anyOf: [{ tapped: false, types }], controller: who, not: { is: { ref: 'bound', name: u.as } } } } })) return null;
  const p = K.player(who as never, st, 'subject');
  if (p.plural === true) return null;
  const noun = types.map((x) => x.toLowerCase());
  const nouns = noun.length === 1 ? noun[0]! : `${noun.slice(0, -1).join(', ')}${noun.length > 2 ? ',' : ''} and ${noun[noun.length - 1]}`;
  const verbs = p.person === 'you' ? ['untap', 'tap'] : ['untaps', 'taps'];
  return { clauses: [plain(`${p.text} simultaneously ${verbs[0]} each tapped ${nouns} they control and ${verbs[1]} each untapped ${nouns} they control`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-j-118 (render/fold.ts#foldAt). */
export function foldEdhJ118(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return swapPlayersTapped(list, i, st);
}
