/**
 * edh-h-39 sentence joins (parser/lower/ability.ts#buildProgram). Each joins one exact run of sentences that is one instruction, read by one template of zz-cloud/edh-h-39.json; any
 * other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const RUNS: readonly (readonly RegExp[])[] = [
  // Reign of Terror (CR 608.2d, 701.8a, 701.19c, 119.3): the choice of one of two groups, no regeneration, and the life lost for the creatures of the chosen group that died
  // (eff.edhh39.instructionChoice.destroyAllOrAll.noRegen.loseLifeForEachDied): "they" and "this way" are of the one group destroyed, whichever it is
  [/(^|, |: )destroy all [a-z ,-]+ creatures or all [a-z ,-]+ creatures \.$/, /^they can't be regenerated \.$/, /^you lose [a-z0-9]+ life for each creature that died this way \.$/],
];

/**
 * Sphere of Annihilation (CR 608.2c, 400.7; eff.edhh39.exile.self.and.objs.and.objs): in "exile ~, all <objects> with mana value less than or equal to the number of void counters on
 * it, and all <objects> ... on it", "it" is the source named first. The parser sees the objects each filter compares as candidates for "it" too (design 6.4), so the one
 * pronoun after "counters on" in that exact sentence shape is read as the source itself.
 */
const SELF_COUNTERS = /^exile ~ , all [a-z ]+ with mana value less than or equal to the number of [a-z]+ counters on it , and all [a-z ]+ in graveyards with mana value less than or equal to the number of [a-z]+ counters on it \.$/;
function selfCounters<P extends { tokens: Tok[] }>(p: P): P {
  const t = p.tokens;
  if (!SELF_COUNTERS.test(norms(t))) return p;
  const self = t.find((x) => x.kind === 'SELF');
  if (self === undefined) return p;
  return { ...p, tokens: t.map((x, k) => (x.norm === 'it' && t[k - 1]?.norm === 'on' ? { ...self, start: x.start, end: x.end } : x)) };
}

export function joinEdhH39<P extends { tokens: Tok[] }>(pieces0: readonly P[]): P[] {
  const pieces = pieces0.map(selfCounters);
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    // a condition in front of the first sentence ("If you control an artifact, ...") would be read over the whole joined run, more than its own sentence (CR 608.2c): never joined then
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
