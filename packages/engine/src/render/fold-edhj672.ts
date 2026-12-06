/**
 * edh-j-672: the folds of its templates (parser/templates/zz-cloud/edh-j-672.json), called from render/fold.ts#foldAt. This file imports no value from render/fold.ts (an import cycle).
 *
 * `payOrAttackActivePlayerCreature` (CR 118.12, 608.2d, 508.1d, 603.7; Arcum's Whistle, eff.edhj672.activePlayerCreature.payOrAttack): "Choose target non-Wall creature the active player has
 * controlled continuously since the beginning of the turn. That player may pay {X}, where X is that creature's mana value. If they don't pay, the creature attacks this turn if able, and at
 * the beginning of the next end step, destroy it if it didn't attack this turn.": the active player may pay the target's mana value; unpaid, the target must attack, and a delayed destroy
 * checks that it did. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const TEXT = 'target non-Wall creature the active player has controlled continuously since the beginning of the turn';
const FILTER = { notSubtypes: ['Wall'], types: ['Creature'], controller: { ref: 'active' }, controlledSinceTurnStart: true };
const T = (): unknown => ({ ref: 'target', id: 't0' });
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function payOrAttackActivePlayerCreature(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'pay' || s.guard !== undefined || s.as !== undefined || s.then !== undefined) return null;
  const expected = {
    op: 'pay', who: { ref: 'active' }, cost: { mana: [{ kind: 'generic', amount: 1 }] }, times: { q: 'stat', stat: 'manaValue', of: T() },
    else: [
      { op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'restrict', subject: T(), mode: 'mustIfAble', action: 'attack' }] },
      { op: 'delay', when: { at: 'step', step: 'end', next: true }, do: [{ op: 'destroy', what: T(), guard: { cond: 'not', of: { cond: 'happened', event: { ev: 'attacks', attacker: { is: T() } }, scope: 'turn' } } }] },
    ],
  };
  if (!same(s, expected)) return null;
  const spec = st.specs.get('t0');
  if (spec === undefined || spec.kind !== 'object' || spec.min !== 1 || spec.max !== 1 || !same(spec.filter, FILTER)) return null;
  st.used.add('t0');
  st.mentioned.add('t0');
  return { clauses: [plain(`choose ${TEXT.toLowerCase().replace('non-wall', 'nonwall')}. that player may pay {x}, where x is that creature's mana value. if they don't pay, the creature attacks this turn if able, and at the beginning of the next end step, destroy it if it didn't attack this turn`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-j-672 (render/fold.ts#foldAt). */
export function foldEdhJ672(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return payOrAttackActivePlayerCreature(list, i, st);
}
