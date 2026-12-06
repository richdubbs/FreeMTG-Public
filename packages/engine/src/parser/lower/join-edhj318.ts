/**
 * edh-j-318 sentence join (parser/lower/ability.ts#buildProgram): "Target opponent reveals their hand. You choose an artifact or creature card from it, then choose an artifact or
 * creature card from their graveyard. Exile the chosen cards." is one instruction (CR 701.20a, 608.2c, 608.2d): the choice from the hand and the choice from the graveyard of the same
 * player together are "the chosen cards". The three sentences are joined, so one template reads them (eff.edhj318.hand.graveyard.choose.exile). Only exactly this run, else the
 * sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  [/^target (opponent|player) reveals their hand \.$/, /^you choose an? .+ card from it , then choose an? .+ card from their graveyard \.$/, /^exile the chosen cards \.$/],
];

export function joinEdhJ318<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
