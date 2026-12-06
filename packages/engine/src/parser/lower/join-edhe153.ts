/**
 * edh-e-153 sentence joins (parser/lower/ability.ts#buildProgram; group E, round edh-e-153). A join only puts two sentences of one exact shape together so that one template
 * reads both; every other sentence is left as it is.
 *
 * Seeds of Innocence (CR 701.8a, 608.2c, 608.2h, 202.3): "Destroy all artifacts. They can't be regenerated." is joined to "The controller of each of those artifacts gains life equal to its mana
 * value." (eff.edhe153.destroyAllArtifacts.noRegen.controllerGainsManaValue names the destroy step's result and counts each artifact's mana value as it last existed).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhE153<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const rider = pieces[i + 1];
    const last = pieces[i + 2];
    if (rider !== undefined && last !== undefined && norms(p.tokens) === 'destroy all artifacts .' && norms(rider.tokens) === "they can't be regenerated ."
      && norms(last.tokens) === 'the controller of each of those artifacts gains life equal to its mana value .') {
      out.push({ ...p, tokens: [...p.tokens, ...rider.tokens, ...last.tokens] });
      i += 2;
      continue;
    }
    // Read the Runes (CR 121.1, 118.12, 608.2c): "Draw X cards. For each card drawn this way, discard a card unless you sacrifice a permanent." is one choice per card drawn (the join lets the
    // template build a `repeat` of the payment: one sacrifice-or-discard per card, never one payment for all of them)
    const w = norms(p.tokens);
    if (rider !== undefined && w.startsWith('draw ') && w.endsWith(' cards .') && !w.slice(0, -2).includes(' . ') && norms(rider.tokens) === 'for each card drawn this way , discard a card unless you sacrifice a permanent .') {
      out.push({ ...p, tokens: [...p.tokens, ...rider.tokens] });
      i++;
      continue;
    }
    out.push(p);
  }
  return out;
}
