/**
 * edh-h-4 ADDITION: a reading of the `Qty` hole (parser/holes/qty.ts).
 *  - "<count A> in excess of <count B>" (CR 107.1b, 608.2h; Superior Numbers: "damage ... equal to the number of creatures you control in excess of the number of creatures target
 *    opponent controls"): how many more A is than B, never below zero: the greater of A and B, minus B (`math` max, then `-`; render/qty.ts#excessOf reads it back). Only two counts
 *    of things ("the number of ..."), as Oracle prints it.
 */
import type { Quantity } from '../../types/ability';
import type { Alt, HoleCtx } from './core';
import { P, phraseAt } from './core';

const W_IN_EXCESS_OF = P('in excess of');

const isCount = (q: unknown): q is Quantity => typeof q === 'object' && q !== null && (q as { q?: unknown }).q === 'count';

/** The quantity "A in excess of B": max(A, B) - B. */
export const excessQty = (a: Quantity, b: Quantity): Quantity => ({ q: 'math', op: '-', args: [{ q: 'math', op: 'max', args: [a, b] }, b] });

export function edhh4QtyAt(ctx: HoleCtx, pos: number, atoms: (ctx: HoleCtx, pos: number) => Alt[]): Alt[] {
  const out: Alt[] = [];
  for (const a of atoms(ctx, pos)) {
    if (!isCount(a.value)) continue;
    const e = phraseAt(ctx, a.end, W_IN_EXCESS_OF);
    if (e < 0) continue;
    for (const b of atoms(ctx, e)) {
      if (!isCount(b.value)) continue;
      out.push({ end: b.end, value: excessQty(a.value, b.value), ...(a.weak || b.weak ? { weak: (a.weak ?? 0) + (b.weak ?? 0) } : {}), ...(a.flags || b.flags ? { flags: [...(a.flags ?? []), ...(b.flags ?? [])] } : {}) });
    }
  }
  return out;
}
