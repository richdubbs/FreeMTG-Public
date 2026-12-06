/**
 * edh-e-60 sentence joins (parser/lower/ability.ts#buildProgram). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 *
 * `chooseFourKeywordsGain` (CR 608.2d, 607.2d, 611.2c; Gabriel Angelfire): "Choose flying, first strike, trample, or rampage 3. ~ gains that ability until your next upkeep.": the keyword
 * chosen among four as the ability resolves, then the grant of "that ability" to the object itself (eff.edhe60.choose4.selfGain.thatAbility; the three-keyword group form is joined by
 * lower/ability.ts#joinChooseKeywordGain).
 *
 * `groupPumpThenOtherCreatures` (CR 611.2a, 613.4c, 608.2c; In Oketra's Name): "Zombies you control get +2/+1 until end of turn. Other creatures you control get +1/+1 until end of turn.":
 * the second "other" is the creatures the first group leaves out, which only the first sentence names (eff.edhe60.pump.group.thenOtherCreatures).
 *
 * `damageUnlessPaysThenLess` (CR 118.12, 120.3, 608.2c; Rhystic Lightning): "~ deals 4 damage to any target unless that permanent's controller or that player pays {2}. If they do, ~ deals
 * 2 damage to the permanent or player.": "they" and "the permanent or player" are the target and its payer, which only the first sentence names (eff.edhe60.damage.unlessPays.thenLess).
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const CHOOSE_FOUR = /^choose [^,.]+ , [^,.]+ , [^,.]+ , or [^,.]+ \.$/;
const GAINS_THAT = /^~ gains that ability (until end of turn|until your next upkeep) \.$/;
const GROUP_PUMP = /^[^,.]+ you control get \S+ until end of turn \.$/;
const OTHER_PUMP = /^other creatures you control get \S+ until end of turn \.$/;
const DAMAGE_UNLESS = /^~ deals \S+ damage to any target unless that permanent 's controller or that player pays \S+ \.$/;
const IF_THEY_DO = /^if they do , ~ deals \S+ damage to the permanent or player \.$/;

export function joinEdhE60<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    const first = norms(p.tokens);
    if (a !== undefined) {
      const second = norms(a.tokens);
      // (the second sentence's "other" is marked as the group the first sentence leaves out, so the sentence is read only by its template: alone, "other" would mean "other than ~", CR 109.2, design 6.4)
      if (GROUP_PUMP.test(first) && OTHER_PUMP.test(second)) {
        out.push({ ...p, tokens: [...p.tokens, ...a.tokens.map((x, k) => (k === 0 ? { ...x, norm: 'other-group' } : x))] });
        i++;
        continue;
      }
      if ((CHOOSE_FOUR.test(first) && GAINS_THAT.test(second)) || (DAMAGE_UNLESS.test(first) && IF_THEY_DO.test(second))) {
        out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
        i++;
        continue;
      }
    }
    out.push(p);
  }
  return out;
}
