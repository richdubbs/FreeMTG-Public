/**
 * edh-j-370 (template code edhj370): readings of the `Cond` hole (parser/holes/cond.ts#atoms).
 *  - "~ is exiled with a scream counter on it" (CR 113.6m, 122.1, 603.4; All Hallow's Eve, Darigaaz Reincarnated, Dragon-Kami's Egg): the object itself is a card in exile that has a counter
 *    of that kind on it. A card in any other zone, or in exile with no counter of that kind, does not satisfy it.
 */
import type { Condition } from '../../types/ability';
import type { Alt, HoleCtx } from './core';
import { P, phraseAt, anyPhraseAt } from './core';
import type { Quantity } from '../../types/ability';

const compare = (left: Quantity, op: '==', right: Quantity): Condition => ({ cond: 'compare', left, op, right });

const W_IS_EXILED_WITH = P('is exiled with');
const W_ARTICLE = [P('a'), P('an')];
const W_VISITED_ATTRACTION = P("you've visited an attraction this turn");
const W_THERE_ARE_NO_MORE = [P('there are no more'), P('there is no more')];
const W_COUNTERS_ON = P('counters on');
const W_COUNTER_ON_IT = [P('counter on it'), P('counter on ~')];

export function edhj370CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  // "you've visited an Attraction this turn" (CR 701.52a, 718; Soul Swindler): at least one Attraction was visited by the controller this turn. This build has no Attraction deck, so the count is
  // always 0 (effects/eval.ts), as the other Attraction cards (parser/holes/qty.ts, edh-j-319)
  const visited = phraseAt(ctx, pos, W_VISITED_ATTRACTION);
  if (visited >= 0) out.push({ end: visited, value: { cond: 'compare', left: { q: 'attractionsVisitedThisTurn' }, op: '>=', right: 1 } as Condition });
  // "there are no more scream counters on it" (CR 122.1, 608.2c; All Hallow's Eve): no counter of that kind is left on the object just named
  const noMore = anyPhraseAt(ctx, pos, W_THERE_ARE_NO_MORE);
  if (noMore >= 0) {
    for (const k of ctx.call('CounterKind', noMore)) {
      const on = phraseAt(ctx, k.end, W_COUNTERS_ON);
      if (on < 0) continue;
      for (const o of ctx.call('Obj', on)) out.push({ end: o.end, value: compare({ q: 'counters', on: o.value as never, kind: k.value as string }, '==', 0), ...(o.flags ? { flags: o.flags } : {}) });
    }
  }
  if (ctx.toks[pos]?.kind !== 'SELF') return out;
  const w = phraseAt(ctx, pos + 1, W_IS_EXILED_WITH);
  if (w < 0) return out;
  const a = anyPhraseAt(ctx, w, W_ARTICLE);
  if (a < 0) return out;
  for (const k of ctx.call('CounterKind', a)) {
    const e = anyPhraseAt(ctx, k.end, W_COUNTER_ON_IT);
    if (e < 0) continue;
    out.push({ end: e, value: { cond: 'matches', object: { ref: 'self' }, filter: { zone: 'exile', counters: { kind: k.value as string } } } as Condition });
  }
  return out;
}
