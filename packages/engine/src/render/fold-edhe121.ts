/**
 * edh-e-121 (Commander group E): the fold of the steps its template builds (parser/templates/zz-cloud/edh-e-121.json), called from render/fold.ts#foldAt. It applies only when every
 * part is exactly what the idiom says.
 *
 * `opponentChoosesPayRepeat` (CR 608.2c, 608.2d, 118.12, 101.4; Shrouded Lore, Forgotten Lore; template eff.edhe121.opponentChoosesYourGraveyardCard.payRepeatExceptChosen.toHand): "Target
 * opponent chooses a card in your graveyard. You may pay {B}. If you do, repeat this process except that opponent can't choose a card already chosen for ~. Then put the last chosen card into
 * your hand.": the choice of that opponent among the cards in your graveyard, a repeat of it for each payment you make (the opponent leaving out the cards the earlier runs took), and the last
 * card chosen into your hand. Exactly the three steps of the template.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const keys = (o: object, allowed: readonly string[]): boolean => Object.keys(o).every((k) => allowed.includes(k));

function opponentChoosesPayRepeat(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, r, m] = [list[i], list[i + 1], list[i + 2]];
  if (a?.op !== 'chooseObjects' || r?.op !== 'repeat' || m?.op !== 'move') return null;
  const pool = { isCard: true, zone: 'graveyard', owner: 'you' };
  if (!keys(a, ['op', 'who', 'from', 'min', 'max', 'as']) || a.who.ref !== 'target' || a.min !== 1 || a.max !== 1 || a.as !== 'lore' || !same(a.from, { ref: 'each', filter: pool })) return null;
  if (!keys(r, ['op', 'times', 'process', 'optional', 'payToRepeat', 'gather', 'do']) || r.times !== 1 || r.process !== true || r.optional !== true || !same(r.gather, { as: 'seen', of: 'lore' })) return null;
  const mana = r.payToRepeat?.mana;
  if (r.payToRepeat === undefined || Object.keys(r.payToRepeat).length !== 1 || mana === undefined || mana.length !== 1 || mana[0]!.kind !== 'colored') return null;
  const [again] = r.do;
  if (r.do.length !== 1 || again?.op !== 'chooseObjects' || !keys(again, ['op', 'who', 'from', 'min', 'max', 'as']) || !same(again.who, a.who) || again.min !== 1 || again.max !== 1 || again.as !== 'lore'
    || !same(again.from, { ref: 'each', filter: { ...pool, not: { is: { ref: 'bound', name: 'seen' } } } })) return null;
  if (!keys(m, ['op', 'what', 'to']) || !same(m.what, { ref: 'bound', name: 'lore' }) || !same(m.to, { zone: 'hand' })) return null;
  const who = K.player(a.who, st, 'subject').text;
  if (who !== 'target opponent') return null;
  const symbol = `{${String(mana[0]!.color).toLowerCase()}}`;
  return {
    clauses: [plain(`${who} chooses a card in your graveyard. you may pay ${symbol}. if you do, repeat this process except that opponent can't choose a card already chosen for ~. then put the last chosen card into your hand`, { standalone: true })],
    consumed: 3,
  };
}

/** The folds of edh-e-121 (render/fold.ts#foldAt). */
export function foldEdhE121(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return opponentChoosesPayRepeat(list, i, st);
}
