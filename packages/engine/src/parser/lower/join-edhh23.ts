/**
 * edh-h-23 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-h-23.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Shadowbane (CR 615.1, 615.5, 615.8): the prevention shield and its additional instruction (eff.edhh23.nextSourceOfChoice.youAndCreatures.prevent.colorSource.gainLife)
  [/(^|: )the next time a source of your choice would deal damage to you and\/or creatures you control [^.,]* , prevent that damage \.$/, /^if damage from an? \S+ source is prevented this way , you gain that much life \.$/],
];

export function joinEdhH23<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    // a condition in front of the first sentence would be read over the whole joined run, more than its own sentence (CR 608.2c): never joined then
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
