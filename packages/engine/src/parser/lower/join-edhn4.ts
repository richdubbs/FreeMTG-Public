/**
 * edhn4 sentence join (parser/lower/ability.ts#buildProgram): "Each player chooses a land they control of each basic land type. Return those lands to their owners' hands." (CR 205.3i, 608.2d,
 * 400.3): the second sentence returns exactly the lands the first one has each player choose (no other sentence's "those lands" is meant), which a rider cannot say; the two sentences are joined
 * and one template reads them (eff.edhn4.eachPlayer.returnLandOfEachBasicType). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^each player chooses a land they control of each basic land type \.$/;
const SECOND = /^return those lands to their owners' hands \.$/;

export function joinEdhN4LandsReturn<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
