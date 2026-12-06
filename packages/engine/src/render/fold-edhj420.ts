/**
 * edh-j-420: the folds of its templates (parser/templates/zz-cloud/edh-j-420.json), called from render/fold.ts#foldAtPlain. Each applies only when every part is exactly what the idiom says.
 * A new fold file never imports a value from render/fold.ts (an import cycle).
 *
 * `playerSearchesNamedHand` (CR 701.23a-b, 701.20a, 201.2, 400.3; Auditore Ambush, eff.edhj420.player.searches.libraryGraveyard.named.hand): "Target player searches their library and/or graveyard
 * for a card named X, reveals it, and puts it into their hand.": the searcher is another player (a target); the card found goes to its owner's hand.
 * CR cites are from memory: unverified.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function playerSearchesNamedHand(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [s, m] = [list[i], list[i + 1]];
  if (s?.op !== 'search' || m?.op !== 'move' || s.guard !== undefined || m.guard !== undefined) return null;
  if (s.who.ref === 'you' || s.zone !== 'library' || !same(s.alsoZones, ['graveyard']) || s.max !== 1 || s.reveal !== true || s.as === undefined || s.owner !== undefined) return null;
  if (Object.keys(s).some((k) => !['op', 'who', 'zone', 'alsoZones', 'filter', 'max', 'as', 'reveal'].includes(k))) return null;
  if (Object.keys(s.filter).length !== 1 || s.filter.name === undefined) return null;
  if (!same(m.what, { ref: 'bound', name: s.as }) || !same(m.to, { zone: 'hand' }) || m.as !== undefined) return null;
  const subj = K.player(s.who, st, 'subject').text;
  const card = K.np(s.filter, st, { det: 'a', head: 'card' });
  return { clauses: [plain(`${subj} searches their library and/or graveyard for ${card}, reveals it, and puts it into their hand`, { standalone: true })], consumed: 2 };
}

export function foldEdhJ420(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return playerSearchesNamedHand(list, i, st);
}
