/**
 * edh-k-4 folds: shapes only the round's own templates build (parser/templates/zz-cloud/edh-k-4.json).
 *
 * `allButOneBottomRandomDraw` (CR 701.20e, 608.2c-d, 401.4, 121.1; Aladdin's Lamp, eff.edhk4.seen.allButOne.bottomRandom.draw): "Put all but one of them on the bottom of your library in a random
 * order, then draw a card.": you choose one card of the group just looked at (any card of it: no description), the others of the group go to the bottom in a random order, then you draw a
 * card. Only that exact shape, with nothing after it reading the choice.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import { groupPool, restOfGroup } from './refs';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const bare = (x: Extract<EffectStep, { op: 'move' }>): boolean => x.guard === undefined && x.as === undefined && x.until === undefined && x.link === undefined && x.remember === undefined;

function allButOneBottomRandomDraw(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, m, d] = [list[i], list[i + 1], list[i + 2]];
  if (a?.op !== 'chooseObjects' || m?.op !== 'move' || d?.op !== 'draw' || a.as === undefined || !same(a.who, { ref: 'you' }) || a.min !== 1 || a.max !== 1) return null;
  if (a.random === true || a.guard !== undefined || a.distinct !== undefined || a.groupLimit !== undefined || a.perPlayer !== undefined || a.startingWith !== undefined) return null;
  if (!bare(m) || m.what.ref !== 'each' || !same(m.to, { zone: 'library', position: 'bottom', order: 'random' })) return null;
  if (d.guard !== undefined || d.count !== 1 || !same(d.who, { ref: 'you' }) || Object.keys(d).some((k) => !['op', 'who', 'count'].includes(k))) return null;
  const pool = groupPool(a.from);
  if (pool === null || pool.desc !== null || pool.group.ref !== 'bound') return null;
  const rest = restOfGroup(m.what.filter);
  if (rest === null || rest.chosen !== a.as || rest.group !== pool.group.name) return null;
  if (list.slice(i + 3).some((x) => JSON.stringify(x).includes(`"name":"${a.as}"`))) return null;
  const them = K.obj(pool.group, st, 'object');
  if (!them.plural) return null;
  return { clauses: [plain(`put all but one of ${them.text} on the bottom of your library in a random order, then draw a card`, { closesScope: true })], consumed: 3 };
}

export function foldEdhK4(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return allButOneBottomRandomDraw(list, i, st);
}
