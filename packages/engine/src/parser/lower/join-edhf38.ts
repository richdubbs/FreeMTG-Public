/**
 * edh-f-38: a sentence join, so that one template reads sentences that make one instruction (as the joins of lower/ability.ts). Any other sentences are left as they are.
 *
 * `joinEdhF38` (CR 701.9a-b, 608.2c, 118.12; Aether Rift, eff.edhf38.discardRandom.ifCreature.returnIt.unlessAnyPlayerPaysLife): "discard a card at random." and "If you discard a
 * creature card this way, return it from your graveyard to the battlefield unless any player pays N life." are one instruction: "it" is the card that discard discarded, and the
 * return is what happens unless a player pays.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhF38<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    if (next !== undefined && norms(p.tokens) === 'discard a card at random .'
      && /^if you discard a creature card this way , return it from your graveyard to the battlefield unless any player pays \S+ life \.$/.test(norms(next.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
