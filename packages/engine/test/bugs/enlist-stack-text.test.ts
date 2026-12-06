/**
 * Enlist (CR 702.154a): "As this creature attacks, you may tap a nonattacking creature you control without summoning sickness. When you do, add its power to this
 * creature's until end of turn." The reflexive trigger that adds the power says so on the stack and in the trigger-order list, instead of a bare "Reflexive triggered
 * ability of <name>." the player cannot read.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, find, life, pass, scenario } from '../m3/scenario';

function card(name: string, text: string, pt: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{2}', type_line: 'Creature — Human Soldier', oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const ENLISTER = card('Test Enlister', 'Enlist (As this creature attacks, you may tap a nonattacking creature you control without summoning sickness. When you do, add its power to this creature\'s until end of turn.)', ['2', '2']);
const HELPER = card('Test Helper', '', ['3', '3']);

describe('Enlist: the reflexive trigger says what it does', () => {
  it('CR 702.154a, 603.12: the stack item reads as the enlist bonus, and the attacker deals 2 + 3 damage', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Test Enlister', 'Test Helper'] }, defs: [ENLISTER, HELPER] });
    for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    const attacker = find(s, 'Test Enlister', 'battlefield', 'p1');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker, defender: 'p2' }] } as DecisionAnswer);
    expect(s.pending?.kind).toBe('chooseObjects');
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Test Helper', 'battlefield', 'p1')] });
    const top = s.objects[s.zones.stack[s.zones.stack.length - 1]!]!;
    const text = (top.stack as { inline?: { text?: string } } | undefined)?.inline?.text ?? '';
    expect(text).not.toMatch(/^Reflexive triggered ability/);
    expect(text).toMatch(/Enlist/);
    expect(text).toMatch(/power/);
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.zones.stack).toHaveLength(0);
    for (let i = 0; i < 12 && life(s, 'p2') === 20; i++) s = pass(s);
    expect(life(s, 'p2')).toBe(15); // 2 + the helper's 3 power, unblocked
  });
});
