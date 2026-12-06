/**
 * edh-e-107 (Commander effort, group E): the folds of its templates (parser/templates/zz-cloud/edh-e-107.json), called from render/fold.ts#foldAt.
 * Each applies only when every part is exactly what the idiom says.
 *
 * `revealedRestGraveyardHitBattlefield` (CR 701.20a-b, 400.3, 608.2c; Telemin Performance, eff.edhe107.thatPlayer.putsNoncreatureGraveyard.youPutHit): after "Target opponent
 * reveals cards from the top of their library until they reveal a creature card.", "That player puts all noncreature cards revealed this way into their graveyard, then you put
 * the creature card onto the battlefield under your control.": every revealed card that is not a creature goes to its owner's graveyard, the creature found goes to the battlefield
 * under your control. Only those two steps, right after a reveal-until of a target player.
 *
 * `eachPlayerRevealsNonlandPermanentsThenPuts` (CR 701.20a, 400.3, 109.4, 110.2a, 608.2c; Over the Top, eff.edhe107.eachPlayer.revealNonlandPermanents.permanentsBfRestGraveyard): "Each
 * player reveals a number of cards from the top of their library equal to the number of nonland permanents they control, puts all permanent cards they revealed this way onto the
 * battlefield, and puts the rest into their graveyard.": the three steps exactly as the template builds them.
 */
import type { EffectStep } from '../types/ability';
import { acting } from './clause';
import type { Folded } from './fold';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function revealedRestGraveyardHitBattlefield(list: EffectStep[], i: number): Folded | null {
  const [reveal, rest, hit] = [list[i - 1], list[i], list[i + 1]];
  if (reveal?.op !== 'revealUntil' || reveal.who.ref !== 'target' || reveal.revealed !== 'revealed' || reveal.as !== 'hit' || reveal.count !== undefined) return null;
  if (!same(reveal.filter, { types: ['Creature'] })) return null;
  if (rest?.op !== 'move' || hit?.op !== 'move' || Object.keys(rest).some((k) => !['op', 'what', 'to'].includes(k)) || Object.keys(hit).some((k) => !['op', 'what', 'to'].includes(k))) return null;
  if (!same(rest.what, { ref: 'each', filter: { is: { ref: 'bound', name: 'revealed' }, zone: 'library', notTypes: ['Creature'] } }) || !same(rest.to, { zone: 'graveyard' })) return null;
  if (!same(hit.what, { ref: 'bound', name: 'hit' }) || !same(hit.to, { zone: 'battlefield', controller: { ref: 'you' } })) return null;
  const text = 'that player puts all noncreature cards revealed this way into their graveyard, then you put the creature card onto the battlefield under your control';
  return { clauses: [acting('x', text, text, { standalone: true })], consumed: 2 };
}

const PERMANENT_TYPES = ['Artifact', 'Creature', 'Enchantment', 'Land', 'Planeswalker', 'Battle'];

function eachPlayerRevealsNonlandPermanentsThenPuts(list: EffectStep[], i: number): Folded | null {
  const [fe, bf, gy] = [list[i], list[i + 1], list[i + 2]];
  if (fe?.op !== 'forEach' || bf?.op !== 'move' || gy?.op !== 'move') return null;
  const each = { ref: 'bound', name: 'each' };
  const expected = {
    op: 'forEach', over: { ref: 'each', who: 'player' }, as: 'each', gather: 'revealed',
    do: [{ op: 'reveal', who: each, what: { ref: 'topCards', player: each, count: { q: 'count', of: { ref: 'each', filter: { notTypes: ['Land'], controller: each } } } }, as: 'revealed' }],
  };
  if (!same(fe, expected)) return null;
  if (!same(bf, { op: 'move', what: { ref: 'each', filter: { types: PERMANENT_TYPES, is: { ref: 'bound', name: 'revealed' }, zone: 'library' } }, to: { zone: 'battlefield', controller: 'owner' } })) return null;
  if (!same(gy, { op: 'move', what: { ref: 'each', filter: { is: { ref: 'bound', name: 'revealed' }, zone: 'library' } }, to: { zone: 'graveyard' } })) return null;
  const text = 'each player reveals a number of cards from the top of their library equal to the number of nonland permanents they control, puts all permanent cards they revealed this way onto the battlefield, and puts the rest into their graveyard';
  return { clauses: [acting('x', text, text, { standalone: true })], consumed: 3 };
}

/** The folds of edh-e-107 (render/fold.ts#foldAt). */
export function foldEdhE107(list: EffectStep[], i: number): Folded | null {
  return revealedRestGraveyardHitBattlefield(list, i) ?? eachPlayerRevealsNonlandPermanentsThenPuts(list, i);
}
