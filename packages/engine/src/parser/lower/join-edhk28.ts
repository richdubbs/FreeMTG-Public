/**
 * edh-k-28 sentence join (parser/lower/ability.ts#buildProgram): "Exile enchanted creature and all Auras attached to it. At the beginning of the next end step, return that card to the
 * battlefield under its owner's control. If you do, return the other cards exiled this way to the battlefield under their owners' control attached to that creature." (Flickerform; CR 400.7,
 * 303.4, 603.7, 608.2c): "that card" is the creature and "the other cards exiled this way" are its Auras, a split of one exiled group that a pronoun rider cannot say; the three
 * sentences are joined and one template reads them (eff.edhk28.flicker.creatureAndAuras). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^exile enchanted creature and all auras attached to it \.$/;
const SECOND = /^at the beginning of the next end step , return that card to the battlefield under its owner 's control \.$/;
const THIRD = /^if you do , return the other cards exiled this way to the battlefield under their owners' control attached to that creature \.$/;

export function joinEdhK28<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    const b = pieces[i + 2];
    if (a !== undefined && b !== undefined && FIRST.test(norms(p.tokens)) && SECOND.test(norms(a.tokens)) && THIRD.test(norms(b.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens, ...b.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
