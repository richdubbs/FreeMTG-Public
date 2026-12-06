/**
 * edh-f-2 (group F): the folds of its templates (parser/templates/zz-cloud/edh-f-2.json), called from render/fold.ts#foldAtPlain. Each applies only when every part is exactly
 * what the idiom says.
 *
 * `putThenSacrificeWhenLoseControl` (CR 603.7, 603.7c, 108.4, 701.21a; Seraph, eff.edhf2.putThat.nextEnd.sacrificeWhenLoseControlOfSelf): "Put that card onto the battlefield under your
 * control at the beginning of the next end step. Sacrifice the creature when you lose control of ~.": the delayed trigger of the next end step puts the card the event is about onto the
 * battlefield and makes a second delayed trigger, which sacrifices that permanent when the source's controller stops controlling the source (another player gains control of it, or it
 * leaves the battlefield: the two events of "you lose control of ~", render/abil.ts#loseControlOfSelf). A delayed trigger's "you" is the player who controlled the ability that made it,
 * not whoever controls the source later, so the leaves-the-battlefield event counts only while that player controls the source (`controller: 'you'`, last known information): a source
 * another player already took is no longer yours to lose.
 *
 * `preventCombatByObjAndItsBlockers` (CR 615.1, 615.6, 509.1g, 510.2; Feint, eff.edhf2.prevent.combat.byObjAndItsBlockers): "Prevent all combat damage that would be dealt this turn by
 * that creature and each creature blocking it.": two prevention effects until end of turn, one of the combat damage the object would deal and one of the combat damage the creatures
 * blocking it would deal (a prevention effect is not locked in, CR 611.2c covers only characteristics and control: a creature that blocks it later in the turn is covered too).
 *
 * `lookThenBottomAndTop` (CR 701.29a, 401.4; Ransack, eff.edhf2.look.topN.player.anyBottom.restTop): "Look at the top five cards of target player's library. Put any number of them on the
 * bottom of that library in any order and the rest on top of the library in any order.": a fateseal of the named player's library (`scry` with `fateseal` and `ofPlayer`), by you.
 *
 * `landOfEachBasicLandType` (CR 701.23a-b, 305.6, 205.3i; Gaea's Balance, eff.edhf2.search.landOfEachBasicLandType): "Search your library for a land card of each basic land type, put
 * those cards onto the battlefield, then shuffle.": a search for one LAND card of each of the five basic land types (a filter with the card type Land, which the listed wording "a
 * Plains card, an Island card, ..." does not build), the found cards put onto the battlefield under your control, and the shuffle.
 */
import type { EffectStep } from '../types/ability';
import type { ObjRef } from '../types/ability';
import { plain } from './clause';
import { K } from './kernel';
import type { Folded } from './fold';
import type { RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/** The delayed trigger "when you lose control of ~": sacrifice the permanent bound as `name` (CR 108.4, 603.7c). */
const sacrificeWhenLoseControlOfSelf = (name: string): unknown => ({
  op: 'delay',
  when: { at: 'event', event: { ev: 'controlChange', object: { self: true }, from: 'you' }, or: [{ ev: 'zoneChange', subject: { self: true, controller: 'you' }, from: 'battlefield' }] },
  capture: [name],
  do: [{ op: 'sacrifice', what: { ref: 'bound', name } }],
});

function putThenSacrificeWhenLoseControl(list: EffectStep[], i: number): Folded | null {
  const s = list[i];
  if (s?.op !== 'delay') return null;
  const shape = {
    op: 'delay',
    when: { at: 'step', step: 'end', next: true },
    do: [{ op: 'move', what: { ref: 'event', role: 'subject' }, to: { zone: 'battlefield', controller: { ref: 'you' } }, as: 'returned' }, sacrificeWhenLoseControlOfSelf('returned')],
  };
  if (!same(s, shape)) return null;
  return { clauses: [plain('put that card onto the battlefield under your control at the beginning of the next end step. sacrifice the creature when you lose control of ~', { standalone: true })], consumed: 1 };
}

function preventCombatByObjAndItsBlockers(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'effect' || s.effects.length !== 2) return null;
  const first = s.effects[0] as unknown as { replaces?: { source?: { is?: ObjRef } } };
  const o = first.replaces?.source?.is;
  if (o === undefined) return null;
  const prevent = (source: unknown): unknown => ({ s: 'replace', replaces: { ev: 'damage', source, combat: true }, body: { b: 'prevent', amount: 'all' } });
  const shape = { op: 'effect', duration: { d: 'endOfTurn' }, effects: [prevent({ is: o }), prevent({ types: ['Creature'], blockingObject: o })] };
  if (!same(s, shape)) return null;
  const said = K.obj(o, st, 'object').text;
  return { clauses: [plain(`prevent all combat damage that would be dealt this turn by ${said === 'it' ? 'that creature' : said} and each creature blocking it`, { standalone: true })], consumed: 1 };
}

function lookThenBottomAndTop(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'scry' || s.fateseal !== true || s.ofPlayer === undefined || s.who.ref !== 'you' || !K.isNumber(s.count)) return null;
  if (!same(s, { op: 'scry', who: { ref: 'you' }, count: s.count, fateseal: true, ofPlayer: s.ofPlayer })) return null;
  const whose = K.player(s.ofPlayer, st, 'possessive').text;
  return { clauses: [plain(`look at the top ${K.qty(s.count, st)} cards of ${whose} library. put any number of them on the bottom of that library in any order and the rest on top of the library in any order`, { standalone: true })], consumed: 1 };
}

const BASIC_LAND_TYPES = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'] as const;

function landOfEachBasicLandType(list: EffectStep[], i: number): Folded | null {
  const s = list[i];
  if (s?.op !== 'search' || s.and === undefined) return null;
  const [first, ...rest] = BASIC_LAND_TYPES.map((t) => ({ types: ['Land'], subtypes: [t] }));
  const shape = [
    { op: 'search', who: { ref: 'you' }, zone: 'library', filter: first, max: 1, and: rest, as: s.as },
    { op: 'move', what: { ref: 'bound', name: s.as }, to: { zone: 'battlefield', controller: { ref: 'you' } } },
    { op: 'shuffle', who: { ref: 'you' } },
  ];
  if (!same(list.slice(i, i + 3), shape)) return null;
  return { clauses: [plain('search your library for a land card of each basic land type, put those cards onto the battlefield, then shuffle', { standalone: true })], consumed: 3 };
}

export function foldEdhF2(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return putThenSacrificeWhenLoseControl(list, i) ?? preventCombatByObjAndItsBlockers(list, i, st) ?? lookThenBottomAndTop(list, i, st) ?? landOfEachBasicLandType(list, i);
}
