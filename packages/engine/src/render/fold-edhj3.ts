/**
 * edh-j-3 (group B/D, part 3): the fold of its template (parser/templates/zz-cloud/edh-j-3.json), called from render/fold.ts#foldAt. It applies only when every part is exactly
 * what the idiom says.
 *
 * `thisAndNextTurnNoAttackNoTargets` (CR 508.1, 115.1, 602.2b, 611.2a, 500.1; Peace Talks, eff.edhj3.thisAndNextTurn.noAttack.noTargets.spellsActivated): "This turn and next turn,
 * creatures can't attack, and players and permanents can't be the targets of spells or activated abilities.": the same three restrictions twice, for this turn (`endOfTurn`) and for the
 * next turn of the game (`duringNextTurn` with `any`).
 */
import type { Duration, EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const OTHER = { anyOf: [{ stackKind: 'spell' }, { stackKind: 'activatedAbility' }] };
const RESTRICTIONS = [
  { s: 'restrict', subject: { ref: 'each', filter: { types: ['Creature'] } }, mode: 'cant', action: 'attack' },
  { s: 'restrict', subject: { ref: 'each', who: 'player' }, mode: 'cant', action: 'beTargeted', other: OTHER },
  { s: 'restrict', subject: { ref: 'each', filter: {} }, mode: 'cant', action: 'beTargeted', other: OTHER },
];

function thisAndNextTurnNoAttackNoTargets(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'effect' || b?.op !== 'effect' || a.guard !== undefined || b.guard !== undefined || a.as !== undefined || b.as !== undefined) return null;
  if (!same(a.duration, { d: 'endOfTurn' } satisfies Duration) || !same(b.duration, { d: 'duringNextTurn', any: true } satisfies Duration)) return null;
  if (!same(a.effects, RESTRICTIONS) || !same(b.effects, RESTRICTIONS)) return null;
  return {
    clauses: [plain("this turn and next turn, creatures can't attack, and players and permanents can't be the targets of spells or activated abilities", { standalone: true })],
    consumed: 2,
  };
}

export function foldEdhJ3(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return thisAndNextTurnNoAttackNoTargets(list, i, st);
}
