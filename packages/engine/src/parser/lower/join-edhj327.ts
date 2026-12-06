/**
 * edh-j-327 sentence join (parser/lower/ability.ts#buildProgram): "Choose creatures you control one at a time until each creature you control has been chosen. Each of those creatures gets
 * +1/+1 until end of turn for each creature chosen before it." (Starlight Spectacular) is one instruction (CR 608.2d): the second sentence gives each creature the bonus its place in the
 * order the first made. The two are joined so one template reads them (eff.edhj327.chooseOneAtATime.pumpPerChosenBefore). Joined only for exactly this shape, and only when the group named
 * the second time is the one named the first time.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const FIRST = /^choose creatures ([a-z ]+) one at a time until each creature (\1) has been chosen \.$/;
const SECOND = /^each of those creatures gets \S+ until end of turn for each creature chosen before it \.$/;

/**
 * edh-j-327 (CR 608.2c, 701.3a; Helm of Kaldra): "If you control Equipment named ~, Sword of Kaldra, and Shield of Kaldra, create Kaldra, a legendary 4/4 colorless Avatar creature token. Attach
 * those Equipment to it.": "those Equipment" are the three the condition named, "it" the token: one instruction, read together (eff.edhj327.ifControlNamedEquipment.createAttach).
 */
const IF_EQUIPMENT = /^if you control equipment named .+ , .+ , and .+ , create .+ token \.$/;
const ATTACH_THOSE = /^attach those equipment to it \.$/;

export function joinEdhJ327<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    if (a !== undefined && ((FIRST.test(norms(p.tokens)) && SECOND.test(norms(a.tokens))) || (IF_EQUIPMENT.test(norms(p.tokens)) && ATTACH_THOSE.test(norms(a.tokens))))) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
      i += 1;
      continue;
    }
    out.push(p);
  }
  return out;
}
