/**
 * edh-h-7 (group F, round edh-h-7): the folds of its templates (parser/templates/zz-cloud/edh-h-7.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 * CR cites are from memory: unverified.
 */
import type { EffectStep, ObjectFilter, PlayerRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const b = (name: string): object => ({ ref: 'bound', name });
const keysAre = (o: object, keys: readonly string[]): boolean => Object.keys(o).length === keys.length && Object.keys(o).every((k) => keys.includes(k));

/**
 * `damageEachCreaturePerAttached` (CR 120.3, 608.2h, 303.4; Baki's Curse, eff.edhh7.damage.eachCreature.nForEachAttachedToThatCreature): "~ deals 2 damage to each creature for
 * each Aura attached to that creature.": each creature is dealt N damage times the number of objects of a description attached to that same creature, counted as the effect is
 * carried out (whoever controls them).
 */
function damageEachCreaturePerAttached(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'forEach' || !keysAre(s, ['op', 'over', 'as', 'do']) || typeof s.as !== 'string' || s.do.length !== 1) return null;
  if (!same(s.over, { ref: 'each', filter: { types: ['Creature'] } })) return null;
  const d = s.do[0]!;
  if (d.op !== 'damage' || !keysAre(d, ['op', 'source', 'to', 'amount']) || !same(d.source, { ref: 'self' }) || !same(d.to, b(s.as))) return null;
  const a = d.amount as { q?: string; op?: string; args?: unknown[] };
  if (typeof a !== 'object' || a === null || a.q !== 'math' || a.op !== '*' || a.args?.length !== 2 || typeof a.args[0] !== 'number') return null;
  const count = a.args[1] as { q?: string; of?: { ref?: string; filter?: { anyOf?: ObjectFilter[]; attachedToObject?: unknown } } };
  const f = count?.of?.filter;
  if (count?.q !== 'count' || count.of?.ref !== 'each' || f === undefined || !keysAre(f, ['anyOf', 'attachedToObject']) || f.anyOf?.length !== 1 || !same(f.attachedToObject, b(s.as))) return null;
  if (list.slice(i + 1).some((x) => JSON.stringify(x).includes(JSON.stringify(b(s.as))))) return null;
  return { clauses: [plain(`~ deals ${K.qty(a.args[0], st)} damage to each creature for each ${K.np(f.anyOf[0]!, st, { det: 'none' })} attached to that creature`, { standalone: true })], consumed: 1 };
}

/**
 * `exchangeLifeIfClose` (CR 701.12c, 119.7, 608.2c; Psychic Transfer, eff.edhh7.ifLifeDifference.exchangeLifeTotals): "If the difference between your life total and target
 * player's life total is 5 or less, exchange life totals with that player.": the greater of the two life totals minus the lesser one is compared as the spell resolves; only then
 * are the totals exchanged.
 */
function exchangeLifeIfClose(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || !keysAre(s, ['op', 'cond', 'then']) || s.then.length !== 1) return null;
  const x = s.then[0]!;
  if (x.op !== 'exchange' || !keysAre(x, ['op', 'a', 'b', 'what']) || x.what !== 'life' || !same(x.a, { ref: 'you' })) return null;
  const p = x.b as PlayerRef;
  if ((p as { ref?: string }).ref !== 'target') return null;
  const c = s.cond as { cond?: string; op?: string; right?: unknown };
  if (c.cond !== 'compare' || c.op !== '<=' || typeof c.right !== 'number') return null;
  const life = (r: unknown): object => ({ q: 'life', of: r });
  const pair = [life({ ref: 'you' }), life(p)];
  if (!same(s.cond, { cond: 'compare', left: { q: 'math', op: '-', args: [{ q: 'math', op: 'max', args: pair }, { q: 'math', op: 'min', args: pair }] }, op: '<=', right: c.right })) return null;
  const whose = K.player(p, st, 'possessive').text;
  return { clauses: [plain(`if the difference between your life total and ${whose} life total is ${K.qty(c.right, st)} or less, exchange life totals with that player`, { standalone: true })], consumed: 1 };
}

/** The folds of edh-h-7 (render/fold.ts#foldAt). */
export function foldEdhH7(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return damageEachCreaturePerAttached(list, i, st) ?? exchangeLifeIfClose(list, i, st);
}
