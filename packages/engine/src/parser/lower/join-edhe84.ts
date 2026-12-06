/**
 * edh-e-84 sentence join (parser/lower/ability.ts#buildProgram; Pristine Skywise; CR 608.2c, 702.16): "Untap this creature. It gains protection from the color of your choice until end of turn."
 * In a trigger of a spell cast, "it" has two compatible antecedents (the creature and the spell, design 6.4), but the sentence right before names the creature alone and "it" refers
 * to the object the previous instruction acted on (CR 608.2c). Only this exact pair: the "it" of the second sentence is read as the creature of the first ("untap ~. ~ gains ...").
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhE84<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    const self = p.tokens.find((t) => t.kind === 'SELF');
    if (a !== undefined && self !== undefined && /^untap ~ \.$/.test(norms(p.tokens)) && /^it gains protection from the color of your choice until end of turn \.$/.test(norms(a.tokens))) {
      const first = a.tokens[0]!;
      out.push(p, { ...a, tokens: [{ ...self, start: first.start, end: first.end }, ...a.tokens.slice(1)] });
      i += 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
