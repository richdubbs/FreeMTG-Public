/**
 * edh-j-612 (Oracle en-Vec): the fold of its template (parser/templates/zz-cloud/edh-j-612.json), called from render/fold.ts#foldAt. It applies only when every part is exactly what the idiom says.
 *
 * `chosenForcedAttackThenDestroy` (CR 508.1d, 608.2d, 611.2a, 603.7a; eff.edhj612.playerChoosesAny.nextTurnForcedAttack.destroyIdle): "Target opponent chooses any number of creatures they control.
 * During that player's next turn, the chosen creatures attack if able, and other creatures can't attack. At the beginning of that turn's end step, destroy each of the chosen creatures
 * that didn't attack this turn.": a player's own choice of some of their creatures (`chooseObjects`), one lasting effect through that player's next turn (the chosen creatures must attack,
 * every other creature can't), and a delayed trigger at the end step of that turn that destroys the chosen creatures that did not attack.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function chosenForcedAttackThenDestroy(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, e, d] = [list[i], list[i + 1], list[i + 2]];
  if (c?.op !== 'chooseObjects' || e?.op !== 'effect' || d?.op !== 'delay' || c.as === undefined) return null;
  if (c.guard !== undefined || e.guard !== undefined || d.guard !== undefined || e.as !== undefined || d.as !== undefined) return null;
  const who = c.who;
  if (who.ref !== 'target' || c.min !== 0 || c.max !== 'any' || c.from.ref !== 'each' || !same(c.from.filter, { types: ['Creature'], controller: who })) return null;
  if (!same(Object.keys(c).sort(), ['as', 'from', 'max', 'min', 'op', 'who'])) return null;
  const chosen = { ref: 'bound', name: c.as };
  if (!same(e.duration, { d: 'duringNextTurn', whose: who }) || !same(Object.keys(e).sort(), ['duration', 'effects', 'op'])) return null;
  if (!same(e.effects, [
    { s: 'restrict', subject: chosen, mode: 'mustIfAble', action: 'attack' },
    { s: 'restrict', subject: { ref: 'each', filter: { types: ['Creature'], not: { is: chosen } } }, mode: 'cant', action: 'attack' },
  ])) return null;
  if (!same(d.when, { at: 'step', step: 'end', turn: 'later', whose: who }) || !same(d.do, [{ op: 'destroy', what: { ref: 'each', filter: { is: chosen, attackedThisTurn: false } } }]) || !same(d.capture, [c.as])) return null;
  if (!same(Object.keys(d).sort(), ['capture', 'do', 'op', 'when'])) return null;
  const p = K.player(who, st, 'subject');
  return {
    clauses: [
      plain(`${p.text} chooses any number of creatures they control`, { standalone: true }),
      plain("during that player's next turn, the chosen creatures attack if able, and other creatures can't attack", { standalone: true }),
      plain("at the beginning of that turn's end step, destroy each of the chosen creatures that didn't attack this turn", { standalone: true }),
    ],
    consumed: 3,
  };
}

/** The fold of edh-j-612 (render/fold.ts#foldAt). */
export function foldEdhJ612(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return chosenForcedAttackThenDestroy(list, i, st);
}
