/**
 * edh-j-363 sentence join (parser/lower/ability.ts#sequence): "For each opponent, choose up to one target creature they control with a rejection counter on it. That creature's owner puts it
 * on their choice of the top or bottom of their library." is one instruction (CR 115.1, 601.2c, 608.2c, 401.4): the second sentence acts on the targets the first only announced, so the
 * two are joined and one template reads them (eff.edhj363.eachOpp.chooseTarget.ownerEnd). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^for each opponent , choose up to one target [a-z ]+ (?:they|that player) controls? (?:with an? [a-z+\/-]+ counter on it )?\.$/;
const SECOND = /^that creature 's owner puts it on their choice of the top or bottom of their library \.$/;

export function joinEdhJ363<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    if (a !== undefined && FIRST.test(norms(p.tokens)) && SECOND.test(norms(a.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
      i += 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
