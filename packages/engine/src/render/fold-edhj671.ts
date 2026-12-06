/**
 * Commander round edh-j-671: the fold of the steps its templates build (render/fold.ts#foldAt tries `foldEdhJ671` among the other slices' own folds). A fold applies only when every
 * part is exactly what the idiom says. CR cites are from memory (unverified).
 *
 * `chooseThenHalfDamage` (CR 608.2d, 601.2, 120.3, 107.1a; Backdraft, eff.edhj671.choose.playerCastSorceries + eff.edhj671.damage.halfSorceryDamage): "Choose a player who cast one or
 * more sorcery spells this turn. ~ deals damage to that player equal to half the damage dealt by one of those sorcery spells this turn, rounded down."
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const CHOSEN = { ref: 'bound', name: 'chosenPlayer' };

function chooseThenHalfDamage(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const c = list[i];
  const d = list[i + 1];
  if (c?.op !== 'chooseValue' || c.guard !== undefined || c.what !== 'player' || c.as !== 'chosenPlayer' || !same(c.who, { ref: 'you' }) || !same(c.castThisTurn, { types: ['Sorcery'] })) return null;
  if (Object.keys(c).filter((k) => (c as unknown as Record<string, unknown>)[k] !== undefined).sort().join() !== 'as,castThisTurn,op,what,who') return null;
  if (d?.op !== 'damage' || d.guard !== undefined || !same(d.source, { ref: 'self' }) || !same(d.to, CHOSEN)) return null;
  const expected = {
    q: 'math', op: 'floorDiv',
    args: [{ q: 'happenedCount', event: { ev: 'damage', source: { types: ['Sorcery'], stackKind: 'spell', isCard: true, controller: CHOSEN } }, scope: 'turn', per: 'source', sum: 'amount' }, 2],
  };
  if (!same(d.amount, expected)) return null;
  return {
    clauses: [plain('choose a player who cast one or more sorcery spells this turn. ~ deals damage to that player equal to half the damage dealt by one of those sorcery spells this turn, rounded down', { standalone: true })],
    consumed: 2,
  };
}

/** The folds of edh-j-671 (render/fold.ts#foldAt). */
export function foldEdhJ671(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chooseThenHalfDamage(list, i, st);
}
