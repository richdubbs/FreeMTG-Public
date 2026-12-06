/**
 * edh-f-20 (Commander group F, round edh-f-20): the folds of its templates (parser/templates/zz-cloud/edh-f-20.json), called from render/fold.ts#foldAt.
 *
 * `playerReturnsCardToBattlefield` (CR 608.2d, 404.1, 110.2; Infernal Offering, eff.edhf20.player.returnTypedCard.graveyardToBattlefield): "that player returns a creature card from
 * their graveyard to the battlefield": one player chooses one card of the description in their own graveyard and it is put onto the battlefield under its owner's control, who is
 * that player (CR 404.2), so no controller is said. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function playerReturnsCardToBattlefield(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, m] = [list[i], list[i + 1]];
  if (c?.op !== 'chooseObjects' || m?.op !== 'move' || c.as !== 'revived') return null;
  if (Object.keys(c).some((k) => !['op', 'who', 'from', 'min', 'max', 'as'].includes(k)) || c.min !== 1 || c.max !== 1 || c.from.ref !== 'each' || c.who.ref === 'you' || c.who.ref === 'each') return null;
  const { anyOf, zone, owner, isCard, ...rest } = c.from.filter;
  if (anyOf === undefined || anyOf.length !== 1 || zone !== 'graveyard' || !same(owner, c.who) || isCard !== true || Object.keys(rest).length !== 0) return null;
  if (!same(m, { op: 'move', what: { ref: 'bound', name: c.as }, to: { zone: 'battlefield', controller: 'owner' } })) return null;
  const who = K.player(c.who, st, 'subject');
  return { clauses: [plain(`${who.text} returns ${K.np({ ...anyOf[0]!, zone: 'graveyard' }, st, { det: 'a', noZone: true })} from their graveyard to the battlefield`)], consumed: 2 };
}

/**
 * `youAndPlayerEachSacrificeDraw` (CR 701.21a, 608.2c, 101.4; Infernal Offering, eff.edhf20.youAndPlayer.eachSacrifice.whoSacrificedDraws): "you and that player each sacrifice a
 * creature. Each player who sacrificed a creature this way draws two cards.": you and the named player each sacrifice one creature of their choice (one instruction, `youAnd`), then
 * the players who controlled the sacrificed creatures draw. Only that exact shape.
 */
function youAndPlayerEachSacrificeDraw(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, d] = [list[i], list[i + 1]];
  if (c?.op !== 'sacrificeChoice' || d?.op !== 'draw' || c.as !== 'offered' || c.who.ref !== 'youAnd') return null;
  if (!same({ ...c, who: undefined }, { op: 'sacrificeChoice', filter: { types: ['Creature'] }, count: 1, as: 'offered' }) || Object.keys(c.who).length !== 2) return null;
  if (!same({ ...d, count: undefined }, { op: 'draw', who: { ref: 'controllerOf', object: { ref: 'bound', name: 'offered' } } }) || typeof d.count !== 'number' || d.count < 2) return null;
  const other = K.player(c.who.other, st, 'subject').text;
  return { clauses: [plain(`you and ${other} each sacrifice a creature. each player who sacrificed a creature this way draws ${K.qty(d.count, st)} cards`, { standalone: true })], consumed: 2 };
}

/** The folds of edh-f-20 (render/fold.ts#foldAt). */
export function foldEdhF20(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return playerReturnsCardToBattlefield(list, i, st) ?? youAndPlayerEachSacrificeDraw(list, i, st);
}
