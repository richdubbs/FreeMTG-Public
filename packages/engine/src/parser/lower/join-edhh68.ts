/**
 * edh-h-68 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one ability, read by one template of zz-cloud/edh-h-68.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // The Fourth Doctor (CR 305.1, 601.3, 603.12): the permission and its "When you do, ..." (sta.edhh68.onceTop.playHistoricLandOrCast.whenYouDo)
  [/^once each turn , you may play a historic land or cast a historic spell from the top of your library \.$/, /^when you do , [^.]+ \.$/],
];

export function joinEdhH68<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
