/**
 * edh-m-9 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-m-9.json; any other
 * sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // CR 115.1, 614.1a, 615.1a (Silhouette): the choice of a creature and the prevention that names it are one instruction (eff.edhm9.choose.preventDamageFromSpellsTargetingIt)
  [/^choose target (?:[a-z]+ )?creature(?: you control| an opponent controls)? \.$/, /^if a spell or ability that targets that creature would cause a source to deal damage to that creature (?:this turn|until end of turn) , prevent that damage \.$/],
];

export function joinEdhM9<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
