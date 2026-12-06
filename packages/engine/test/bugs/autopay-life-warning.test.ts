/**
 * Auto pay with mana that hurts (CR 601.2g-h, 119.4): the payment decision says how much life the automatic payment costs and which sources it comes from
 * (`PayCostDecision.autoLife`), for a pain land's colored mana, Mana Confluence's and a horizon land's "Pay 1 life", Ancient Tomb's damage; and nothing when
 * painless mana pays.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard, PayCostDecision } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost = ''): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const ADARKAR = card('Adarkar Wastes', 'Land', '{T}: Add {C}.\n{T}: Add {W} or {U}. Adarkar Wastes deals 1 damage to you.');
const CONFLUENCE = card('Mana Confluence', 'Land', '{T}, Pay 1 life: Add one mana of any color.');
const CANYON = card('Sunbaked Canyon', 'Land', '{T}, Pay 1 life: Add {R} or {W}.\n{1}, {T}, Sacrifice Sunbaked Canyon: Draw a card.');
const TOMB = card('Ancient Tomb', 'Land', '{T}: Add {C}{C}. Ancient Tomb deals 2 damage to you.');
const W1 = card('Test 1W Spell', 'Sorcery', 'You gain 1 life.', '{1}{W}');
const WW = card('Test WW Spell', 'Sorcery', 'You gain 1 life.', '{W}{W}');
const R = card('Test R Spell', 'Sorcery', 'You gain 1 life.', '{R}');
const R2 = card('Test 2R Spell', 'Sorcery', 'You gain 1 life.', '{2}{R}');
const DEFS = [ADARKAR, CONFLUENCE, CANYON, TOMB, W1, WW, R, R2];

function cast(spell: string, battlefield: string[]): GameState {
  const s0 = scenario(['Plains', 'Island', 'Mountain'], { defs: DEFS, p1: { hand: [spell], battlefield } });
  return act(s0, { type: 'cast', player: 'p1', card: find(s0, spell, 'hand', 'p1') });
}
const decision = (s: GameState): PayCostDecision => s.pending as PayCostDecision;
const lifeOf = (s: GameState): number => s.players.find((p) => p.id === 'p1')!.life;

describe('the payment decision says what auto pay costs in life', () => {
  it("{W}{W} with Plains and Adarkar Wastes: the Wastes' {W} is needed, 1 damage, named", () => {
    const s = cast('Test WW Spell', ['Plains', 'Adarkar Wastes']);
    expect(decision(s).autoLife).toEqual({ amount: 1, sources: ['Adarkar Wastes'] });
    expect(lifeOf(answer(s, { kind: 'payCost', auto: true }))).toBe(19);
  });
  it('{1}{W} with Plains and Adarkar Wastes: the Wastes give {C}, no life, nothing said', () => {
    const s = cast('Test 1W Spell', ['Plains', 'Adarkar Wastes']);
    expect(decision(s).autoLife).toBeUndefined();
    expect(lifeOf(answer(s, { kind: 'payCost', auto: true }))).toBe(20);
  });
  it('{R} with Island and Mana Confluence: 1 life, named', () => {
    const s = cast('Test R Spell', ['Island', 'Mana Confluence']);
    expect(decision(s).autoLife).toEqual({ amount: 1, sources: ['Mana Confluence'] });
    expect(lifeOf(answer(s, { kind: 'payCost', auto: true }))).toBe(19);
  });
  it('{R} with Island and Sunbaked Canyon: 1 life, named', () => {
    const s = cast('Test R Spell', ['Island', 'Sunbaked Canyon']);
    expect(decision(s).autoLife).toEqual({ amount: 1, sources: ['Sunbaked Canyon'] });
  });
  it('{R} with Mountain and Mana Confluence: the Mountain pays, nothing said', () => {
    const s = cast('Test R Spell', ['Mountain', 'Mana Confluence']);
    expect(decision(s).autoLife).toBeUndefined();
    expect(lifeOf(answer(s, { kind: 'payCost', auto: true }))).toBe(20);
  });
  it('{2}{R} with Mountain and Ancient Tomb: 2 damage, named', () => {
    const s = cast('Test 2R Spell', ['Mountain', 'Ancient Tomb']);
    expect(decision(s).autoLife).toEqual({ amount: 2, sources: ['Ancient Tomb'] });
    expect(lifeOf(answer(s, { kind: 'payCost', auto: true }))).toBe(18);
  });
});
