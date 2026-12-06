/**
 * edh-k-1101 sentence join (parser/lower/ability.ts#buildProgram): the four sentences of Camouflage's blocker rule ("This turn, instead of declaring blockers, each defending player chooses ...
 * Creatures those players control that can block additional creatures may likewise be put into additional piles. Assign each pile ... at random. Each creature in a pile that can block ...
 * does so.", CR 509.1) are one instruction: the later sentences only refer to the piles the first makes, so they are joined and one template reads them (eff.edhk1101.pileBlocks). Joined only
 * when all four are exactly these; any other sentences are left as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = 'this turn , instead of declaring blockers , each defending player chooses any number of creatures they control and divides them into a number of piles equal to the number of attacking creatures for whom that player is the defending player .';
const REST = [
  'creatures those players control that can block additional creatures may likewise be put into additional piles .',
  'assign each pile to a different one of those attacking creatures at random .',
  'each creature in a pile that can block the creature that pile is assigned to does so .',
];

export function joinEdhK1101<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const rest = pieces.slice(i + 1, i + 4);
    if (norms(p.tokens) === FIRST && rest.length === 3 && rest.every((r, k) => norms(r.tokens) === REST[k])) {
      out.push({ ...p, tokens: [...p.tokens, ...rest.flatMap((r) => r.tokens)] });
      i += 3;
      continue;
    }
    out.push(p);
  }
  return out;
}
