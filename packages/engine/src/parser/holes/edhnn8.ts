/**
 * edh-n-8 (Commander lane edh-n, template code edhnn8): readings of the `Qty` hole for the draft-matters cards (CR 113.6n, 905.1, unverified).
 *  - "the highest number you noted for cards named ~" (Garbage Fire, Lurking Automaton, Pyretic Hunter, Custodi Peacekeeper): the number noted as the card was drafted.
 *  - "the number of cards you removed from the draft with cards named ~" (Cogwork Grinder).
 * Nothing is drafted in a game, so both are 0 (`draftNoted`, effects/eval.ts).
 */
import type { Alt, HoleCtx } from './core';
import { P, phraseAt } from './core';
import { name } from './misc';

const W_HIGHEST = P('the highest number you noted for cards named');
const W_REMOVED = P('the number of cards you removed from the draft with cards named');

/** The card's own name after "named": the "~" token, or a name the card-name index knows (the render gate prints "~" and so refuses any other card's name). */
export function selfNameEnd(ctx: HoleCtx, pos: number): number[] {
  if (ctx.toks[pos]?.kind === 'SELF') return [pos + 1];
  return name(ctx, pos).map((a) => a.end);
}

export function edhnn8QtyAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  const h = phraseAt(ctx, pos, W_HIGHEST);
  if (h >= 0) for (const end of selfNameEnd(ctx, h)) out.push({ end, value: { q: 'draftNoted', what: 'highestNumber' } });
  const r = phraseAt(ctx, pos, W_REMOVED);
  if (r >= 0) for (const end of selfNameEnd(ctx, r)) out.push({ end, value: { q: 'draftNoted', what: 'removedCards' } });
  return out;
}

const W_GUESSED = P('you guessed correctly for a card named');

/** edh-k-1008 (CR 113.6n, 905.1, unverified; Spire Phantasm): "you guessed correctly for a card named ~": nothing is guessed in a game, so the count of correct guesses is 0. */
export function edhnn8CondAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  const g = phraseAt(ctx, pos, W_GUESSED);
  if (g >= 0) for (const end of selfNameEnd(ctx, g)) out.push({ end, value: { cond: 'compare', left: { q: 'draftNoted', what: 'guessedCorrectly' }, op: '>=', right: 1 } });
  return out;
}
