/**
 * edh-e-87 sentence joins (parser/lower/ability.ts#buildProgram). Each joins sentences that are one instruction only for exactly the shape it names, else the sentences stay as they are.
 *
 * `eachPermanentTypeLoseLife` (CR 205.2a, 608.2d, 119.3, 608.2c; Revival Experiment): "For each permanent type, return up to one card of that type from your graveyard to the battlefield. You lose 3
 * life for each card returned this way.": the second sentence counts the cards the first one returned to the battlefield (eff.edhe87.eachPermanentType.return.graveyard.battlefield.loseLife).
 *
 * `chooseMvThenReturn` (CR 608.2d, 202.3; Gruesome Menagerie): "Choose a creature card with mana value 1 in your graveyard, then do the same for creature cards with mana value 2 and 3. Return those cards to the
 * battlefield.": the two sentences are one instruction ("those cards" are the three cards chosen; eff.edhe87.choose.creatureMv1.then2and3.returnThose).
 *
 * `lookPutOneRestGraveyardGain` (CR 701.20e, 404.1, 608.2c, 608.2h; Discerning Taste): "Look at the top four cards of your library. Put one of them into your hand and the rest into your graveyard. You gain life
 * equal to the greatest power among creature cards put into your graveyard this way.": the three sentences are one instruction (the last counts the cards the second put into the graveyard).
 *
 * `revealChooseTwoGraveyardRestTop` (CR 701.20a, 701.20e, 608.2d, 401.4; Bamboozle): "Target player reveals the top four cards of their library. You choose two of those cards and put them into that
 * player's graveyard. Put the rest on top of their library in any order.": the three sentences are one instruction on the cards revealed.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const EACH_PERMANENT_TYPE = 'for each permanent type , return up to one card of that type from your graveyard to the battlefield .';
const MENAGERIE = 'choose a creature card with mana value 1 in your graveyard , then do the same for creature cards with mana value 2 and 3 .';
const MENAGERIE_RETURN = 'return those cards to the battlefield .';
const DT_LOOK = /^look at the top \S+ cards of your library \.$/;
const DT_PUT = 'put one of them into your hand and the rest into your graveyard .';
const DT_GAIN = 'you gain life equal to the greatest power among creature cards put into your graveyard this way .';
const BAM_REVEAL = /^target (player|opponent) reveals the top \S+ cards of their library \.$/;
const BAM_CHOOSE = "you choose two of those cards and put them into that player 's graveyard .";
const BAM_REST = 'put the rest on top of their library in any order .';
const LOSE_PER_RETURNED = /^you lose \S+ life for each card returned this way \.$/;

export function joinEdhE87<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const a = pieces[i + 1];
    if (a !== undefined && norms(p.tokens) === EACH_PERMANENT_TYPE && LOSE_PER_RETURNED.test(norms(a.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
      i++;
      continue;
    }
    if (a !== undefined && norms(p.tokens) === MENAGERIE && norms(a.tokens) === MENAGERIE_RETURN) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens] });
      i++;
      continue;
    }
    const b = pieces[i + 2];
    if (a !== undefined && b !== undefined && DT_LOOK.test(norms(p.tokens)) && norms(a.tokens) === DT_PUT && norms(b.tokens) === DT_GAIN) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens, ...b.tokens] });
      i += 2;
      continue;
    }
    if (a !== undefined && b !== undefined && BAM_REVEAL.test(norms(p.tokens)) && norms(a.tokens) === BAM_CHOOSE && norms(b.tokens) === BAM_REST) {
      out.push({ ...p, tokens: [...p.tokens, ...a.tokens, ...b.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}
