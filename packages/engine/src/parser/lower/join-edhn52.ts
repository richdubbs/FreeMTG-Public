/**
 * edhn52 sentence joins (parser/lower/ability.ts#buildProgram). A join only puts sentences of one exact shape together so that one template reads them; every other sentence is left as it is.
 *
 * Glyph of Reincarnation (CR 509.1h, 701.8a, 608.2c): "Destroy all creatures that were blocked by target Wall this turn. They can't be regenerated. For each creature that died this way, put a
 * creature card from the graveyard of the player who controlled that creature the last time it became blocked by that Wall onto the battlefield under its owner's control." is one unit
 * (eff.edhn52.destroyBlockedByTarget.noRegen.putFromBlockerGraveyard names the destroy step's result and reads who controlled each creature when it was last blocked).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhN52<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const rider = pieces[i + 1];
    const last = pieces[i + 2];
    if (rider !== undefined && last !== undefined && norms(p.tokens).startsWith('destroy all creatures that were blocked by target ') && !norms(p.tokens).slice(0, -2).includes(' . ')
      && norms(rider.tokens) === "they can't be regenerated ." && norms(last.tokens).startsWith('for each creature that died this way , put a creature card from the graveyard of the player who controlled ')) {
      out.push({ ...p, tokens: [...p.tokens, ...rider.tokens, ...last.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
