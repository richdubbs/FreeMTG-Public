/**
 * edh-e-123: sentence joins, so that one template reads the sentences that make one instruction (as the joins of lower/ability.ts). Any other sentences are left as they are.
 *
 * `joinEdhE123` (CR 122.1, 702.62a-b, 608.2c, 614.1a, 614.6; ruling-checked in the round's record), where the last sentence is about the cards the earlier ones exiled with time counters:
 *  - Sinister Concierge: "You may exile it and put three time counters on it." + "If you do, exile up to one target creature and put three time counters on it." + "Each card exiled this way
 *    that doesn't have suspend gains suspend." (eff.edhe123.mayExileSelf.thenExileTarget.timeCounters.gainSuspend)
 *  - Gandalf of the Secret Fire: "Exile that card with three time counters on it instead of putting it into your graveyard as it resolves." + "Then if the exiled card doesn't have suspend, it gains
 *    suspend." (eff.edhe123.castSpell.exileWithTimeCountersAsItResolves.gainSuspend)
 *  - The Wedding of River Song: "Draw two cards, then you may exile a nonland card from your hand with a number of time counters on it equal to its mana value." + "Then target opponent does the same."
 *    + "Cards exiled this way that don't have suspend gain suspend." (eff.edhe123.drawThenEachExileHandCard.timeCountersEqualMv.gainSuspend)
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhE123<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    const third = pieces[i + 2];
    const a = norms(p.tokens);
    if (next !== undefined && third !== undefined && /^you may exile (it|~) and put \S+ time counters on it \.$/.test(a)
      && /^if you do , exile [^.]* and put \S+ time counters on it \.$/.test(norms(next.tokens))
      && norms(third.tokens) === "each card exiled this way that doesn't have suspend gains suspend .") {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens, ...third.tokens] });
      i += 2;
      continue;
    }
    if (next !== undefined && /^exile that card with \S+ time counters on it instead of putting it into your graveyard as it resolves \.$/.test(a)
      && norms(next.tokens) === "then if the exiled card doesn't have suspend , it gains suspend .") {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    if (next !== undefined && third !== undefined && /^draw \S+ cards , then you may exile a nonland card from your hand with a number of time counters on it equal to its mana value \.$/.test(a)
      && norms(next.tokens) === 'then target opponent does the same .'
      && norms(third.tokens) === "cards exiled this way that don't have suspend gain suspend .") {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens, ...third.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
