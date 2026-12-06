/**
 * edh-j-603 sentence join (parser/lower/ability.ts#buildProgram). One exact run of sentences that is one instruction, read by one template of zz-cloud/edh-j-603.json
 * (eff.edhj603.cast.costsLessThisWay, CR 601.2f; Uvilda, Dean of Perfection: "You may cast it. It costs {4} less to cast this way."); any other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhJ603<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const a = pieces[i], b = pieces[i + 1];
    // a condition in front of the first sentence would be read over the whole joined run, more than its own sentence (CR 608.2c): never joined then
    if (a !== undefined && b !== undefined && /^(?:(?:.* , )?you may cast (?:it|that card|that spell|them) \.)$/.test(norms(a.tokens)) && !/^(?:if|unless|otherwise) /.test(norms(a.tokens)) && /^(?:it|they) costs? \{[^}]+\}(?:\{[^}]+\})* less to cast this way \.$/.test(norms(b.tokens))) {
      out.push({ ...a, tokens: [...a.tokens, ...b.tokens] });
      i += 1;
      continue;
    }
    out.push(pieces[i]!);
  }
  return out;
}
