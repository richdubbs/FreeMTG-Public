/**
 * edh-e-60 (Commander group E, rest 2/3): the folds of its templates (parser/templates/zz-cloud/edh-e-60.json), called from render/steps.ts#foldHere (they print other steps through
 * the renderer, handed in as `deps`: render/steps.ts imports render/fold.ts, so a value import of either here would make an import cycle). Each applies only when every part is exactly
 * what the idiom says.
 *
 * `groupPumpThenOtherCreatures` (CR 611.2a, 611.2c, 613.4c, 608.2c; In Oketra's Name; template eff.edhe60.pump.group.thenOtherCreatures): "Zombies you control get +2/+1 until end of turn. Other
 * creatures you control get +1/+1 until end of turn.": two resolved pumps, the second of the creatures you control that the first group leaves out (the filter of the first, negated).
 */
import type { EffectStep } from '../types/ability';
import { fragment, plain, type Clause } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { firstAlt } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The renderer's own functions, handed in by render/steps.ts. */
export interface FoldDeps {
  clause: (step: EffectStep, st: RenderState) => Clause;
}

function groupPumpThenOtherCreatures(list: EffectStep[], i: number, st: RenderState, { clause }: FoldDeps): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'effect' || b?.op !== 'effect' || a.guard !== undefined || b.guard !== undefined || a.as !== undefined || b.as !== undefined) return null;
  if (a.effects.length !== 1 || b.effects.length !== 1 || a.duration === undefined || b.duration === undefined) return null;
  const [ea, eb] = [a.effects[0]!, b.effects[0]!];
  if (ea.s !== 'continuous' || eb.s !== 'continuous' || ea.cda !== undefined || eb.cda !== undefined || ea.affects.ref !== 'each' || eb.affects.ref !== 'each') return null;
  if (!('filter' in ea.affects) || !('filter' in eb.affects)) return null;
  if (!same(eb.affects.filter, { types: ['Creature'], controller: 'you', not: ea.affects.filter })) return null;
  // the first group must itself be creatures you control (a group the others are "other" than)
  if (ea.affects.filter.controller !== 'you') return null;
  if (ea.mods.length !== 1 || eb.mods.length !== 1 || ea.mods[0]!.layer !== '7c' || eb.mods[0]!.layer !== '7c') return null;
  const first = clause(a, st);
  const rest: EffectStep = { ...b, effects: [{ ...eb, affects: { ref: 'each', filter: { types: ['Creature'], controller: 'you' } } }] };
  const second = firstAlt(fragment(clause(rest, st))); // (the first reading of each group of alternatives: "creatures you control get +1/+1 until end of turn")
  if (!second.startsWith('creatures you control ')) return null;
  return { clauses: [first, plain(`other ${second}`, { standalone: true })], consumed: 2 };
}

/**
 * `damageUnlessPaysThenLess` (CR 118.12, 120.3, 608.2c; Rhystic Lightning; template eff.edhe60.damage.unlessPays.thenLess): "~ deals 4 damage to any target unless that permanent's controller or that
 * player pays {2}. If they do, ~ deals 2 damage to the permanent or player.": one payment by the target's controller (or the player itself); if it is made, the source deals the smaller amount to the
 * same target, if not, the larger. Exactly that pay step: both branches one damage from the source to the one target, fixed amounts.
 */
function damageUnlessPaysThenLess(list: EffectStep[], i: number, st: RenderState, { clause }: FoldDeps): Folded | null {
  const p = list[i];
  if (p?.op !== 'pay' || p.guard !== undefined || p.as !== undefined || p.then?.length !== 1 || p.else?.length !== 1 || p.times !== undefined || p.upTo !== undefined || p.mandatory !== undefined || p.everyPlayer !== undefined) return null;
  const [yes, no] = [p.then[0]!, p.else[0]!];
  if (yes.op !== 'damage' || no.op !== 'damage' || yes.guard !== undefined || no.guard !== undefined || typeof yes.amount !== 'number' || typeof no.amount !== 'number') return null;
  if (!same(yes.source, { ref: 'self' }) || !same(no.source, { ref: 'self' }) || !same(yes.to, no.to) || yes.to.ref !== 'target') return null;
  const spec = st.specs.get(yes.to.id);
  if (spec?.kind !== 'anyTarget' || !same(p.who, { ref: 'controllerOf', object: yes.to, orPlayer: true })) return null;
  const first = clause({ ...p, then: undefined } as EffectStep, st);
  const self = K.obj({ ref: 'self' }, st, 'subject').text;
  return { clauses: [{ ...first, imp: `${first.imp}. if they do, ${self} deals ${yes.amount} damage to the permanent or player`, sub: `${first.sub}. if they do, ${self} deals ${yes.amount} damage to the permanent or player`, standalone: true }], consumed: 1 };
}

/**
 * `pumpTargetIfControllerHasNoOtherCreatures` (CR 611.2a, 613.4c, 608.2c, 109.4; Skulking Killer; template eff.edhe60.pump.target.ifControllerNoOtherCreatures): "target creature an opponent controls gets -2/-2 until end of
 * turn if that opponent controls no other creatures.": a resolved pump of the target, guarded by the number of creatures its controller controls, other than it, being zero. Exactly that guard.
 */
function pumpTargetIfControllerHasNoOtherCreatures(list: EffectStep[], i: number, st: RenderState, { clause }: FoldDeps): Folded | null {
  const e = list[i];
  if (e?.op !== 'effect' || e.guard === undefined || e.as !== undefined || e.effects.length !== 1) return null;
  const ce = e.effects[0]!;
  if (ce.s !== 'continuous' || ce.cda !== undefined || ce.affects.ref !== 'target' || ce.mods.length !== 1 || ce.mods[0]!.layer !== '7c') return null;
  const t = ce.affects;
  const guard = { cond: 'compare', left: { q: 'count', of: { ref: 'each', filter: { types: ['Creature'], controller: { ref: 'controllerOf', object: t }, not: { is: t } } } }, op: '==', right: 0 };
  if (!same(e.guard, guard)) return null;
  const { guard: _guard, ...bare } = e;
  const c = clause(bare as EffectStep, st);
  const tail = ' if that opponent controls no other creatures';
  return { clauses: [{ ...c, imp: `${c.imp}${tail}`, sub: `${c.sub}${tail}`, standalone: true }], consumed: 1 };
}

/** The folds of edh-e-60 (render/steps.ts#foldHere). */
export function foldEdhE60(list: EffectStep[], i: number, st: RenderState, deps: FoldDeps): Folded | null {
  return groupPumpThenOtherCreatures(list, i, st, deps) ?? damageUnlessPaysThenLess(list, i, st, deps) ?? pumpTargetIfControllerHasNoOtherCreatures(list, i, st, deps);
}
