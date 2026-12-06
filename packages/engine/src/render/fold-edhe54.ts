/**
 * edh-e-54 (Commander group E): the folds of its templates (parser/templates/zz-cloud/edh-e-54.json), called from render/fold.ts#foldAt. Each applies only when every part
 * is exactly what the idiom says.
 *
 * `losesLifeAndDiscardsEqual` (CR 119.3, 701.9a, 608.2h; Blim, Comedic Genius, eff.edhe54.player.losesLifeAndDiscardsEqualToNumber): "Each player loses life and discards cards equal to the
 * number of permanents they control but don't own.": a loss of life and a discard of one player (or group), both by the same count of objects, said as one sentence.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const keysOf = (x: object): string[] => Object.keys(x).filter((k) => (x as Record<string, unknown>)[k] !== undefined);

function losesLifeAndDiscardsEqual(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'loseLife' || b?.op !== 'discard') return null;
  if (keysOf(a).some((k) => !['op', 'who', 'amount'].includes(k)) || keysOf(b).some((k) => !['op', 'who', 'count'].includes(k))) return null;
  if (!same(a.who, b.who) || typeof a.amount !== 'object' || a.amount.q !== 'count' || !same(a.amount, b.count)) return null;
  const who = K.player(a.who, st, 'subject');
  const n = K.qty(a.amount, st);
  const text = who.person === 'sg' ? `${who.text} loses life and discards cards equal to ${n}` : `${who.text} lose life and discard cards equal to ${n}`;
  return { clauses: [plain(text, { standalone: true })], consumed: 2 };
}

export function foldEdhE54(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return losesLifeAndDiscardsEqual(list, i, st);
}
