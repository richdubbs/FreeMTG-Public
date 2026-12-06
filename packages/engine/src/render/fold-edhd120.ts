/**
 * edh-d-120 (Commander group D, own round 2026-11-10): the folds of its templates (parser/templates/zz-cloud/edh-d-120.json), called from render/fold.ts#foldAt. As every
 * fold, one applies only when every part is exactly what the idiom says. No value import of render/fold.ts (an import cycle).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Breaking Wave (CR 701.26a, 701.26b, 608.2c; template eff.edhd120.simultaneously.untapTapped.tapUntapped): "Simultaneously untap all tapped creatures and tap all untapped
 * creatures.": every permanent of the types that is tapped untaps, and every one that was untapped (never one the first part just untapped) becomes tapped. Exactly those two steps.
 */
function swapTapped(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [u, t] = [list[i], list[i + 1]];
  if (u?.op !== 'untap' || t?.op !== 'tap' || typeof u.as !== 'string' || u.what.ref !== 'each' || t.what.ref !== 'each') return null;
  const types = u.what.filter.types;
  if (types === undefined || types.length === 0) return null;
  if (!same(u, { op: 'untap', what: { ref: 'each', filter: { types, tapped: true } }, as: u.as })) return null;
  if (!same(t, { op: 'tap', what: { ref: 'each', filter: { types, tapped: false, not: { is: { ref: 'bound', name: u.as } } } } })) return null;
  const noun = K.np({ types }, st, { det: 'none', plural: true });
  return { clauses: [plain(`simultaneously untap all tapped ${noun} and tap all untapped ${noun}`, { standalone: true })], consumed: 2 };
}

const PROCESS_TYPES = ['Creature', 'Artifact', 'Enchantment', 'Land'] as const;

/**
 * Linessa, Zephyr Mage (CR 608.2c, 608.2d, 400.3; template eff.edhd120.player.returns.creature.repeatsProcess.artifactEnchantmentLand): "Target player returns a creature they
 * control to its owner's hand, then repeats this process for an artifact, an enchantment, and a land.": one player chooses and returns one permanent of each of the four types they
 * control, in that order (a permanent already returned is not there for a later choice). Exactly the eight steps the template builds.
 */
function repeatsProcess(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const first = list[i];
  if (first?.op !== 'chooseObjects') return null;
  const who = first.who;
  for (let k = 0; k < 4; k++) {
    const name = `bounce${k + 1}`;
    if (!same(list[i + 2 * k], { op: 'chooseObjects', who, from: { ref: 'each', filter: { types: [PROCESS_TYPES[k]], controller: who } }, min: 1, max: 1, as: name })) return null;
    if (!same(list[i + 2 * k + 1], { op: 'move', what: { ref: 'bound', name }, to: { zone: 'hand' } })) return null;
  }
  const p = K.player(who, st, 'subject');
  if (p.plural === true || p.text === 'you') return null;
  return { clauses: [plain(`${p.text} returns a creature they control to its owner's hand, then repeats this process for an artifact, an enchantment, and a land`, { standalone: true })], consumed: 8 };
}

/** The folds of edh-d-120 (render/fold.ts#foldAt). */
export function foldEdhD120(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return swapTapped(list, i, st) ?? repeatsProcess(list, i, st);
}
