/**
 * edh-j-106 (Commander round edh-j-106; code edhj106): the folds of its templates (parser/templates/zz-cloud/edh-j-106.json), called from render/fold.ts#foldAt.
 *
 * `opponentMayGainControlOfYourChoice` (CR 611.2a, 613.1b, 608.2d, 102.1; eff.edhj106.opponentMay.gainControl.yourChoice): "An opponent may gain control of a creature you control of their
 * choice for as long as ~ remains on the battlefield.": you choose one opponent; that opponent may choose one permanent of the description that you control and gains control of it for
 * the duration. Only that shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function opponentMayGainControlOfYourChoice(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const c = list[i];
  const m = list[i + 1];
  if (c?.op !== 'chooseValue' || m?.op !== 'may' || typeof c.as !== 'string' || m.do.length !== 2) return null;
  const pick = m.do[0]!;
  const eff = m.do[1]!;
  if (pick.op !== 'chooseObjects' || typeof pick.as !== 'string' || eff.op !== 'effect' || eff.duration === undefined) return null;
  const who = { ref: 'bound', name: c.as };
  const from = pick.from;
  if (from.ref !== 'each' || !('filter' in from)) return null;
  const any = (from.filter as { anyOf?: unknown[] }).anyOf;
  if (any === undefined || any.length !== 1) return null;
  const filter = any[0] as Parameters<typeof K.np>[0];
  if (!same(c, { op: 'chooseValue', who: { ref: 'you' }, what: 'opponent', as: c.as })) return null;
  if (!same(from, { ref: 'each', filter: { anyOf: [filter], controller: 'you' } })) return null;
  if (!same(m, { op: 'may', who, do: [{ op: 'chooseObjects', who, from, min: 1, max: 1, as: pick.as }, { op: 'effect', duration: eff.duration, effects: [{ s: 'continuous', affects: { ref: 'bound', name: pick.as }, mods: [{ layer: 2, controller: who }] }] }] })) return null;
  if ((filter as { controller?: unknown }).controller !== undefined || (filter as { owner?: unknown }).owner !== undefined) return null; // "you control" is the template's own words
  const what = K.np(filter, st, { det: 'a' });
  st.mentioned.delete('self'); // Oracle names the source again in the duration ("tap ~, and an opponent may ... for as long as ~ remains")
  const dur = K.dur(eff.duration, st);
  st.mentioned.add('self');
  return { clauses: [plain(`an opponent may gain control of ${what} you control of their choice ${dur}`)], consumed: 2 };
}
