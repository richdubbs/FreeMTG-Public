/**
 * edh-j-727 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-727.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // CR 113.6n, 400.7 (Arcane Savant): the copy of a card exiled with cards of the same name and the cast of that copy (eff.edhj727.copyCast)
  [/^copy a card you exiled with cards named .* \.$/, /^you may cast the copy without paying its mana cost \.$/],
  // CR 113.6n, 707.9 (Volatile Chimera): the random choice and the copy it becomes (eff.edhj727.becomeCopy)
  [/^choose a card at random you exiled with cards named .* \.$/, /^~ becomes a copy of that card , except it has this ability \.$/],
];

export function joinEdhJ727<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const shape = RUNS.find((r) => { const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))); });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
