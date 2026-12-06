/**
 * A-16: "If damage would be dealt to this creature, prevent that damage. Remove a +1/+1 counter from this creature." Damage dealt by several sources at once
 * (two blockers) is prevented, and one counter is removed, not one per source (Phantom Tiger rulings; CR 615.5, 510.2; cited from memory).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '../../src/index';
import { find, findAll, scenario } from '../m3/scenario';
import { runCombat } from '../m4/helpers';

const oc = (name: string, type_line: string, oracle_text: string, power: string, toughness: string) => compileCard({ name, layout: 'normal', mana_cost: '{2}{G}', type_line, oracle_text, colors: ['G'], keywords: [], power, toughness } as unknown as OracleCard);
const TIGER = oc('Phantom Tiger', 'Creature — Cat Spirit', 'This creature enters with two +1/+1 counters on it.\nIf damage would be dealt to this creature, prevent that damage. Remove a +1/+1 counter from this creature.', '1', '0');
const CENTAUR = oc('Phantom Centaur', 'Creature — Centaur Spirit', 'Protection from black\nThis creature enters with three +1/+1 counters on it.\nIf damage would be dealt to this creature, prevent that damage. Remove a +1/+1 counter from this creature.', '2', '0');
const counters = (s: GameState, id: string): number => s.objects[id]?.counters['+1/+1'] ?? 0;

function fight(name: string, n: number, blockers: number): { s: GameState; id: string } {
  const s0 = scenario(['Grizzly Bears'], { defs: [TIGER, CENTAUR], p1: { battlefield: [{ name, counters: { '+1/+1': n } } as never] }, p2: { battlefield: Array(blockers).fill('Grizzly Bears') as string[] } });
  const id = find(s0, name, 'battlefield', 'p1');
  const bears = findAll(s0, 'Grizzly Bears', 'battlefield', 'p2');
  const s = runCombat(s0, { attack: [[id]], block: bears.map((b) => [b, id] as [string, string]), assign: { [id]: (d) => [{ id: bears[0]!, amount: (d as { amount?: number }).amount ?? n + (name === 'Phantom Tiger' ? 1 : 2) }] } });
  return { s, id };
}

describe('A-16: a Phantom loses one counter for one batch of simultaneous damage', () => {
  it('Phantom Tiger with two counters blocked by two Grizzly Bears keeps one counter and survives', () => {
    const { s, id } = fight('Phantom Tiger', 2, 2);
    expect(s.objects[id]?.zone).toBe('battlefield');
    expect(counters(s, id)).toBe(1);
  });
  it('Phantom Centaur with three counters blocked by two Grizzly Bears keeps two', () => {
    const { s, id } = fight('Phantom Centaur', 3, 2);
    expect(counters(s, id)).toBe(2);
  });
  it('one blocker: one counter (unchanged)', () => {
    const { s, id } = fight('Phantom Tiger', 2, 1);
    expect(counters(s, id)).toBe(1);
  });
});
