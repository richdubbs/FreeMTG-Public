/**
 * edh-b-31 (Commander group B): the fold of its template eff.edhb31.effects.unlessAPlayerHasSelfDeal (parser/templates/zz-cloud/edh-b-31.json), called from render/fold.ts#foldAt.
 * No value is imported from render/fold.ts (it imports this file).
 *
 * `unlessAPlayerHasSelfDeal` (CR 608.2d, 101.4, 120.3; Barbarian Bully): "<instructions> unless a player has ~ deal N damage to them.": the players, in turn order, may each have
 * the object deal N damage to them (the first who does ends the asking); only when none does, the instructions happen. Only that exact shape: one option for any one player of
 * all players whose only instruction is that damage from ~ to the player choosing, then one `if` on that option not having been taken, with no `else`.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const onlyKeys = (x: object, keys: readonly string[]): boolean => Object.entries(x).every(([k, v]) => v === undefined || keys.includes(k));

function unlessAPlayerHasSelfDeal(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [may, cond] = [list[i], list[i + 1]];
  // only the template's own name: the same two instructions from "Any player may have ~ deal N damage to them. If no one does, ..." (Browbeat, Book Burning) keep their own words
  if (may?.op !== 'may' || cond?.op !== 'if' || may.anyOne !== true || may.as !== 'anyHadDamage' || !same(may.who, { ref: 'each', who: 'player' }) || !onlyKeys(may, ['op', 'who', 'anyOne', 'do', 'as'])) return null;
  const d = may.do.length === 1 ? may.do[0] : undefined;
  if (d?.op !== 'damage' || !same(d.source, { ref: 'self' }) || !same(d.to, { ref: 'iterating' }) || !onlyKeys(d, ['op', 'source', 'to', 'amount'])) return null;
  if (!same(cond.cond, { cond: 'did', step: may.as, not: true }) || cond.else !== undefined || cond.guard !== undefined || cond.then.length === 0 || !onlyKeys(cond, ['op', 'cond', 'then'])) return null;
  const body = K.steps(cond.then, st).replace(/\.$/, '');
  return { clauses: [plain(`${body} unless a player has ~ deal ${K.qty(d.amount, st)} damage to them`)], consumed: 2 };
}

/** The steps of `list` at `i` that one of this round's templates built, rendered as one clause; called by fold.ts#foldAt. */
export function foldEdhB31(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return unlessAPlayerHasSelfDeal(list, i, st);
}
