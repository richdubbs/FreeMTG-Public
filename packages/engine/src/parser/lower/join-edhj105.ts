/**
 * edh-j-105 sentence join (parser/lower/ability.ts#buildProgram): "Create a 1/1 white Cat creature token with lifelink, a 1/1 white Bird creature token with flying, and a 2/4 white
 * Ox creature token. For each of those tokens, you may put an Aura card from your hand and/or graveyard onto the battlefield attached to it." (Liberated Livestock; CR 608.2c,
 * 303.4f): the second sentence names the tokens the first one creates, which a rider cannot say; the two sentences are joined and one template reads them
 * (eff.edhj105.createThreeTokens.auraEach). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^create .+ token.* , .+ token.* , and .+ token.* \.$/;
const SECOND = /^for each of those tokens , you may put an aura card from your hand and\/or graveyard onto the battlefield attached to it \.$/;

export function joinEdhJ105<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    if (a !== undefined && FIRST.test(norms(p.tokens)) && SECOND.test(norms(a.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
