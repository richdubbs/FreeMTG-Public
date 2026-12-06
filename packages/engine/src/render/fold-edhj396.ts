/**
 * edh-j-396: the fold of its template (parser/templates/zz-cloud/edh-j-396.json), called from render/fold.ts. Applies only when every part is exactly what the idiom says.
 *
 * `putThatCardSacrificeWhenLoseControl` (CR 120.1, 400.7, 603.7c, 108.4, 701.21a; Krovikan Vampire, eff.edhj396.putThatCard.sacrificeItWhenLoseControlOfSelf): "Put that card onto the
 * battlefield under your control. Sacrifice it when you lose control of ~.": the creature cards that died this turn after being dealt damage by the source go onto the battlefield under
 * your control, and a delayed trigger sacrifices them when the source's controller stops controlling the source (another player gains control of it, or it leaves the battlefield:
 * render/fold-edhf2.ts, the same two events).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

export function foldEdhJ396(list: EffectStep[], i: number): Folded | null {
  const s = list[i];
  if (s?.op !== 'move') return null;
  const shape = [
    { op: 'move', what: { ref: 'each', filter: { zone: 'graveyard', types: ['Creature'], isCard: true, diedAfterDamageBySourceThisTurn: true } }, to: { zone: 'battlefield', controller: { ref: 'you' } }, as: 'returned' },
    {
      op: 'delay',
      when: { at: 'event', event: { ev: 'controlChange', object: { self: true }, from: 'you' }, or: [{ ev: 'zoneChange', subject: { self: true, controller: 'you' }, from: 'battlefield' }] },
      capture: ['returned'],
      do: [{ op: 'sacrifice', what: { ref: 'bound', name: 'returned' } }],
    },
  ];
  if (!same(list.slice(i, i + 2), shape)) return null;
  return { clauses: [plain('put that card onto the battlefield under your control. sacrifice it when you lose control of ~', { standalone: true })], consumed: 2 };
}
