/**
 * edh-e-121 sentence join (parser/lower/ability.ts#buildProgram): "Target opponent chooses a card in your graveyard. You may pay {B}. If you do, repeat this process except that opponent can't choose
 * a card already chosen for ~. Then put the last chosen card into your hand." (Shrouded Lore, Forgotten Lore) is one process (CR 608.2c): the later sentences repeat the first and take its last
 * choice, so the four are read together (eff.edhe121.opponentChoosesYourGraveyardCard.payRepeatExceptChosen.toHand). Joined only for exactly this shape, else the sentences stay as they are.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');
const CHOOSE = /^(?:target|an) (?:opponent|player) chooses a card in your graveyard \.$/;
const PAY = /^you may pay \{[^}]+\} \.$/;
const REPEAT = /^if you do , repeat this process except that opponent can't choose a card already chosen for ~ \.$/;
const THEN = /^then put the last chosen card into your hand \.$/;

export function joinEdhE121<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const b = pieces[i + 1];
    const c = pieces[i + 2];
    const d = pieces[i + 3];
    if (b !== undefined && c !== undefined && d !== undefined && CHOOSE.test(norms(p.tokens)) && PAY.test(norms(b.tokens)) && REPEAT.test(norms(c.tokens)) && THEN.test(norms(d.tokens))) {
      out.push({ ...p, tokens: [...p.tokens, ...b.tokens, ...c.tokens, ...d.tokens] });
      i += 3;
      continue;
    }
    out.push(p);
  }
  return out;
}
