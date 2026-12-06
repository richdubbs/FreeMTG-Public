/**
 * "A spell (or ability) that can target only Walls" (CR 115.1, 601.2c, 113.1; Wall of Shadows): every target the spell or ability could choose, by its own text, is
 * an object of the kind the filter names. Read from the target specs of the stack object: each one must be an object spec whose filter requires every type, subtype
 * and supertype the filter names. Fails closed: a modal spell whose modes are not chosen yet, a spec that may be a player or any object, or a filter with a field other than the three
 * above, never matches; an object with no target spec at all can target nothing, so it does not match either.
 */
import type { EffectProgram, ObjectFilter, TargetSpec } from '../types/ability';
import type { GameObject, GameState } from '../types/state';
import { modeInstances } from './mode-instances';

const ONLY_KEYS: ReadonlySet<string> = new Set(['types', 'subtypes', 'supertypes']);

/** The filter's list is an "any of" list (types: Creature or Land): every entry must be one the kind names, or (subtypes) the spec must require all of them. */
function listOk(want: readonly string[] | undefined, any: readonly string[] | undefined, all?: readonly string[]): boolean {
  if (want === undefined || want.length === 0) return true;
  if (all !== undefined && want.every((w) => all.includes(w))) return true;
  return any !== undefined && any.length > 0 && any.every((a) => want.includes(a));
}

function specOnly(spec: TargetSpec, only: ObjectFilter): boolean {
  if (spec.kind !== 'object' || spec.filter === undefined || spec.filter.anyOf !== undefined || spec.players !== undefined) return false;
  const f = spec.filter;
  return listOk(only.types, f.types) && listOk(only.subtypes, f.subtypes, f.allSubtypes) && listOk(only.supertypes, f.supertypes);
}

type ProgramsOf = (s: GameState, o: GameObject) => EffectProgram[] | null;
let programsOf: ProgramsOf = () => null; // set by rules/can-target-only-programs.ts (kept apart so this file, read by rules/filter.ts, imports no ability machinery); unset: fail closed
export function setProgramsOf(f: ProgramsOf): void { programsOf = f; }

export function canTargetOnlyOk(s: GameState, o: GameObject | undefined, only: ObjectFilter): boolean {
  if (o === undefined || Object.entries(only).some(([k, v]) => v !== undefined && !ONLY_KEYS.has(k))) return false;
  const programs = programsOf(s, o);
  if (programs === null) return false;
  if (o.stack?.splice !== undefined && o.stack.splice.length > 0) return false;
  // CR 601.2b, 700.2: the modes are chosen before the targets, so a modal spell has the text of the chosen modes (and its own targets); modes not yet chosen: fail closed
  const specs: TargetSpec[] = [];
  for (const p of programs) {
    if (p.modes !== undefined) {
      const picked = modeInstances(p, o.stack?.modes);
      if (picked.length === 0 || picked.some((m) => m === undefined)) return false;
      for (const m of picked) specs.push(...m!.program.targets);
    }
    specs.push(...p.targets);
  }
  return specs.length > 0 && specs.every((sp) => specOnly(sp, only));
}
