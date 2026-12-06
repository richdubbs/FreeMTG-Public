/**
 * edh-j-617: sentence join (CR 608.2d, 701.20a, 202.3; Stronghold Gambit): the three sentences of one procedure, read by one template
 * (eff.edhj617.eachPlayer.revealsChosenHandCard.lowestCreaturePutsOntoBattlefield):
 *  "Each player chooses a card in their hand." + "Then each player reveals their chosen card." + "The owner of each creature card revealed this way with the lowest mana value puts it onto the battlefield."
 * Any other sentences are left as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^(?:(?:when|whenever|at) [^,]* , )?each player chooses a card in their hand \.$/;
const SECOND = /^then each player reveals their chosen card \.$/;
const THIRD = /^the owner of each creature card revealed this way with the lowest mana value puts it onto the battlefield \.$/;

export function joinEdhJ617<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const b = pieces[i + 1];
    const c = pieces[i + 2];
    if (b !== undefined && c !== undefined && FIRST.test(norms(p.tokens)) && SECOND.test(norms(b.tokens)) && THIRD.test(norms(c.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...b.tokens, ...c.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
