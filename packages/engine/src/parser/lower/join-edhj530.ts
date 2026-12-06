/**
 * edh-j-530: sentence join (CR 702.62a, 707.10, 603.7; Ertai's Meddling): the two sentences that make one delayed instruction, the second about the card the first exiled:
 *  "At the beginning of each of that player's upkeeps, if that card is exiled, remove a delay counter from it." + "If the card has no delay counters on it, the player puts it onto the stack as a
 *  copy of the original spell." (eff.edhj530.eachUpkeepOfThatPlayer.removeDelayCounterThenCopy)
 * Any other sentences are left as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^at the beginning of each of that player 's upkeeps , if that card is exiled , remove (?:a|one) delay counter from it \.$/;
const SECOND = /^if the card has no delay counters on it , the player puts it onto the stack as a copy of the original spell \.$/;

export function joinEdhJ530<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const b = pieces[i + 1];
    if (b !== undefined && FIRST.test(norms(p.tokens)) && SECOND.test(norms(b.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...b.tokens] });
      i += 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
