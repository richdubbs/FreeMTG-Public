/**
 * edh-m-24 (group E, worker M4, round edh-m-24): the folds of its templates (parser/templates/zz-cloud/edh-m-24.json), called from render/fold.ts#foldAt. Every fold compares the
 * whole step JSON, so the card's words are printed for that program only.
 *
 * `putsOneOfThoseWithThatName` (CR 607.2a, 201.2, 608.2d, 400.3; eff.edhm24.linked.putOneSameName.ownersHand; Search the City): "put one of those cards with that name into its owner's hand."
 * after "Whenever you play a card with the same name as one of the exiled cards": one of the cards the source's linked ability exiled that is still in exile and has the name of the card
 * played, chosen and put into its owner's hand.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const PICK = {
  op: 'chooseObjects', who: { ref: 'you' },
  from: { ref: 'each', filter: { is: { ref: 'linked', link: 'exiled' }, zone: 'exile', isCard: true, sharesWith: { with: { ref: 'event', role: 'subject' }, quality: 'name' } } },
  min: 1, max: 1, as: 'linkedReturned',
};
const MOVE = { op: 'move', what: { ref: 'bound', name: 'linkedReturned' }, to: { zone: 'hand' } };

function putsOneOfThoseWithThatName(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  if (JSON.stringify(list[i]) !== JSON.stringify(PICK) || JSON.stringify(list[i + 1]) !== JSON.stringify(MOVE)) return null;
  return { clauses: [plain("put one of those cards with that name into its owner's hand", { standalone: true })], consumed: 2 };
}

export function foldEdhM24(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return putsOneOfThoseWithThatName(list, i, st);
}
