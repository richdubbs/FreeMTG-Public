/**
 * CR 506.5, 508.1c-d: "can only attack alone" is a restriction the requirement count obeys. Under Grand Melee ("All creatures attack each combat if able")
 * a creature that can only attack alone and another creature can't both attack, so the most requirements that can be obeyed is 1: one of them attacks
 * alone, and no attack at all is refused. The requirements stay enforced (no longer left for the player to check).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type DeclareAttackersDecision, type GameState, type OracleCard } from '@openmtg/engine';
import { find, scenario } from '../m3/scenario';
import { toDeclareAttackers } from '../m4/helpers';

const def = (name: string, text: string, type = 'Creature — Giant', p: string | undefined = '3', t: string | undefined = '3') =>
  compileCard({ layout: 'normal', name, mana_cost: '{3}{R}', type_line: type, oracle_text: text, colors: ['R'], ...(p ? { power: p, toughness: t } : {}) } as OracleCard);
const defs = [
  def('Test Lone Giant', 'This creature can only attack alone.'),
  def('Test Plain Giant', ''),
  def('Grand Melee', 'All creatures attack each combat if able.\nAll creatures block each combat if able.', 'Enchantment', undefined, undefined),
];

function start(): GameState {
  return toDeclareAttackers(scenario([], { defs, p1: { battlefield: [{ name: 'Test Lone Giant', since: 0 }, { name: 'Test Plain Giant', since: 0 }, 'Grand Melee'] } }));
}
const declare = (s: GameState, ids: string[]) => applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'declareAttackers', attacks: ids.map((attacker) => ({ attacker, defender: 'p2' })) } } as never);

describe('10-63: Grand Melee with a creature that can only attack alone', () => {
  it('enforces the requirements: obey 1 of 2, the example is one attacker alone, nothing left unchecked', () => {
    const s = start();
    const d = s.pending as DeclareAttackersDecision;
    expect(d.mustObey).toBe(1);
    expect(d.obeying?.length).toBe(1);
    expect((d.unchecked ?? []).map((u) => u.text).join(' ')).not.toMatch(/only attack alone/);
  });
  it('no attack is refused; either creature alone is accepted; both together are refused', () => {
    const s = start();
    const lone = find(s, 'Test Lone Giant', 'battlefield');
    const plain = find(s, 'Test Plain Giant', 'battlefield');
    expect(JSON.stringify(declare(s, []).error)).toMatch(/obeys 0 of the requirements, but 1 can be obeyed/);
    expect(declare(s, [lone]).error).toBeUndefined();
    expect(declare(s, [plain]).error).toBeUndefined();
    expect(JSON.stringify(declare(s, [lone, plain]).error)).toMatch(/can only attack alone/);
  });
});
