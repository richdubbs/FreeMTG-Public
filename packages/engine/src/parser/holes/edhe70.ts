/**
 * edh-e-70 (Commander group E, Auras and Equipment; CR 301.5, 303.4, 201.2): conditions about an Equipment of a given name.
 *
 *  - "an Equipment named Groom's Finery is attached to a creature you control" (Bride's Gown, Groom's Finery): a creature you control has an Equipment of that name attached to it
 *    (`exists` over creatures you control with `attachedWith` Equipment and `attachedWithName`). Only one plain Equipment named by one printed name, only "a creature you control".
 */
import { P, phraseAt, type Alt, type HoleCtx } from './core';
import type { Condition } from '../../types/ability';

const W_AN_EQUIPMENT_NAMED = [P('an equipment named')];
const W_ATTACHED_TO_A_CREATURE_YOU_CONTROL = [P('is attached to a creature you control')];

export function edhe70CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  const e = phraseAt(ctx, pos, W_AN_EQUIPMENT_NAMED[0]!);
  if (e < 0) return out;
  for (const n of ctx.call('Name', e)) {
    const end = phraseAt(ctx, n.end, W_ATTACHED_TO_A_CREATURE_YOU_CONTROL[0]!);
    if (end < 0) continue;
    const filter = { types: ['Creature'], controller: 'you', attachedWith: 'Equipment', attachedWithName: n.value as string };
    out.push({ end, value: { cond: 'exists', of: { ref: 'each', filter } } as unknown as Condition, ...(n.weak ? { weak: n.weak } : {}) });
  }
  return out;
}
