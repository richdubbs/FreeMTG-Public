/**
 * edh-g-9 (group B/D, part 9, round edh-g-9): the folds of its templates (parser/templates/zz-cloud/edh-g-9.json), called from render/fold.ts#foldAt. Every fold compares the
 * whole step JSON (the step names are the template's own), so the card's words are printed for that program only. CR cites are from memory (unverified).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const YOU = { ref: 'you' };

/**
 * `teamMayDiscardThenDraw` (CR 102.3, 701.9a, 608.2c; Azra Bladeseeker, eff.edhg9.team.mayDiscard.thenDiscarderDraws): "each player on your team may discard a card, then each player who
 * discarded a card this way draws a card". The game has no team of several players, so your team is you; the step name `teamDiscarded` keeps "you may discard a card. If you do, draw a card"
 * (name `did`) on its own words.
 */
function teamMayDiscardThenDraw(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 2);
  if (steps.length !== 2) return null;
  if (!same(steps, [
    { op: 'may', who: YOU, do: [{ op: 'discard', who: YOU, count: 1 }], as: 'teamDiscarded' },
    { op: 'if', cond: { cond: 'did', step: 'teamDiscarded' }, then: [{ op: 'draw', who: YOU, count: 1 }] },
  ])) return null;
  return { clauses: [plain('each player on your team may discard a card, then each player who discarded a card this way draws a card', { standalone: true })], consumed: 2 };
}

/**
 * `forEachCounterExileUpToOneTarget` (CR 122.1, 115.1, 115.3, 601.2c, 610.3, 608.2c; Quarantine Field, eff.edhg9.forEachIsolationCounter.exileUpToOneTarget.until): "for each isolation
 * counter on it, exile up to one target nonland permanent an opponent controls until ~ leaves the battlefield": one instruction whose targets are as many (up to one each, all different, CR 115.3) as
 * the isolation counters on the source then. The step JSON is one move to exile with that duration; the target's number is the counters quantity and its words are the template's own.
 */
function forEachCounterExileUpToOneTarget(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s === undefined || s.op !== 'move') return null;
  const w = s.what as { ref?: string; id?: string } | undefined;
  if (w?.ref !== 'target' || typeof w.id !== 'string') return null;
  const spec = st.specs.get(w.id);
  if (spec === undefined || spec.kind !== 'object' || !same(spec.max, { q: 'counters', on: { ref: 'self' }, kind: 'isolation' }) || spec.min !== 0 || spec.text !== 'up to one target nonland permanent an opponent controls') return null;
  if (!same(s, { op: 'move', what: { ref: 'target', id: w.id }, to: { zone: 'exile' }, until: { d: 'until', event: { ev: 'zoneChange', subject: { self: true }, from: 'battlefield' } } })) return null;
  st.used.add(w.id);
  st.mentioned.add(`t:${w.id}`);
  return { clauses: [plain('for each isolation counter on it, exile up to one target nonland permanent an opponent controls until ~ leaves the battlefield', { standalone: true })], consumed: 1 };
}

export function foldEdhG9(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return teamMayDiscardThenDraw(list, i) ?? forEachCounterExileUpToOneTarget(list, i, st);
}
