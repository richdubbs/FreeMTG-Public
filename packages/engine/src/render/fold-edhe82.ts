/**
 * edh-e-82 (Commander group E, third pass over library leftovers): the folds of its templates (parser/templates/zz-cloud/edh-e-82.json), called from render/fold.ts#foldAt.
 *
 * `manifestOneOfThemOtherTopOrBottom` (CR 701.40a, 701.40e, 401.4, 608.2c; Write into Being): "Manifest one of those cards, then put the other on the top or bottom of your library." after a look at
 * the top cards: you choose exactly one card of the group, manifest it, and put the one you did not choose on the top or bottom of the library it is in, your choice. Only that exact shape.
 */
import type { EffectStep } from '../types/ability';
import { acting } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { groupPool, restOfGroup } from './refs';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function manifestOneOfThemOtherTopOrBottom(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b, c] = [list[i], list[i + 1], list[i + 2]];
  if (a?.op !== 'chooseObjects' || b?.op !== 'action' || c?.op !== 'move' || a.as === undefined) return null;
  if (a.guard !== undefined || a.random !== undefined || a.distinct !== undefined || a.groupLimit !== undefined || a.perPlayer !== undefined || a.startingWith !== undefined || a.unchosen !== undefined) return null;
  if (!same(a.who, { ref: 'you' }) || a.min !== 1 || a.max !== 1) return null;
  if (b.action !== 'manifest' || b.guard !== undefined || b.as !== undefined || !same(b.who, { ref: 'you' }) || !same((b as { subject?: unknown }).subject, { ref: 'bound', name: a.as })) return null;
  if (c.guard !== undefined || c.as !== undefined || c.until !== undefined || c.what.ref !== 'each' || !same(c.to, { zone: 'library', endChosenBy: { ref: 'you' } })) return null;
  const pool = groupPool(a.from);
  if (pool === null || pool.desc !== null) return null;
  const rest = restOfGroup(c.what.filter);
  if (rest === null || rest.chosen !== a.as || rest.group !== (pool.group as { name: string }).name) return null;
  if (list.slice(i + 3).some((x) => JSON.stringify(x).includes(`"name":"${a.as}"`))) return null;
  const them = K.obj(pool.group, st, 'object');
  if (!them.plural) return null;
  const text = `manifest one of ${them.text}, then put the other on the top or bottom of your library`;
  return { clauses: [acting('you', text, `you ${text}`)], consumed: 3 };
}

export function foldEdhE82(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return manifestOneOfThemOtherTopOrBottom(list, i, st);
}
