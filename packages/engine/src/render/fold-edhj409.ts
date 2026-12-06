/**
 * edh-j-409: the fold of its template (parser/templates/zz-cloud/edh-j-409.json), called from render/fold.ts#foldAt. It applies only when every part is exactly what the idiom says.
 */
import type { EffectStep } from '../types/ability';
import { acting } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const keysAre = (o: object, keys: string[]): boolean => Object.keys(o).filter((k) => (o as Record<string, unknown>)[k] !== undefined).sort().join(',') === [...keys].sort().join(',');

/**
 * `redirectAttackChosenPlayer` (CR 115.1, 506.3, 508.4a, 608.2b; Portal Manipulator, eff.edhj409.redirectAttack.chosenPlayerAndAttackers): "Choose target player and any number of target attacking
 * creatures their opponents control. Those creatures are now attacking that player.": the player and the attacking creatures not controlled by that player are announced together; the creatures
 * then attack that player. Only that exact shape.
 */
function redirectAttackChosenPlayer(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const r = list[i];
  if (r?.op !== 'redirectAttack' || !keysAre(r, ['op', 'what', 'whom']) || r.whom.ref !== 'target' || r.what.ref !== 'target') return null;
  const who = st.specs.get(r.whom.id);
  const what = st.specs.get(r.what.id);
  if (who === undefined || who.kind !== 'player' || who.min !== 1 || who.max !== 1 || !same(who.players, { who: 'any' }) || who.filter !== undefined) return null;
  if (what === undefined || what.kind !== 'object' || what.min !== 0 || what.max !== 'any') return null;
  if (!same(what.filter, { types: ['Creature'], attacking: true, not: { controller: { ref: 'target', id: r.whom.id } } })) return null;
  st.used.add(r.whom.id);
  st.used.add(r.what.id);
  const text = 'choose target player and any number of target attacking creatures their opponents control. those creatures are now attacking that player';
  return { clauses: [acting('x', text, text, { standalone: true })], consumed: 1 };
}

export function foldEdhJ409(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return redirectAttackChosenPlayer(list, i, st);
}
