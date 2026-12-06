/**
 * edh-e-157 sentence join (parser/lower/ability.ts#buildProgram; The Howling Abomination; CR 608.2c, 603.2): "Whenever ~ becomes the target of a spell, it gets +2/+2 until end of turn and
 * deals 2 damage to each opponent." In a trigger of the source becoming the target of a spell, "it" has two compatible antecedents (the creature and the spell, design 6.4), but the
 * spell has no power or toughness and deals no damage: the pump-and-damage sentence is about the creature. Only that exact trigger and sentence ("it gets {pt} {dur} and deals ..."): the
 * "it" is read as the source, "~ gets ..." (eff.r4static.self.pump.damage). Any other trigger leaves the sentence as it is.
 */
import type { TriggerDef } from '../../types/ability';
import type { Tok } from '../holes/tok';

export function joinEdhE157<P extends { tokens: Tok[] }>(pieces: readonly P[], trigger: TriggerDef | undefined): P[] {
  const on = trigger?.on;
  const e = on?.length === 1 ? (on[0] as unknown as Record<string, unknown>) : undefined;
  const own = e !== undefined && e['ev'] === 'becomes' && e['what'] === 'targeted' && JSON.stringify(e['object']) === '{"self":true}' && JSON.stringify(e['by']) === '{"stackKind":"spell"}' && Object.keys(e).length === 4;
  if (!own) return [...pieces];
  return pieces.map((p) => {
    const t = p.tokens;
    if (t[0]?.norm !== 'it' || t[1]?.norm !== 'gets' || !t.some((x) => x.norm === 'deals')) return p;
    return { ...p, tokens: [{ ...t[0], kind: 'SELF' as Tok['kind'], norm: '~' }, ...t.slice(1)] };
  });
}
