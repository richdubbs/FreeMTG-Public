/**
 * edh-b-21 render folds: shapes only this round's templates build (parser/templates/zz-cloud/edh-b-21.json). Each returns null for any other shape, so the general renderers
 * then say it or refuse. No value is imported from render/fold.ts (it imports this file).
 */
import type { EffectStep, ObjectFilter, PlayerRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The description a player chooses among for a destruction of their own choice: `{anyOf: [F], controller: <who>, notKeyword: 'indestructible'}`, or null. */
function chosenOwn(from: unknown, who: unknown): ObjectFilter | null {
  const r = from as { ref?: string; filter?: ObjectFilter };
  if (r.ref !== 'each' || r.filter === undefined || Object.keys(r).length !== 2) return null;
  const f = r.filter;
  if (Object.keys(f).sort().join() !== 'anyOf,controller,notKeyword' || f.anyOf?.length !== 1 || f.notKeyword !== 'indestructible') return null;
  if (!same(f.controller, same(who, { ref: 'you' }) ? 'you' : who)) return null;
  return f.anyOf[0]!;
}

/**
 * edh-b-21 (CR 701.8a, 608.2c, 608.2d, 702.12b; Burning of Xinye, eff.edhb21.youDestroy.thenPlayerDestroys): "You destroy four lands you control, then target opponent destroys four lands
 * they control.": two choices as the spell resolves, each by the player whose permanents they are (first you, then the other player; rulings 2009-10-01, 2013-07-01: each set is
 * destroyed at the same time, and a land with indestructible can't be chosen), each followed by the destruction of what was chosen. Only that exact shape, with the same word for
 * both numbers left to the template.
 */
function youDestroyThenPlayerDestroys(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c1, d1, c2, d2] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
  if (c1?.op !== 'chooseObjects' || d1?.op !== 'destroy' || c2?.op !== 'chooseObjects' || d2?.op !== 'destroy') return null;
  for (const c of [c1, c2]) if (Object.keys(c).sort().join() !== 'as,from,max,min,op,who' || typeof c.min !== 'number' || c.min < 2 || c.min !== c.max) return null;
  if (!same(d1, { op: 'destroy', what: { ref: 'bound', name: c1.as } }) || !same(d2, { op: 'destroy', what: { ref: 'bound', name: c2.as } }) || c1.as === c2.as) return null;
  if (!same(c1.who, { ref: 'you' }) || same(c2.who, { ref: 'you' })) return null;
  // one player only (review of edh-b-21): a group ("each opponent destroys ...") would share one pool of choices among its players (effects/handlers/choose.ts), so it has no wording
  // here and the sentence stays manual
  if ((c2.who as { ref?: string }).ref === 'each') return null;
  const f1 = chosenOwn(c1.from, c1.who);
  const f2 = chosenOwn(c2.from, c2.who);
  if (f1 === null || f2 === null) return null;
  const mine = K.np(f1, st, { det: 'none', plural: true });
  const who = K.player(c2.who as PlayerRef, st, 'subject');
  const theirs = K.np(f2, st, { det: 'none', plural: true });
  return { clauses: [plain(`you destroy ${numWord(c1.min as number)} ${mine} you control, then ${who.text} destroys ${numWord(c2.min as number)} ${theirs} they control`, { standalone: true })], consumed: 4 };
}

/** The folds of this round's templates, called from render/fold.ts#foldAtPlain. */
export function foldEdhB21(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return youDestroyThenPlayerDestroys(list, i, st);
}
