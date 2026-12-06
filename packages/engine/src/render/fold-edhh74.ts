/**
 * edh-h-74 (group F, round edh-h-74): the fold of its template (parser/templates/zz-cloud/edh-h-74.json), called from render/fold.ts#foldAt. It compares the whole step JSON, so the
 * card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `destroyArtifactsByCounters` (CR 701.8a, 701.19c, 608.2c, 122.1, 202.3; Corrosion, eff.edhh74.destroyEachArtifact.mvAtMostCounters.cantRegenerate): every artifact whose mana value is at most
 * the number of counters of one kind on it is destroyed and can't be regenerated, each artifact judged by its own counters.
 */
function destroyArtifactsByCounters(list: EffectStep[], i: number): Folded | null {
  const f = list[i] as { op?: string; do?: { cond?: { right?: { kind?: unknown } } }[] } | undefined;
  if (f?.op !== 'forEach') return null;
  const kind = f.do?.[0]?.cond?.right?.kind;
  if (typeof kind !== 'string') return null;
  const x = { ref: 'bound', name: 'eachArtifact' };
  if (!same(f, { op: 'forEach', over: { ref: 'each', filter: { types: ['Artifact'] } }, as: 'eachArtifact', do: [{ op: 'if', cond: { cond: 'compare', left: { q: 'stat', stat: 'manaValue', of: x }, op: '<=', right: { q: 'counters', on: x, kind } }, then: [{ op: 'destroy', what: x, regeneration: 'cant' }] }] })) return null;
  return { clauses: [plain(`then destroy each artifact with mana value less than or equal to the number of ${kind} counters on it. Artifacts destroyed this way can't be regenerated`, { standalone: true })], consumed: 1 };
}

export function foldEdhH74(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  return destroyArtifactsByCounters(list, i);
}
