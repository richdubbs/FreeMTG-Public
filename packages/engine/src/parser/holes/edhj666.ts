/**
 * edh-j-666 (template code edhj666): a reading of the `Cond` hole (parser/holes/cond.ts#atoms).
 *  - "you control all three" (CR 603.4, 608.2c; Done for the Day): the sentence after an intervening "if you control an A, a B, or a C" asks for every one of the named things.
 *    A hole sees one sentence only, so the reading is a marker, `all` of N conditions that are never true; the ability's lowering (parser/lower/join-edhj666.ts) replaces it with
 *    `all` of the N conditions of the intervening "if" when that is an `any` of exactly N conditions, and a marker that stays makes the unit fail the render gate.
 */
import type { Condition } from '../../types/ability';
import type { Alt, HoleCtx } from './core';
import { P, phraseAt } from './core';

const NEVER: Condition = { cond: 'any', of: [] };
const COUNTS: readonly (readonly [number, ReturnType<typeof P>])[] = [[3, P('you control all three')], [4, P('you control all four')]];

export function edhj666CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  for (const [n, phrase] of COUNTS) {
    const end = phraseAt(ctx, pos, phrase);
    if (end >= 0) out.push({ end, value: { cond: 'all', of: Array.from({ length: n }, () => NEVER) } as Condition });
  }
  return out;
}
