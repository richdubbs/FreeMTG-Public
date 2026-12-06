/**
 * edh-f-40 sentence join (parser/lower/ability.ts#buildProgram; Wake to Slaughter; CR 608.2c, 115.1): "An opponent chooses one of them. Return that card to your hand. Return the
 * other to the battlefield under your control. It gains haste. Exile it at the beginning of the next end step.": "it" is the other card (the one returned to the battlefield), which
 * the sentences only say together, so the five are joined and one template reads them (eff.edhf40.opponentChoosesOne.thatToHand.otherToBattlefield.hasteExile). Only this exact text.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const TAIL = ['return that card to your hand .', 'return the other to the battlefield under your control .', 'it gains haste .', 'exile it at the beginning of the next end step .'];

export function joinEdhF40<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    if (norms(p.tokens) === 'an opponent chooses one of them .' && TAIL.every((t, k) => pieces[i + 1 + k] !== undefined && norms(pieces[i + 1 + k]!.tokens) === t)) {
      out.push({ ...p, tokens: [...p.tokens, ...TAIL.flatMap((_, k) => pieces[i + 1 + k]!.tokens)] });
      i += TAIL.length;
      continue;
    }
    // (Lodestone Bauble) "Put ... from a player's graveyard on top of their library in any order." + "That player draws a card at the beginning of the next turn's upkeep.": "that
    // player" is the one whose graveyard it is, which the first sentence alone says (eff.edhf40.putOnTop.theirLibrary.anyOrder.thatPlayerDrawsNextUpkeep)
    const b = pieces[i + 1];
    if (b !== undefined && norms(p.tokens).startsWith('put ') && norms(p.tokens).endsWith(" from a player 's graveyard on top of their library in any order .") && norms(b.tokens) === "that player draws a card at the beginning of the next turn 's upkeep .") {
      out.push({ ...p, tokens: [...p.tokens, ...b.tokens] });
      i++;
      continue;
    }
    // (Deliver Unto Evil) "If C, return those cards to your hand." + "Otherwise, an opponent chooses two of them." + "Leave the chosen cards in your graveyard and put the rest into
    // your hand.": the "otherwise" branch is two sentences about the same cards (eff.edhf40.ifCond.returnThose.otherwiseOpponentChoosesTwo.restToHand)
    const [o1, o2] = [pieces[i + 1], pieces[i + 2]];
    if (o1 !== undefined && o2 !== undefined && norms(p.tokens).startsWith('if ') && norms(p.tokens).endsWith(' , return those cards to your hand .') && norms(o1.tokens) === 'otherwise , an opponent chooses two of them .'
      && norms(o2.tokens) === 'leave the chosen cards in your graveyard and put the rest into your hand .') {
      out.push({ ...p, tokens: [...p.tokens, ...o1.tokens, ...o2.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
