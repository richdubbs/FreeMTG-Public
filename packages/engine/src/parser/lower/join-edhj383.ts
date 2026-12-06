/**
 * edh-j-383 sentence join (parser/lower/ability.ts#buildProgram). Joins the one exact run of two sentences that is one instruction, read by the template of
 * zz-cloud/edh-j-383.json; any other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Infectious Rage (CR 608.2d, 303.4a, 303.4f): the creature the game picks and the return attached to it (eff.edhj383.chooseAtRandom.thisAuraCanEnchant.returnAttached)
  [/(^|, )choose an? [^.]+ at random ~ can enchant \.$/, /^return ~ to the battlefield attached to that creature \.$/],
];

export function joinEdhJ383<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const shape = RUNS.find((r) => {
      const run = pieces.slice(i, i + r.length);
      return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens)));
    });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
