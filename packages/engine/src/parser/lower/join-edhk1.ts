/**
 * edh-k-1 sentence joins (parser/lower/ability.ts#buildProgram; CR 608.2c): an instruction and the "Otherwise, ..." sentence that says what happens when its condition fails are one
 * instruction, so the first sentence is joined with its exact next one and one template reads both. Only the pairs listed here; any other sentences are left as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (tokens: readonly Tok[]): string => tokens.map((t) => t.norm).join(' ');

/** [start of the first sentence, start of the second sentence]. */
const PAIRS: readonly (readonly [string, string])[] = [
  ['if that card has the chosen name , that player puts it into their hand .', 'otherwise , they put it into their graveyard and ~ deals '],
];

export function joinEdhK1<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    if (next !== undefined) {
      const first = norms(p.tokens);
      const second = norms(next.tokens);
      if (first.endsWith(' .') && !first.slice(0, -2).includes(' . ') && PAIRS.some(([a, b]) => first.startsWith(a) && second.startsWith(b))) {
        out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
        i++;
        continue;
      }
    }
    out.push(p);
  }
  return out;
}
