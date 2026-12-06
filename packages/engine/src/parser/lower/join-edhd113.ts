/**
 * edh-d-113 sentence join (parser/lower/ability.ts#buildProgram; CR 701.23a, 701.20a, 118.9, 608.2c; Verdant Mastery): "Search your library for up to four basic land cards and reveal
 * them. Put one of them onto the battlefield tapped under an opponent's control if the {3}{G} cost was paid. Put two of them onto the battlefield tapped under your control and the rest
 * into your hand. Then shuffle." is one instruction: every later sentence divides the cards the first one found, so the sentences are joined and one template reads them
 * (eff.edhd113.search.giftIfPaid.twoTapped.restHand). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const SHAPE: readonly RegExp[] = [
  /^search your library for up to [a-z0-9]+ [a-z ]+ cards and reveal them \.$/,
  /^put one of them onto the battlefield tapped under an opponent 's control if the (\{[0-9a-z/]+\} )+cost was paid \.$/,
  /^put two of them onto the battlefield tapped under your control and the rest into your hand \.( then shuffle \.)?$/,
];
const SHUFFLE = /^then shuffle \.$/;

export function joinEdhD113<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const run = pieces.slice(i, i + SHAPE.length);
    if (run.length === SHAPE.length && run.every((p, k) => SHAPE[k]!.test(norms(p.tokens)))) {
      const shuffled = / then shuffle \.$/.test(norms(run[2]!.tokens));
      const tail = !shuffled && pieces[i + SHAPE.length] !== undefined && SHUFFLE.test(norms(pieces[i + SHAPE.length]!.tokens)) ? [pieces[i + SHAPE.length]!] : [];
      if (shuffled || tail.length === 1) {
        out.push({ ...run[0]!, tokens: [...run, ...tail].flatMap((p) => p.tokens) });
        i += SHAPE.length - 1 + tail.length;
        continue;
      }
    }
    out.push(pieces[i]!);
  }
  return out;
}
