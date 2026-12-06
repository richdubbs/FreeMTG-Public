/**
 * edh-f-51 (group F, round edh-f-51): the fold of its template (parser/templates/zz-cloud/edh-f-51.json), called from render/fold.ts#foldAt. It compares the whole step
 * JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const b = (name: string): object => ({ ref: 'bound', name });
const YOU = { ref: 'you' };

/**
 * `excessPhaseOut` (CR 608.2d, 608.2c, 702.26a; Equipoise, eff.edhf51.forEachInExcess.chooseAndPhaseOut.landsArtifactsCreatures): you choose as many lands the target player
 * controls as they control more than you (none when they do not), and those phase out; then the same for artifacts, then for creatures, each counted after the step before.
 */
function excessPhaseOut(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 6);
  const c = steps[0];
  if (steps.length !== 6 || c?.op !== 'chooseObjects') return null;
  const r = (c.from as { filter?: { controller?: { ref?: string; id?: string } } }).filter?.controller;
  if (r?.ref !== 'target' || typeof r.id !== 'string') return null;
  const spec = st.specs.get(r.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1 || !same(spec.players, { who: 'any' }) || spec.filter !== undefined || spec.chooser !== undefined || spec.distinctFrom !== undefined) return null;
  const them = { ref: 'target', id: r.id };
  const count = (type: string, controller: unknown): object => ({ q: 'count', of: { ref: 'each', filter: { types: [type], controller } } });
  const excess = (type: string): object => ({ q: 'math', op: 'max', args: [0, { q: 'math', op: '-', args: [count(type, them), count(type, 'you')] }] });
  const names = [0, 2, 4].map((k) => (steps[k] as { as?: unknown }).as);
  if (!names.every((n): n is string => typeof n === 'string')) return null;
  const process = (type: string, name: string): object[] => [
    { op: 'chooseObjects', who: YOU, from: { ref: 'each', filter: { types: [type], controller: them } }, min: excess(type), max: excess(type), as: name },
    { op: 'phaseOut', what: b(name) },
  ];
  if (!same(steps, [...process('Land', names[0]!), ...process('Artifact', names[1]!), ...process('Creature', names[2]!)])) return null;
  st.used.add(r.id);
  st.mentioned.add(`t:${r.id}`);
  return { clauses: [plain('for each land target player controls in excess of the number you control, choose a land that player controls, then the chosen permanents phase out. Repeat this process for artifacts and creatures', { standalone: true })], consumed: 6 };
}

export function foldEdhF51(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return excessPhaseOut(list, i, st);
}
