/**
 * edh-k-39 ADDITION: readings of the `Cond` hole (parser/holes/cond.ts#atoms).
 *  - "any of those cards shares a card type with that spell" (CR 205.2a, 608.2c, 603.4; Gandalf, Westward Voyager): at least one of the cards an earlier instruction named (the revealed cards) has a
 *    card type in common with one object (the spell cast). `someMatch` over the group, with the `sharesWith` filter; the group does not exist when an ability is announced, so only while one
 *    resolves (`unannounced` in cond.ts).
 */
import type { Condition } from '../../types/ability';
import type { Alt, HoleCtx } from './core';
import { P, phraseAt } from './core';

const W_ANY_OF = P('any of');
const W_SHARES_A_CARD_TYPE_WITH = P('shares a card type with');

export function edhk39CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  const of = phraseAt(ctx, pos, W_ANY_OF);
  if (of < 0) return out;
  for (const g of ctx.call('Objs', of)) {
    const a = (g.value as { $anaphor?: { number?: string; text?: string } } | null)?.$anaphor;
    if (a === undefined || a.number !== 'plural' || a.text !== 'those cards') continue;
    const w = phraseAt(ctx, g.end, W_SHARES_A_CARD_TYPE_WITH);
    if (w < 0) continue;
    for (const o of ctx.call('Obj', w)) {
      const b = (o.value as { $anaphor?: { text?: string } } | null)?.$anaphor;
      if (b === undefined || b.text !== 'that spell') continue;
      out.push({ end: o.end, value: { cond: 'someMatch', object: g.value as never, filter: { sharesWith: { with: o.value as never, quality: 'cardType' } } } satisfies Condition });
    }
  }
  return out;
}
