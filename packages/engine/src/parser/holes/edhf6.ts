/**
 * edh-f-6 ADDITION: readings of the `Qty` hole (parser/holes/qty.ts).
 *  - "that number" / "the number" (CR 608.2c, 608.2d, 107.1; Void: "Choose a number. Destroy all artifacts and creatures with mana value equal to that number. Then target player ...
 *    discards all nonland cards with mana value equal to the number."): the number an earlier "Choose a number" of the same ability chose, as "the chosen number" is (the placeholder link
 *    is replaced by parser/lower/links.ts; with no such choice it survives and the sentence is manual). "the number of ..." is a count, never this reading.
 */
import type { Alt, HoleCtx } from './core';
import { P, phraseAt } from './core';

const W_THAT_NUMBER = P('that number');
const W_THE_NUMBER = P('the number');

export function edhf6QtyAt(ctx: HoleCtx, pos: number): Alt[] {
  const out: Alt[] = [];
  for (const w of [W_THAT_NUMBER, W_THE_NUMBER]) {
    const e = phraseAt(ctx, pos, w);
    if (e >= 0 && ctx.toks[e]?.norm !== 'of') out.push({ end: e, value: { q: 'chosenNumber', link: '$link' } });
  }
  return out;
}
