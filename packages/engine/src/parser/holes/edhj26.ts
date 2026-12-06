/**
 * edh-j-26 (Commander group B/D, part 6): readings of the `Cond` hole (parser/holes/cond.ts#atoms). CR cites are from memory (unverified).
 *  - "any of those creatures have power or toughness equal to the chosen number" (Squall, Gunblade Duelist; CR 508.1, 603.4, 608.2h; ruling 2025-10-02: a creature that has left the battlefield
 *    is read as it last existed): after "whenever one or more creatures attack ...", at least one creature of that attack has power OR toughness meeting one comparison. `someMatch` over the
 *    event's attackers, which reads each one now, or as it last existed when it left (effects/eval.ts#someMatch, refs.ts#readInfo).
 */
import type { Condition } from '../../types/ability';
import { P, cmpAt, phraseAt, type Alt, type HoleCtx } from './core';

const W_ANY_OF_THOSE_CREATURES_HAVE_POWER_OR_TOUGHNESS = P('any of those creatures have power or toughness');

export function edhj26CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const e = phraseAt(ctx, pos, W_ANY_OF_THOSE_CREATURES_HAVE_POWER_OR_TOUGHNESS);
  if (e < 0) return [];
  return cmpAt(ctx, e).map((c) => ({
    end: c.end,
    value: { cond: 'someMatch', object: { ref: 'event', role: 'attacker' }, filter: { anyOf: [{ power: c.cmp }, { toughness: c.cmp }] } } satisfies Condition,
    ...(c.weak ? { weak: c.weak } : {}),
  }));
}
