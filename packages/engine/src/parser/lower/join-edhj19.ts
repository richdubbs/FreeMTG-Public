/**
 * edh-j-19 sentence joins (parser/lower/ability.ts#buildProgram): a sentence that names "that turn" is read together with the extra turn the sentence before it takes, so one template reads
 * both and "that turn" can only be the extra turn (CR 500.7, 611.2a): "Take an extra turn after this one. During that turn, damage can't be prevented." (eff.edhj19.extraTurn.damageUnpreventable).
 * Joined only for this exact pair; any other sentences are left as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm.toLowerCase()).join(' ');

export function joinEdhJ19<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    if (next !== undefined && norms(p.tokens).endsWith('take an extra turn after this one .') && norms(next.tokens) === "during that turn , damage can't be prevented .") {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
