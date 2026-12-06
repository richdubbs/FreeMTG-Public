/**
 * edhk22 sentence join (parser/lower/ability.ts#buildProgram): "Then that player copies each instant or sorcery card exiled with this enchantment. For each copy, the player may cast the
 * copy without paying its mana cost." (Eye of the Storm; CR 707.12, 601.2, 118.9) is one instruction: the player copies the cards and may cast each copy. The two sentences are joined, so one
 * template reads them (eff.edhk22.copyEachExiled.mayCastFree). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^then .+ copies each .+ exiled with ~ \.$/;
const SECOND = 'for each copy , the player may cast the copy without paying its mana cost .';

export function joinEdhK22<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    if (a !== undefined && FIRST.test(norms(p.tokens)) && norms(a.tokens) === SECOND) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
      i += 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
