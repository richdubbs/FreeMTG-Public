/** The target programs of a spell or ability on the stack, for `canTargetOnly` (rules/can-target-only.ts, CR 115.1, 601.2c). */
import type { EffectProgram } from '../types/ability';
import type { GameObject, GameState } from '../types/state';
import { abilityDefOnStack } from './abilities';
import { auraTargetProgram } from './attachment';
import { charsOfObject } from './characteristics';
import { setProgramsOf } from './can-target-only';

setProgramsOf((s: GameState, o: GameObject): EffectProgram[] | null => {
  if (o.zone !== 'stack' || o.stack === undefined) return null;
  if (o.kind === 'ability') {
    const def = abilityDefOnStack(s, o);
    return def !== undefined && 'effect' in def && def.effect !== undefined ? [def.effect] : null;
  }
  if (o.stack.fused === true) return null;
  const c = charsOfObject(s, o);
  const aura = auraTargetProgram(c);
  return [...(aura ? [aura] : []), ...c.abilities.flatMap((a) => (a.def.kind === 'spell' ? [a.def.effect] : []))];
});
