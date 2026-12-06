/**
 * edh-j-304 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-304.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Kathril, Aspect Warper (CR 608.2c, 122.1b, 702.1): one counter per keyword that a creature card in your graveyard has, then +1/+1 counters for the counters put (eff.edhj304.keywordCounters.repeatForList.thenSelfCounters)
  [/(^|, |: )put a flying counter on any creature you control if a creature card in your graveyard has flying \.$/, /^repeat this process for first strike , double strike , deathtouch , hexproof , indestructible , lifelink , menace , reach , trample , and vigilance \.$/, /^then put a \+1\/\+1 counter on ~ for each counter put on a creature this way \.$/],
];

export function joinEdhJ304<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    // a condition in front of the first sentence would be read over the whole joined run, more than its own sentence (CR 608.2c): never joined then
    const shape = RUNS.find((r) => { if (/^(if|unless|otherwise) /.test(norms(pieces[i]!.tokens))) return false; const run = pieces.slice(i, i + r.length); return run.length === r.length && run.every((p, k) => r[k]!.test(norms(p.tokens))) && !/(^| )(if|unless|as long as) .*, put a flying counter/.test(norms(run[0]!.tokens)); });
    if (shape !== undefined) {
      out.push({ ...pieces[i]!, tokens: pieces.slice(i, i + shape.length).flatMap((p) => p.tokens) });
      i += shape.length - 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
