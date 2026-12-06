/**
 * edh-f-1 ADDITION: readings of the `Cond` hole (parser/holes/cond.ts#atoms).
 *  - "two or more of those cards have the same name" (CR 201.2, 608.2c; Scalpelexis): at least N of the objects an earlier instruction named have one name in common. The value is the
 *    `mostSharingName` quantity the engine already evaluates (effects/eval.ts), over the group the anaphor stands for instead of a group on the battlefield. Only while an ability resolves:
 *    the group does not exist when an ability is announced.
 */
import type { Condition } from '../../types/ability';
import type { Alt, HoleCtx } from './core';
import { P, numberAt, phraseAt } from './core';

const W_OR_MORE_OF = P('or more of');
const W_HAVE_THE_SAME_NAME = P('have the same name');

export function edhf1CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  const n = numberAt(ctx, pos);
  const of = typeof n === 'number' && Number.isInteger(n) && n >= 2 ? phraseAt(ctx, pos + 1, W_OR_MORE_OF) : -1;
  if (of >= 0) {
    for (const g of ctx.call('Objs', of)) {
      const a = (g.value as { $anaphor?: { number?: string } } | null)?.$anaphor;
      if (a === undefined || a.number !== 'plural') continue;
      const e = phraseAt(ctx, g.end, W_HAVE_THE_SAME_NAME);
      if (e >= 0) out.push({ end: e, value: { cond: 'compare', left: { q: 'mostSharingName', among: g.value }, op: '>=', right: n } as unknown as Condition });
    }
  }
  return out;
}
