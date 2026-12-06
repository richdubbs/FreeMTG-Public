/**
 * edh-k-33 sentence join (parser/lower/ability.ts#buildProgram): "you may pay {2}{R} any number of times. When you pay this cost one or more times, put that many +1/+1 counters on this creature,
 * then exile up to that many target instant and/or sorcery cards with mana value 3 or less from your graveyard and copy them. You may cast any number of the copies without paying their mana
 * costs." (Bloodthirsty Adversary; CR 118.12, 603.12, 608.2c, 707.12): "that many" counts the payments, "them" are the targets the reflexive trigger exiles and "the copies" are their copies, a split
 * a pronoun rider cannot say. The three sentences are joined and one template reads them (eff.edhk33.payAnyTimes.counters.exileCopyCast). Joined only for exactly this shape.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^you may pay (\{[^ ]+\} )+any number of times \.$/;
const SECOND = /^when you pay this cost one or more times , put that many \+1\/\+1 counters on ~ , then exile up to that many target instant and\/or sorcery cards with mana value 3 or less from your graveyard and copy them \.$/;
const THIRD = /^you may cast any number of the copies without paying their mana costs \.$/;

export function joinEdhK33<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
