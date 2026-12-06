/**
 * edh-m-2 (CR 608.2, 701.8a; Equinox, rulings 2004-10-04): the finder behind the condition `spellWouldDestroy`, "if it would destroy a land you control". The spell is read as it is on the stack
 * now: its chosen modes and its chosen targets. Only a plain instruction counts, a `destroy` step with no condition of its own whose object is a chosen target or "each" matching permanent
 * (a spell that destroys only if a choice is made, only after another condition, or by chance, is not counted, as the rulings say; neither is damage or a sacrifice, which destroy nothing
 * by an instruction of the spell).
 */
import type { EffectProgram, ObjectFilter, ObjRef } from '../../types/ability';
import type { GameObject } from '../../types/state';
import { modeInstances } from '../../rules/mode-instances';
import { charsOfObject } from '../../rules/characteristics';
import { findObjects, matchesFilter } from '../../rules/filter';
import { filterCtxOf, installSpellDestroyFinder } from '../refs';
import { targetSpecsOf } from './tokens-copy';
import { CLEAVE, effectFor } from '../cleave';

installSpellDestroyFinder((cx, spell, filter: ObjectFilter) => {
  const info = spell.stack;
  if (spell.kind === 'ability' || spell.zone !== 'stack' || info === undefined || info.fused || (info.splice?.length ?? 0) > 0) return false;
  const specs = targetSpecsOf(cx, spell);
  if (specs === null) return false;
  const s = cx.g.s;
  // the spell's programs as it was announced: each spell ability's own steps and the steps of the modes chosen for it (CR 700.2)
  const programs: EffectProgram[] = [];
  for (const a of charsOfObject(s, spell).abilities) {
    if (a.def.kind !== 'spell') continue;
    const p = effectFor(a.def, info.costsPaid.alternative === CLEAVE);
    if (p.modes) for (const inst of modeInstances(p, info.modes)) if (inst) programs.push(inst.program);
    programs.push(p);
  }
  const mine = filterCtxOf(cx); // "a land you control" is the controller of the ability that asks
  const isMatch = (o: GameObject | undefined): boolean => o !== undefined && o.zone === 'battlefield' && matchesFilter(s, o, filter, mine);
  const spellsCtx = { ...mine, you: spell.controller, sourceId: spell.id }; // "destroy all lands you control" is read for the spell's controller
  // an object reference of a destroy step: a chosen target, "each" matching permanent, or a union of those ("destroy target creature and target land"); a filter that names another object
  // (a target, a shared name) is not read here, so such a spell is not counted
  const reaches = (what: ObjRef): boolean => {
    if (what.ref === 'union') return what.of.some(reaches);
    if (what.ref === 'target') {
      const i = specs.findIndex((sp) => sp.id === what.id);
      return (info.targets[i] ?? []).some((t) => t.kind === 'object' && isMatch(s.objects[t.id]));
    }
    if (what.ref === 'each' && 'filter' in what && !JSON.stringify(what.filter).includes('"ref"')) return findObjects(s, what.filter, spellsCtx).some(isMatch);
    return false;
  };
  for (const p of programs) {
    for (const step of p.steps) {
      if (step.op !== 'destroy' || step.guard !== undefined) continue;
      if (reaches(step.what)) return true;
    }
  }
  return false;
});
