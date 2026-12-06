/**
 * edh-f-7 sentence joins (parser/lower/ability.ts#buildProgram). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 *
 * Coax from the Blind Eternities (CR 400.11b, 406.3, 608.2c): "You may reveal an Eldrazi card you own from outside the game or choose a face-up Eldrazi card you own in exile. Put that
 * card into your hand." ("that card" is the card of either half of the first sentence; eff.edhf7.mayFetchEldraziOutsideOrExile.toHand).
 *
 * Meticulous Excavation (CR 608.2c, 702.84a, 400.7): "Return target permanent you control to its owner's hand. If it has unearth, instead exile it, then return that card to its owner's
 * hand.": the second sentence replaces the first for a permanent with unearth (eff.edhf7.return.hand.ifUnearthExileThenReturn).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
/** [first sentence, second sentence] pairs that are one instruction (exact normalized words, or a pattern). */
const PAIRS: readonly (readonly [string | RegExp, string | RegExp])[] = [
  [/^return target .+ to its owner 's hand \.$/, "if it has unearth , instead exile it , then return that card to its owner 's hand ."],
  ['you may reveal an eldrazi card you own from outside the game or choose a face-up eldrazi card you own in exile .', 'put that card into your hand .'],
];
const is = (t: readonly Tok[], m: string | RegExp): boolean => (typeof m === 'string' ? norms(t) === m : m.test(norms(t)));

export function joinEdhF7<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    if (a !== undefined && PAIRS.some(([x, y]) => is(p.tokens, x) && is(a.tokens, y))) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
      i += 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
