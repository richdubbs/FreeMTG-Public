/**
 * edh-j-185 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-185.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // CR 608.2d, 400.3 (Dawnbreak Reclaimer): the two choices and the return of the two chosen cards are one instruction (eff.edhj185.chooseOppGraveyard.thenTheyChoose.mayReturnBoth)
  [/^choose an? .* in an opponent ?'s graveyard , then that player chooses an? .* in your graveyard \.$/, /^you may return those cards to the battlefield under their owners ?' control \.$/],
];

export function joinEdhJ185<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
