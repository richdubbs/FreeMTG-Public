/**
 * edh-j-409 sentence join (parser/lower/ability.ts#buildProgram): joins the two sentences of "Choose target player and any number of target attacking creatures their opponents control. Those
 * creatures are now attacking that player." into one instruction (template eff.edhj409.redirectAttack.chosenPlayerAndAttackers), for exactly this shape; any other sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = 'choose target player and any number of target attacking creatures their opponents control .';
const SECOND = 'those creatures are now attacking that player .';

export function joinEdhJ409<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const a = pieces[i];
    const b = pieces[i + 1];
    if (a !== undefined && b !== undefined && norms(a.tokens) === FIRST && norms(b.tokens) === SECOND) {
      out.push({ ...a, tokens: [...a.tokens, ...b.tokens] });
      i += 1;
      continue;
    }
    out.push(a!);
  }
  return out;
}
