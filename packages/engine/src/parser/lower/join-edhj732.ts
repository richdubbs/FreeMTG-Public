/**
 * edh-j-732 sentence join (parser/lower/ability.ts#buildProgram): "Each player may tap any number of untapped white creatures they control. For each creature tapped this way, that player
 * chooses up to two Plains. Then destroy all Plains that weren't chosen this way by any player." (Raiding Party) is one instruction (CR 608.2c, 608.2d, 101.4): what each player chooses
 * in the second sentence is sized by what that player tapped in the first, and the third destroys what no player chose. The three are joined so one template reads them
 * (eff.edhj732.eachPlayer.tapAny.chooseTwoPerTapped.destroyUnchosen). Joined only for exactly this shape.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = 'each player may tap any number of untapped white creatures they control .';
const SECOND = 'for each creature tapped this way , that player chooses up to two plains .';
const THIRD = "then destroy all plains that weren't chosen this way by any player .";

export function joinEdhJ732<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const b = pieces[i + 1];
    const c = pieces[i + 2];
    if (b !== undefined && c !== undefined && norms(p.tokens) === FIRST && norms(b.tokens) === SECOND && norms(c.tokens) === THIRD) {
      out.push({ ...p, tokens: [...p.tokens, ...b.tokens, ...c.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
