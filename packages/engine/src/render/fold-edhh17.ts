/**
 * edh-h-17 (group F, round edh-h-17): the folds of its templates (parser/templates/zz-cloud/edh-h-17.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 *
 * `discardsAllNonlandSharingAName` (CR 701.9a, 201.2, 608.2c; eff.edhh17.discardAll.nonland.sameNameAsAnotherInHand; Hint of Insanity): "That player discards all nonland cards
 * with the same name as another card in their hand.": one player discards every nonland card of their hand that has the name of another card of that same hand. Only one player
 * (a group's "their hand" would be each player's own hand, which the one set of the filter does not say).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function discardsAllNonlandSharingAName(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const d = list[i];
  if (d?.op !== 'discard' || d.count !== 'hand') return null;
  if (!same(d, { op: 'discard', who: d.who, count: 'hand', filter: { notTypes: ['Land'], sharesWith: { with: { ref: 'each', filter: { zone: 'hand', owner: d.who } }, quality: 'name', other: true } } })) return null;
  const ref = (d.who as { ref?: string }).ref;
  if (ref !== 'target' && ref !== 'bound' && ref !== 'event') return null; // one player the words name; never a group, never "you"
  const who = K.player(d.who, st, 'subject');
  if (who.person === 'pl' || who.person === 'you') return null;
  return { clauses: [plain(`${who.text} discards all nonland cards with the same name as another card in their hand`, { standalone: true })], consumed: 1 };
}

export function foldEdhH17(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return discardsAllNonlandSharingAName(list, i, st);
}
