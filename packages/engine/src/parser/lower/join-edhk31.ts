/**
 * edhk31 sentence join (parser/lower/ability.ts#buildProgram): "Secretly choose a number between 1 and 5 that hasn't been chosen. If you do, an opponent guesses which number you chose, then you
 * reveal the number you chose. If they guessed wrong, they lose life equal to the number they guessed and you draw a card. If they guessed right, sacrifice this enchantment." (The Toymaker's
 * Trap; CR 607.2d, 608.2d, 119.3, 701.21a) is one instruction chain: the four sentences are joined, so one template reads them (eff.edhk31.secretNumberGuess). Joined only for exactly this shape,
 * else the sentences stay as they are. (Compared without spaces: how "hasn't" is cut into words is the tokenizer's business.)
 */
import type { Tok } from '../holes/tok';

const flat = (t: readonly Tok[]): string => t.map((x) => x.norm).join('').replace(/\s+/g, '');
const WANT = [
  "secretlychooseanumberbetween1and5thathasn'tbeenchosen.",
  'ifyoudo,anopponentguesseswhichnumberyouchose,thenyourevealthenumberyouchose.',
  'iftheyguessedwrong,theyloselifeequaltothenumbertheyguessedandyoudrawacard.',
  'iftheyguessedright,sacrifice~.',
].map((x) => x.replace(/\s+/g, ''));

export function joinEdhK31<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const rest = pieces.slice(i, i + WANT.length);
    if (rest.length === WANT.length && rest.every((x, k) => flat(x.tokens).replace(/hasn'?t|hasnt|hasn't/g, "hasn't") === WANT[k])) {
      out.push({ ...p, tokens: rest.flatMap((x) => x.tokens) });
      i += WANT.length - 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
