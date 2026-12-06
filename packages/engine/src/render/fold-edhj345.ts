/**
 * edh-j-345 (Commander replacement worker 345): the fold of its template eff.edhj345.anyPlayerMaySacrificeLandsOrHaveSelfDeal.ifDoesEither (parser/templates/zz-cloud/edh-j-345.json),
 * called from render/fold.ts#foldAt. No value is imported from render/fold.ts (it imports this file).
 *
 * `anyPlayerMaySacrificeOrHaveSelfDeal` (CR 608.2d, 101.4, 120.3, 701.21a; Worms of the Earth): "Any player may sacrifice N <things> of their choice or have ~ deal M damage to that
 * player. If a player does either, <instructions>.": the players, in turn order, may each take the sacrifice, take the damage, or neither (the first who takes one ends the asking),
 * and the instructions happen when one did. Only that exact shape: one option for any one player of all players with a sacrifice and, as the second option, damage from ~ to the
 * player choosing, then one `if` on that option having been taken, with no `else`.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const onlyKeys = (x: object, keys: readonly string[]): boolean => Object.entries(x).every(([k, v]) => v === undefined || keys.includes(k));

function anyPlayerMaySacrificeOrHaveSelfDeal(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [may, cond] = [list[i], list[i + 1]];
  if (may?.op !== 'may' || cond?.op !== 'if' || may.anyOne !== true || may.as !== 'anyDidEither' || !same(may.who, { ref: 'each', who: 'player' })) return null;
  if (!onlyKeys(may, ['op', 'who', 'anyOne', 'do', 'orDo', 'as']) || may.otherwise !== undefined || may.do.length !== 1 || may.orDo?.length !== 1) return null;
  const sac = may.do[0]!;
  const dmg = may.orDo[0]!;
  if (sac.op !== 'sacrificeChoice' || !same(sac.who, { ref: 'iterating' }) || !onlyKeys(sac, ['op', 'who', 'filter', 'count'])) return null;
  if (dmg.op !== 'damage' || !same(dmg.source, { ref: 'self' }) || !same(dmg.to, { ref: 'iterating' }) || !onlyKeys(dmg, ['op', 'source', 'to', 'amount'])) return null;
  if (!same(cond.cond, { cond: 'did', step: may.as }) || cond.else !== undefined || cond.guard !== undefined || cond.then.length === 0 || !onlyKeys(cond, ['op', 'cond', 'then'])) return null;
  const first = K.steps([{ op: 'may', who: may.who, anyOne: true, do: may.do }], st).replace(/\.$/, '');
  const then = K.steps(cond.then, st).replace(/\.$/, '');
  return { clauses: [plain(`${first} of their choice or have ~ deal ${K.qty(dmg.amount, st)} damage to that player`), plain(`if a player does either, ${then}`)], consumed: 2 };
}

/** The steps of `list` at `i` that one of this round's templates built, rendered as clauses; called by fold.ts#foldAt. */
export function foldEdhJ345(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return anyPlayerMaySacrificeOrHaveSelfDeal(list, i, st);
}
