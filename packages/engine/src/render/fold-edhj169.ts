/**
 * edh-j-169 (parser/templates/zz-cloud/edh-j-169.json), called from render/fold.ts#foldAt.
 *
 * `searchManyPutInsteadOfHand` (CR 701.23a, 608.2c, 614.15; The Five Doctors): "Search your library and/or graveyard for up to five Doctor cards, reveal them, and put them
 * into your hand. If you search your library this way, shuffle. If C, put those cards onto the battlefield instead of putting them into your hand." The parser's rider
 * rid.edhj169.putOntoBattlefieldInstead.plural replaces the move of the found cards to the hand by "if C, put them onto the battlefield under your control, otherwise
 * into your hand" (parser/lower/riders.ts, `@unit`), before the conditional shuffle. Only that exact shape: a search that reveals up to several cards of your library and/or
 * graveyard, the `if` on those cards, then your shuffle if you searched your library.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

export function foldEdhJ169(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [s, f, sh] = [list[i], list[i + 1], list[i + 2]];
  if (s?.op !== 'search' || s.as === undefined || s.reveal !== true || typeof s.max !== 'number' || s.max < 2 || s.min !== 0 || s.zone !== 'library' || s.guard !== undefined || s.who.ref !== 'you') return null;
  if (JSON.stringify(s.alsoZones) !== JSON.stringify(['graveyard'])) return null;
  if (f?.op !== 'if' || f.guard !== undefined || f.as !== undefined || f.then.length !== 1 || f.else?.length !== 1) return null;
  const [bf, hand] = [f.then[0]!, f.else[0]!];
  const found = JSON.stringify({ ref: 'bound', name: s.as });
  if (bf.op !== 'move' || hand.op !== 'move' || JSON.stringify(bf.what) !== found || JSON.stringify(hand.what) !== found || bf.as !== undefined || hand.as !== undefined || bf.guard !== undefined || hand.guard !== undefined) return null;
  if (JSON.stringify(bf.to) !== JSON.stringify({ zone: 'battlefield', controller: { ref: 'you' } }) || JSON.stringify(hand.to) !== JSON.stringify({ zone: 'hand' }) || bf.until !== undefined || hand.until !== undefined) return null;
  if (sh?.op !== 'shuffle' || sh.guard !== undefined || sh.ifSearched !== true || JSON.stringify(sh.who) !== JSON.stringify({ ref: 'you' })) return null;
  if (JSON.stringify(list.slice(i + 3)).includes(found)) return null;
  const head = K.steps([s, hand, sh], st);
  const cond = K.cond(f.cond, st);
  return { clauses: [plain(`${head}. if ${cond}, put those cards onto the battlefield instead of putting them into your hand`, { standalone: true })], consumed: 3 };
}
