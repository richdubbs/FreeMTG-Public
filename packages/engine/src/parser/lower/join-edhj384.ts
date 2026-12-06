/**
 * edh-j-384 sentence join (parser/lower/ability.ts#buildProgram): "Each player exiles the top card of their library. The player who exiled the card with the greatest mana value takes an extra turn
 * after this one. If two or more players' cards are tied for greatest, the tied players repeat this process until the tie is broken." (Timesifter) is one instruction (CR 701.20, 608.2c): the
 * second and third sentences speak of the exile of the first. The three are joined so one template reads them (eff.edhj384.eachPlayerExilesTop.greatestManaValue.extraTurn.repeatTies).
 * Joined only for exactly this shape.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^(at the beginning of [a-z ]+ , )?each player exiles the top card of their library \.$/;
const SECOND = /^the player who exiled the card with the greatest mana value takes an extra turn after this one \.$/;
const THIRD = /^if two or more players' cards are tied for greatest , the tied players repeat this process until the tie is broken \.$/;

export function joinEdhJ384<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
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
