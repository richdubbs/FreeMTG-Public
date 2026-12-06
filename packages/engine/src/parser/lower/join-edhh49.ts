/**
 * edh-h-49 sentence join (parser/lower/ability.ts#buildProgram; Gimli, Mournful Avenger; CR 603.12, 608.2c): "put a +1/+1 counter on ~. When this ability resolves for the third time this
 * turn, ~ fights up to one target creature you don't control." The second sentence is a reflexive trigger of the ability's own resolution, not of what the first sentence did, so the
 * two are joined and one template reads both (eff.edhh49.putCounterOnSelf.whenResolvesThirdTime.selfFights). Any other sentences are left as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhH49<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const next = pieces[i + 1];
    const first = norms(p.tokens);
    if (next !== undefined && /^put (a|an) \S+ counter on ~ \.$/.test(first) && norms(next.tokens).startsWith('when this ability resolves for the third time this turn , ')) {
      out.push({ ...p, tokens: [...p.tokens, ...next.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
