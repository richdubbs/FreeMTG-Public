/**
 * edh-h-6 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-h-6.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Thought Hemorrhage (CR 701.20a, 120.3, 701.23a, 608.2c): the reveal, the damage counted over the revealed cards and the search of that player's zones ("that player" and
  // "revealed this way" read the reveal; eff.edhh6.revealHand.damagePerChosenName.searchZones.exile)
  [/^target (opponent|player) reveals their hand \.$/, /^~ deals \S+ damage to that player for each card with the chosen name revealed this way \.$/, /^search that player 's graveyard , hand , and library for all cards with that name and exile them \.$/],
];

export function joinEdhH6<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
