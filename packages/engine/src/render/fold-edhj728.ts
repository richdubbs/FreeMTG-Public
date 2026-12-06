/**
 * edh-j-728 (Commander replacement worker 728, piles): the fold of its templates (parser/templates/zz-cloud/edh-j-728.json), called from render/fold.ts#foldAt. It applies only when every part is
 * exactly what the idiom says. A new fold file never imports a value from render/fold.ts (an import cycle).
 *
 * `defendingPlayersDivideLeftRight` (CR 700.3, 700.3a, 700.3d, 506.2, 509.1b, 608.2d; Raging River): "each defending player divides all creatures without flying they control into a "left" pile
 * and a "right" pile. Then, for each attacking creature you control, choose "left" or "right." That creature can't be blocked this combat except by creatures with flying and creatures in a
 * pile with the chosen label."
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

/** The same value whatever the order of the keys of its objects. */
const canon = (x: unknown): string => JSON.stringify(x, (_k, v: unknown) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const same = (a: unknown, b: unknown): boolean => canon(a) === canon(b);

const LABELS = ['left', 'right'];
const DIVIDE = {
  op: 'forEach', over: { ref: 'attacked', by: 'you', defending: true }, as: 'rrDefender',
  do: [{
    op: 'piles', cards: { ref: 'each', filter: { zone: 'battlefield', types: ['Creature'], notKeyword: 'flying', controller: { ref: 'iterating' } } },
    separator: { ref: 'iterating' }, chooser: { ref: 'you' }, chosen: 'rrNone', other: 'rrRest', many: { key: 'rr', phase: 'separate', piles: 2, labels: LABELS },
  }],
};
const CHOOSE = {
  op: 'forEach', over: { ref: 'each', filter: { zone: 'battlefield', types: ['Creature'], attacking: true, controller: 'you' } }, as: 'rrAttacker',
  do: [
    {
      op: 'piles', cards: { ref: 'bound', name: 'rrAttacker' }, separator: { ref: 'you' }, chooser: { ref: 'you' }, chosen: 'rrLabeled', other: 'rrOtherLabel',
      many: { key: 'rr', phase: 'label', labels: LABELS },
    },
    {
      op: 'effect', duration: { d: 'endOfCombat' },
      effects: [{
        s: 'restrict', subject: { ref: 'bound', name: 'rrAttacker' }, mode: 'cant', action: 'beBlockedBy',
        other: { not: { types: ['Creature'], anyOf: [{ keyword: 'flying' }, { is: { ref: 'bound', name: 'rrLabeled' } }] } },
      }],
    },
  ],
};

const unread = (list: EffectStep[], from: number): boolean => !list.slice(from).some((x) => ['rrDefender', 'rrAttacker', 'rrLabeled', 'rrOtherLabel', 'rrNone', 'rrRest'].some((n) => JSON.stringify(x).includes(`"${n}"`)));

function defendingPlayersDivideLeftRight(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a === undefined || b === undefined || a.op !== 'forEach' || b.op !== 'forEach') return null;
  if (!same(stripGuard(a), DIVIDE) || !same(stripGuard(b), CHOOSE) || !unread(list, i + 2)) return null;
  return {
    clauses: [plain('each defending player divides all creatures without flying they control into a "left" pile and a "right" pile. then, for each attacking creature you control, choose "left" or "right." that creature can\'t be blocked this combat except by creatures with flying and creatures in a pile with the chosen label', { standalone: true })],
    consumed: 2,
  };
}

/** A step with no `guard`: a guarded step is another reading. */
const stripGuard = (s: EffectStep): unknown => (s.guard !== undefined ? { guarded: true } : s);

/** The folds of this round's templates, called from render/fold.ts#foldAt. */
export function foldEdhJ728(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return defendingPlayersDivideLeftRight(list, i, st);
}
