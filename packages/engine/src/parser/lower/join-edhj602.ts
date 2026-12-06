/**
 * edh-j-602 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-602.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // CR 603.7, 506.4, 120.3 (Gaze of Pain): the delayed trigger's "you may choose to have it deal damage" and the "If you do" that follows it are one delayed ability (eff.edhj602.untilEot.whenUnblocked.mayChooseDealPower.noCombatDamage)
  [/^until end of turn , whenever .* attacks and isn't blocked , you may choose to have it deal damage equal to its power to .* \.$/, /^if you do , it assigns no combat damage this turn \.$/],
];

export function joinEdhJ602<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
