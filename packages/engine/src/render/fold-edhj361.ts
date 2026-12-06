/**
 * edh-j-361: the fold of its template (parser/templates/zz-cloud/edh-j-361.json), called from render/fold.ts#foldAt. A new fold-*.ts never imports a value from fold.ts.
 *
 * `chooseColorAddUnlessAnyPlayerPays` (CR 605.3b, 118.12, 106.1, 607.2d; Rhystic Cave): "Choose a color. Add one mana of that color unless any player pays {1}.": the color its controller chooses
 * (stored under a link), then a payment offered to each player in turn whose unpaid branch is one mana of the chosen color. Only that exact shape; the mana is said "of that color"
 * through the state's `colorChosenAbove` (steps-cards.ts).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function chooseColorAddUnlessAnyPlayerPays(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, p] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseValue' || p?.op !== 'pay') return null;
  if (!same(c, { op: 'chooseValue', who: { ref: 'you' }, what: 'color', as: 'color', link: 'color' })) return null;
  if (!same(p.who, { ref: 'each', who: 'player' }) || !same(p.else, [{ op: 'addMana', who: { ref: 'you' }, dynamic: { kind: 'chosen', link: 'color', count: 1 } }])) return null;
  if (Object.keys(p.cost).join() !== 'mana' || Object.keys(p).some((k) => !['op', 'who', 'cost', 'else', 'src', 'span'].includes(k))) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes('"color"'))) return null;
  const v: RenderState = { ...st, colorChosenAbove: 'color' };
  const body = K.steps([p], v, { actor: undefined });
  return { clauses: [plain('choose a color', { standalone: true }), plain(body, { standalone: true })], consumed: 2 };
}

/**
 * `untapStepAndDrawStepCounter` (CR 611.2b, 502.3, 603.7, 122.1; Giant Oyster): "For as long as ~ remains tapped, target tapped creature doesn't untap during its controller's untap step, and at the
 * beginning of each of your draw steps, put a -1/-1 counter on that creature.": a restriction on the target's untapping and a delayed trigger of the draw step, both lasting while the source stays
 * tapped; the counter goes on that same target. Only that exact shape.
 */
function untapStepAndDrawStepCounter(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'effect' || b?.op !== 'delay' || a.effects.length !== 1) return null;
  const e = a.effects[0]!;
  if (e.s !== 'restrict' || e.subject.ref !== 'target' || e.mode !== 'cant' || e.action !== 'untapDuringUntapStep' || Object.keys(e).length !== 4) return null;
  const dur = { d: 'whileSource', as: 'tapped' };
  if (!same(a.duration, dur) || Object.keys(a).some((k) => !['op', 'duration', 'effects', 'src', 'span'].includes(k))) return null;
  const want = { op: 'delay', when: { at: 'step', step: 'draw', whose: 'you' }, duration: dur, do: [{ op: 'putCounters', on: e.subject, kind: '-1/-1', count: 1 }] };
  const { src: _s, span: _p, ...bare } = b as unknown as Record<string, unknown>;
  if (!same(bare, want)) return null;
  const spec = st.specs.get(e.subject.id);
  if (spec === undefined || spec.kind !== 'object' || spec.min !== 1 || spec.max !== 1) return null;
  const targetText = K.specPhrase(spec, st);
  if (!/^target /.test(targetText)) return null;
  st.used.add(e.subject.id);
  st.mentioned.add(`t:${e.subject.id}`);
  const text = `for as long as ~ remains tapped, ${targetText} doesn't untap during its controller's untap step, and at the beginning of each of your draw steps, put a -1/-1 counter on that creature`;
  return { clauses: [plain(text, { standalone: true })], consumed: 2 };
}

export function foldEdhJ361(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseColorAddUnlessAnyPlayerPays(list, i, st) ?? untapStepAndDrawStepCounter(list, i, st);
}
