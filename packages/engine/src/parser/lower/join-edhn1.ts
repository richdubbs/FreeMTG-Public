/**
 * edh-n-1 sentence join (CR 608.2c, 608.2d, 701.20a; Struggle for Sanity, Scryfall rulings): "Target opponent reveals their hand. That player exiles a card from it, then you exile a
 * card from it. Repeat this process until all cards in that hand have been exiled. That player returns the cards they exiled this way to their hand and puts the rest into their
 * graveyard." is one instruction: the process is the alternating exile (the reveal happens once, before it), and the last sentence reads what each side exiled. Joined only for exactly
 * this shape (eff.edhn1.opponentRevealsHand.alternateExile.returnTheirs), else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const SHAPE: readonly RegExp[] = [
  /^target opponent reveals their hand \.$/,
  /^that player exiles a card from it , then you exile a card from it \.$/,
  /^repeat this process until all cards in that hand have been exiled \.$/,
  /^that player returns the cards they exiled this way to their hand and puts the rest into their graveyard \.$/,
];

export function joinEdhN1StruggleForSanity<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const run = pieces.slice(i, i + SHAPE.length);
    if (run.length === SHAPE.length && run.every((p, k) => SHAPE[k]!.test(norms(p.tokens)))) {
      out.push({ ...run[0]!, tokens: run.flatMap((p) => p.tokens) });
      i += SHAPE.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
