/**
 * edh-j-667: the folds of its templates (parser/templates/zz-cloud/edh-j-667.json), called from render/fold.ts#foldAt. A new fold-*.ts never imports a value from fold.ts.
 *
 * Space Beleren's three loyalty abilities (CR 702.158, from memory, unverified): each is the sector assignment the keyword makes first (`assignSectors`, which Oracle does not print in the
 * ability: the reminder text of "Space sculptor" says it) followed by the ability's own instruction. Only these exact shapes.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const CHOOSE = { op: 'chooseValue', who: { ref: 'you' }, what: 'option', options: ['alpha', 'beta', 'gamma'], as: 'sector', link: 'sector' };
const IN_CHOSEN = { types: ['Creature'], chosen: { link: 'sector', quality: 'sector' } };

export function foldEdhJ667(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  if (list[i]?.op !== 'assignSectors' || Object.keys(list[i]!).length !== 1) return null;
  const [a, b] = [list[i + 1], list[i + 2]];
  const later = (n: number): boolean => list.slice(i + n).some((x) => JSON.stringify(x).includes('"sector"') || JSON.stringify(x).includes('"assignSectors"'));
  if (a?.op === 'effect' && same(a, { op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'restrict', subject: { ref: 'each', filter: { types: ['Creature'] } }, mode: 'cant', action: 'beBlocked', sameSector: true }] })) {
    if (later(2)) return null;
    return { clauses: [plain('creatures in each sector can be blocked this turn only by creatures in the same sector', { standalone: true })], consumed: 2 };
  }
  if (!same(a, CHOOSE) || later(3)) return null;
  if (same(b, { op: 'putCounters', on: { ref: 'each', filter: IN_CHOSEN }, kind: '+1/+1', count: 1 })) {
    return { clauses: [plain('put a +1/+1 counter on each creature in the sector of your choice', { standalone: true })], consumed: 3 };
  }
  if (same(b, { op: 'destroy', what: { ref: 'each', filter: IN_CHOSEN } })) {
    return { clauses: [plain('destroy all creatures in the sector of your choice', { standalone: true })], consumed: 3 };
  }
  return null;
}
