/**
 * edh-k-5: the folds of its templates (parser/templates/zz-cloud/edh-k-5.json), called from render/fold.ts#foldAt. Every fold compares the whole step JSON, so the card's words are printed
 * for that program only.
 *
 * `activePlayerAttacksThenDestroyIdleNonWalls` (CR 508.1d, 611.2c, 603.7, 302.6, 701.8a; eff.edhk5.activePlayerAttacksIfAble.nextEnd.destroyIdleNonWalls; Siren's Call): "Creatures the
 * active player controls attack this turn if able. At the beginning of the next end step, destroy all non-Wall creatures that player controls that didn't attack this turn. Ignore this
 * effect for each creature the player didn't control continuously since the beginning of the turn.": the creatures of the active player must attack this turn if able; at the next end
 * step the non-Wall creatures that player controls and has controlled continuously since the turn began, and that did not attack this turn, are destroyed.
 */
import type { EffectStep, ObjRef } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const ACTIVE_CREATURES = { types: ['Creature'], controller: { ref: 'active' } };
const IDLE_NON_WALLS = { types: ['Creature'], notSubtypes: ['Wall'], controller: { ref: 'active' }, attackedThisTurn: false, controlledSinceTurnStart: true };

function activePlayerAttacksThenDestroyIdleNonWalls(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const e = list[i];
  const d = list[i + 1];
  if (e === undefined || d === undefined) return null;
  if (!same(e, { op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'restrict', subject: { ref: 'each', filter: ACTIVE_CREATURES }, mode: 'mustIfAble', action: 'attack' }] })) return null;
  if (!same(d, { op: 'delay', when: { at: 'step', step: 'end', next: true }, do: [{ op: 'destroy', what: { ref: 'each', filter: IDLE_NON_WALLS } }] })) return null;
  return {
    clauses: [
      plain('creatures the active player controls attack this turn if able', { standalone: true }),
      plain("at the beginning of the next end step, destroy all non-wall creatures that player controls that didn't attack this turn", { standalone: true }),
      plain("ignore this effect for each creature the player didn't control continuously since the beginning of the turn", { standalone: true }),
    ],
    consumed: 2,
  };
}

/**
 * `exileAndReturnItNextEnd` (CR 406.3, 400.7, 603.7, 610.3c; eff.edhk5.exile.andReturnItNextEnd; Frenetic Sliver): "Exile <object> and return it to the battlefield under its owner's control at
 * the beginning of the next end step.": the object is exiled now; the card that move put into exile returns at the next end step (a new object, CR 400.7). The move's name is the template's own.
 */
function exileAndReturnItNextEnd(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const m = list[i];
  const d = list[i + 1];
  if (m?.op !== 'move' || d?.op !== 'delay' || m.as !== 'flickerBack' || !same(m.to, { zone: 'exile' })) return null;
  if (!same(d, { op: 'delay', when: { at: 'step', step: 'end', next: true }, do: [{ op: 'move', what: { ref: 'bound', name: 'flickerBack' }, to: { zone: 'battlefield', controller: 'owner' } }], capture: ['flickerBack'] })) return null;
  const what = K.obj(m.what as ObjRef, st, 'object').text;
  return { clauses: [plain(`exile ${what} and return it to the battlefield under its owner's control at the beginning of the next end step`, { standalone: true })], consumed: 2 };
}

export function foldEdhK5(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return activePlayerAttacksThenDestroyIdleNonWalls(list, i, st) ?? exileAndReturnItNextEnd(list, i, st);
}
