/**
 * edhk17 sentence join (parser/lower/ability.ts#buildProgram): "Choose X target attacking creatures. For each of those creatures, its controller may pay {1} or {2}. If that player doesn't,
 * destroy that creature at end of combat. If that player pays only {1}, prevent all combat damage that would be dealt to and dealt by that creature this combat." (Winter's Chill; CR 115.1,
 * 601.2c, 608.2c, 118.12) is one instruction: the three sentences after the first act on the targets it only announced, and each tells what happens to the creature by what its controller paid.
 * The four sentences are joined, so one template reads them (eff.edhk17.chooseTargets.controllerMayPayOneOrTwo). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^choose .+ target .+ \.$/;
const SECOND = 'for each of those creatures , its controller may pay {1} or {2} .';
const THIRD = "if that player doesn't , destroy that creature at end of combat .";
const FOURTH = 'if that player pays only {1} , prevent all combat damage that would be dealt to and dealt by that creature this combat .';

export function joinEdhK17<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    const b = pieces[i + 2];
    const c = pieces[i + 3];
    if (a !== undefined && b !== undefined && c !== undefined && FIRST.test(norms(p.tokens)) && norms(a.tokens) === SECOND && norms(b.tokens) === THIRD && norms(c.tokens) === FOURTH) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens, ...b.tokens, ...c.tokens] });
      i += 3;
      continue;
    }
    out.push(p);
  }
  return out;
}
