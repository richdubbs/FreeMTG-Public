/**
 * edh-h-2: a sentence join, so that one template reads sentences that make one instruction (as the joins of lower/ability.ts). Any other sentences are left as they are.
 *
 * `joinEdhH2` (CR 701.24a, 701.20a, 608.2c, 400.7; Mirror-Mad Phantasm, eff.edhh2.selfOwner.shufflesIt.ifDoes.revealsUntilNamed.putsBf.restGraveyard): "~'s owner shuffles it into
 * their library.", "If that player does, they reveal cards from the top of that library until a card named N is revealed." and "The player puts that card onto the battlefield and
 * all other cards revealed this way into their graveyard." are one instruction: the reveal happens only if the permanent was shuffled into that library, and the last sentence
 * moves the cards of that reveal. Only those three sentences in that order.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhH2<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const second = pieces[i + 1];
    const third = pieces[i + 2];
    if (second !== undefined && third !== undefined && /^~ 's owner shuffles it into their library \.$/.test(norms(p.tokens))
      && /^if that player does , they reveal cards from the top of that library until a card named .+ is revealed \.$/.test(norms(second.tokens))
      && /^the player puts that card onto the battlefield and all other cards revealed this way into their graveyard \.$/.test(norms(third.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...second.tokens, ...third.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
