/**
 * edh-f-15 (Commander group F, round edh-f-15): the folds of its templates (parser/templates/zz-cloud/edh-f-15.json), called from render/fold.ts#foldAt.
 *
 * `eachFriendReturnsCard` (CR 608.2d, 101.4, 404.1; Virtus's Maneuver, eff.edhf15.eachFriend.returnsCard.graveyard.hand): "Each friend returns a creature card from their graveyard
 * to their hand.": each player an earlier "For each player, choose friend or foe." chose "friend" for chooses one card of the description in their own graveyard and it goes to their
 * hand (its owner's). Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function eachFriendReturnsCard(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, m] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseObjects' || m?.op !== 'move' || c.as !== 'regrown') return null;
  if (Object.keys(c).some((k) => !['op', 'who', 'perPlayer', 'from', 'min', 'max', 'as'].includes(k)) || Object.keys(m).some((k) => !['op', 'what', 'to'].includes(k))) return null;
  if (!same(c.perPlayer, { ref: 'chose', link: 'friendOrFoe', value: 'friend' }) || !same(c.who, { ref: 'iterating' }) || c.min !== 1 || c.max !== 1 || c.from.ref !== 'each') return null;
  const { anyOf, zone, owner, isCard, ...rest } = c.from.filter;
  if (anyOf === undefined || anyOf.length !== 1 || zone !== 'graveyard' || !same(owner, { ref: 'iterating' }) || isCard !== true || Object.keys(rest).length !== 0) return null;
  if (!same(m.what, { ref: 'bound', name: c.as }) || !same(m.to, { zone: 'hand' })) return null;
  return { clauses: [plain(`each friend returns ${K.np({ ...anyOf[0]!, zone: 'graveyard' }, st, { det: 'a', noZone: true })} from their graveyard to their hand`)], consumed: 2 };
}

/**
 * `eachPlayerMayExileAnyFromGraveyard` (CR 608.2d, 101.4, 404.1; Grave Consequences, eff.edhf15.eachPlayer.mayExileAny.graveyard): "Each player may exile any number of cards from
 * their graveyard.": each player, in turn order, chooses any number of cards (none too) of their own graveyard and those cards are exiled. Only that exact shape.
 */
function eachPlayerMayExileAnyFromGraveyard(list: EffectStep[], i: number): Folded | null {
  const [c, m] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseObjects' || m?.op !== 'move' || c.as !== 'purged') return null;
  if (!same(c, { op: 'chooseObjects', who: { ref: 'iterating' }, perPlayer: { ref: 'each', who: 'player' }, from: { ref: 'each', filter: { zone: 'graveyard', owner: { ref: 'iterating' }, isCard: true } }, min: 0, max: 'any', as: 'purged' })) return null;
  if (!same(m, { op: 'move', what: { ref: 'bound', name: 'purged' }, to: { zone: 'exile' } })) return null;
  return { clauses: [plain('each player may exile any number of cards from their graveyard')], consumed: 2 };
}

/**
 * `eachPlayerChoosesTypeReturnsAny` (CR 608.2d, 101.4, 205.3m; Grave Sifter, eff.edhf15.eachPlayer.choosesType.returnsAnyOfThatType.graveyard.hand): "each player chooses a creature
 * type and returns any number of cards of that type from their graveyard to their hand": every player chooses a type, then each returns any number of the cards of their own
 * graveyard that have the type they chose (`creatureTypeChosenByOwner`). Only that exact shape.
 */
function eachPlayerChoosesTypeReturnsAny(list: EffectStep[], i: number): Folded | null {
  const [v, c, m] = [list[i], list[i + 1], list[i + 2]];
  if (!same(v, { op: 'chooseValue', who: { ref: 'each', who: 'player' }, what: 'creatureType', as: 'siftedType', link: 'siftedType' })) return null;
  if (!same(c, { op: 'chooseObjects', who: { ref: 'iterating' }, perPlayer: { ref: 'each', who: 'player' }, from: { ref: 'each', filter: { zone: 'graveyard', owner: { ref: 'iterating' }, isCard: true, creatureTypeChosenByOwner: 'siftedType' } }, min: 0, max: 'any', as: 'sifted' })) return null;
  if (!same(m, { op: 'move', what: { ref: 'bound', name: 'sifted' }, to: { zone: 'hand' } })) return null;
  return { clauses: [plain('each player chooses a creature type and returns any number of cards of that type from their graveyard to their hand')], consumed: 3 };
}

/** The folds of edh-f-15 (render/fold.ts#foldAt). */
export function foldEdhF15(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachFriendReturnsCard(list, i, st) ?? eachPlayerMayExileAnyFromGraveyard(list, i) ?? eachPlayerChoosesTypeReturnsAny(list, i);
}
