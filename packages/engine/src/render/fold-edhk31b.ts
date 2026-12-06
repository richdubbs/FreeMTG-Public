/**
 * edhk31 (Commander group E, part K=1): the fold of its template eff.edhk31.goblinGame (parser/templates/zz-cloud/edh-k-31.json), called from render/fold.ts#foldAt.
 *
 * `goblinGame` (CR 608.2d, 101.4, 119.3, 119.1; Goblin Game): "Each player hides at least one item, then all players reveal them simultaneously. Each player loses life equal to the number of items
 * they revealed. The player who revealed the fewest items then loses half their life, rounded up. If two or more players are tied for fewest, each loses half their life, rounded up." The items
 * are the number each player secretly chose (at least 1). Exactly the steps the template builds, as the whole list.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const ITEMS = 'goblinGameItems';
const STEPS = [
  { op: 'chooseValue', who: { ref: 'each', who: 'player' }, what: 'number', min: 1, secret: true, reveal: true, as: 'items', link: ITEMS },
  { op: 'forEach', over: { ref: 'each', who: 'player' }, as: 'eachPlayer', do: [
    { op: 'loseLife', who: { ref: 'iterating' }, amount: { q: 'chosenNumber', link: ITEMS, of: { ref: 'iterating' } } }] },
  { op: 'forEach', over: { ref: 'choseNumber', link: ITEMS, extreme: 'lowest' }, as: 'fewest', do: [
    { op: 'loseLife', who: { ref: 'iterating' }, amount: { q: 'math', op: 'ceilDiv', args: [{ q: 'life', of: { ref: 'iterating' } }, 2] } }] },
];

export function foldEdhK31B(list: EffectStep[], i: number): Folded | null {
  if (i !== 0 || list.length !== STEPS.length || !same(list, STEPS)) return null;
  const text = 'each player hides at least one item, then all players reveal them simultaneously. each player loses life equal to the number of items they revealed. the player who revealed the fewest items then loses half their life, rounded up. if two or more players are tied for fewest, each loses half their life, rounded up';
  return { clauses: [plain(text, { standalone: true })], consumed: STEPS.length };
}
