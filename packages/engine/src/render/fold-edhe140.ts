/**
 * edh-e-140 (group E, unclaimed cards of edh-e-123/133/134): the folds of its templates (parser/templates/zz-cloud/edh-e-140.json), called from render/fold.ts#foldAt.
 * Each applies only when every part is exactly what the idiom says.
 *
 * `discardedCardToHand` (CR 701.9a, 400.3, 400.7, 608.2c; Pitchstone Wall, eff.edhe140.return.objFromYourGraveyardToHand): "Return the discarded card from your graveyard to your
 * hand.": the one card a "Whenever you discard a card" trigger is about is a card in its owner's graveyard by the time the ability resolves; it returns to its owner's hand. Exactly that
 * one `move` step of the event's subject to a hand, in a trigger whose only event is your own discard.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

function discardedCardToHand(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'move') return null;
  // the guard keeps a discarded card that is not in the graveyard (exiled by Rest in Peace or madness) where it is (CR 614, 702.35a, 400.7)
  if (!same(s, { op: 'move', what: { ref: 'event', role: 'subject' }, to: { zone: 'hand' }, guard: { cond: 'matches', object: { ref: 'event', role: 'subject' }, filter: { zone: 'graveyard' } } })) return null;
  const ev = st.trigger ?? [];
  if (ev.length !== 1 || !same(ev[0], { ev: 'action', verb: 'discard', actor: 'you' })) return null;
  return { clauses: [plain('return the discarded card from your graveyard to your hand', { standalone: true })], consumed: 1 };
}

/**
 * `selfFromExileToBattlefieldTapped` (CR 113.6m, 113.6j, 400.7; Torrent Elemental: "Put this card from exile onto the battlefield tapped."; Mister Immortal: "Return this card from your
 * graveyard or from exile to the battlefield tapped."; templates eff.edhe140.put.self.exile.bf.tapped and eff.edhe140.return.self.gyOrExile.bf.tapped): the object itself, a card in the
 * zone(s) its activated ability functions in, goes onto the battlefield tapped under your control. Exactly that one `move` step; the ability's zones are `st.selfZoneExile`.
 */
function selfFromExileToBattlefieldTapped(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'move' || s.guard !== undefined || st.selfZoneExile === undefined) return null;
  if (!same(s, { op: 'move', what: { ref: 'self' }, to: { zone: 'battlefield', controller: { ref: 'you' }, tapped: true } })) return null;
  const text = st.selfZoneExile === 'exile' ? 'put ~ from exile onto the battlefield tapped' : 'return ~ from your graveyard or from exile to the battlefield tapped';
  return { clauses: [plain(text, { standalone: true })], consumed: 1 };
}

export function foldEdhE140(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return discardedCardToHand(list, i, st) ?? selfFromExileToBattlefieldTapped(list, i, st);
}
