/**
 * edhk21 sentence join (parser/lower/ability.ts#buildProgram): "You may have that opponent gain control of ~ until end of combat. If you do, choose a player or planeswalker that opponent is
 * attacking. ~ is attacking that player or planeswalker." (Tahngarth, First Mate; CR 508.4, 608.2c) is one instruction: the second sentence announces the choice the third acts on.
 * The three sentences are joined, so one template reads them (eff.edhk21.mayGiveControl.joinAttack). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = 'you may have that opponent gain control of ~ until end of combat .';
const SECOND = 'if you do , choose a player or planeswalker that opponent is attacking .';
const THIRD = '~ is attacking that player or planeswalker .';

export function joinEdhK21<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    const b = pieces[i + 2];
    if (a !== undefined && b !== undefined && norms(p.tokens) === FIRST && norms(a.tokens) === SECOND && norms(b.tokens) === THIRD) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens, ...b.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
