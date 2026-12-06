/**
 * edhj742 sentence join (parser/lower/ability.ts#buildProgram): "You may create a copy of the card with the noted name. You may cast the copy without paying its mana cost." (Magar of the
 * Magic Strings; CR 707.12, 201.3, 607.2d, 118.9) is one instruction: the copy is made and may be cast as it is made. The two sentences are joined, so one template reads them
 * (eff.edhj742.mayCreateCopyNoted.mayCastFree). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = 'you may create a copy of the card with the noted name .';
const SECOND = /^you may cast the copy without paying its mana cost( \.)?$/; // inside quotes (Magar) Oracle prints no period

export function joinEdhJ742<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    if (a !== undefined && norms(p.tokens) === FIRST && SECOND.test(norms(a.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
      i += 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
