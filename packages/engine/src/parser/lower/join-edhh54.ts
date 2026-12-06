/**
 * edh-h-54 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-h-54.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Necrotic Plague (CR 603.3d, 601.2c, 303.4f): the target its controller chooses and the return attached to it (eff.edhh54.itsControllerChoosesTargetCreature.opponentControls.returnSelfAttached)
  [/(^|, )its controller chooses target creature one of their opponents controls \.$/, /^return ~ from its owner 's graveyard to the battlefield attached to (?:that creature|it) \.$/],
];

export function joinEdhH54<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    // a condition in front of the first sentence ("If you control an artifact, ...") would be read over the whole joined run, more than its own sentence (CR 608.2c): never joined then (review)
    const shape = RUNS.find((r) => { if (/^(if|unless|otherwise) /.test(norms(pieces[i]!.tokens))) return false; const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))) && !norms(run[0]!.tokens).slice(0, -2).includes(' . '); });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
