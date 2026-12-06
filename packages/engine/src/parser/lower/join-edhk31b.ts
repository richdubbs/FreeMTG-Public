/**
 * edhk31 sentence join (parser/lower/ability.ts#buildProgram): "Each player hides at least one item, then all players reveal them simultaneously. Each player loses life equal to the number of items
 * they revealed. The player who revealed the fewest items then loses half their life, rounded up. If two or more players are tied for fewest, each loses half their life, rounded up." (Goblin Game;
 * CR 608.2d, 101.4, 119.3, 119.1) is one instruction chain: the four sentences are joined, so one template reads them (eff.edhk31.goblinGame). Joined only for exactly this shape, else the sentences
 * stay as they are. (Compared without spaces.)
 */
import type { Tok } from '../holes/tok';

const flat = (t: readonly Tok[]): string => t.map((x) => x.norm).join('').replace(/\s+/g, '');
const WANT = [
  'eachplayerhidesatleastoneitem,thenallplayersrevealthemsimultaneously.',
  'eachplayerloseslifeequaltothenumberofitemstheyrevealed.',
  'theplayerwhorevealedthefewestitemsthenloseshalftheirlife,roundedup.',
  'iftwoormoreplayersaretiedforfewest,eachloseshalftheirlife,roundedup.',
];

export function joinEdhK31B<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const rest = pieces.slice(i, i + WANT.length);
    if (rest.length === WANT.length && rest.every((x, k) => flat(x.tokens) === WANT[k])) {
      out.push({ ...p, tokens: rest.flatMap((x) => x.tokens) });
      i += WANT.length - 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
