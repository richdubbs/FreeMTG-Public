/**
 * The X question lists the total cost for each value of X (CR 601.2b, 601.2f, 107.3a), so the player sees what a value costs before choosing it: Fireball
 * ({X}{R}), Walking Ballista ({X}{X}), Toxic Deluge (X life as an additional cost) and Fireball under Thalia (a cost increase).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, find, scenario } from '../m3/scenario';

function card(name: string, type: string, cost: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const BALLISTA = card('Walking Ballista', 'Artifact Creature — Construct', '{X}{X}', 'Walking Ballista enters with X +1/+1 counters on it.', ['0', '0']);
const DELUGE = card('Toxic Deluge', 'Sorcery', '{2}{B}', 'As an additional cost to cast this spell, pay X life.\nAll creatures get -X/-X until end of turn.');

describe('the X question shows the cost of each value', () => {
  it('Fireball: X = 0 costs {R}, X = 2 costs {2}{R}', () => {
    let s = scenario(['Fireball', 'Mountain'], { p1: { hand: ['Fireball'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
    expect(s.pending).toMatchObject({ kind: 'chooseNumber', min: 0, max: 2, costs: ['{R}', '{1}{R}', '{2}{R}'] });
  });
  it('Walking Ballista: X is paid twice', () => {
    let s = scenario(['Plains'], { p1: { hand: ['Walking Ballista'], battlefield: Array(4).fill('Plains') }, defs: [BALLISTA] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Walking Ballista', 'hand') });
    expect(s.pending).toMatchObject({ kind: 'chooseNumber', min: 0, max: 2 });
    expect((s.pending as { costs?: string[] }).costs?.slice(1)).toEqual(['{2}', '{4}']);
  });
  it('Toxic Deluge: the life is part of the cost', () => {
    let s = scenario(['Swamp'], { p1: { hand: ['Toxic Deluge'], battlefield: Array(3).fill('Swamp') }, defs: [DELUGE] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Toxic Deluge', 'hand') });
    const costs = (s.pending as { costs?: string[] }).costs!;
    expect(costs[3]).toMatch(/^\{2\}\{B\}, pay 3 life$/i);
  });
  it('Fireball under Thalia: the increase is in the cost shown', () => {
    let s = scenario(['Fireball', 'Mountain', 'Thalia, Guardian of Thraben'], { p1: { hand: ['Fireball'], battlefield: Array(4).fill('Mountain') }, p2: { battlefield: ['Thalia, Guardian of Thraben'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand') });
    expect(s.pending).toMatchObject({ kind: 'chooseNumber', min: 0, max: 2, costs: ['{1}{R}', '{2}{R}', '{3}{R}'] });
  });
});
