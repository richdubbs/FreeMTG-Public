/**
 * Pay by hand with a filter ability ("{W/B}, {T}: Add {W}{W}, {W}{B}, or {B}{B}", CR 106.1, 605.3a): the payment answer names a type for each mana one
 * activation adds, so the mixed output can be chosen; the payment question says when an ability adds mana of one type only. CR cites from memory
 * unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type OracleCard, type PayCostDecision } from '../../src/index';
import { act, find, scenario } from '../m3/scenario';
import { answer } from '../cloud/r4-cost/support';

const synthetic = (name: string, type: string, cost: string, text: string): CardDef =>
  compileCard({ name, layout: 'normal', type_line: type, mana_cost: cost, oracle_text: text, colors: [] } as unknown as OracleCard);

const HEATH = synthetic('Test Heath', 'Land', '', '{T}: Add {C}.\n{W/B}, {T}: Add {W}{W}, {W}{B}, or {B}{B}.');
const GOLD = synthetic('Test Gold', 'Sorcery', '{W}{B}', 'Draw a card.');
const LOTUS = synthetic('Test Lotus', 'Artifact', '{0}', '{T}: Add three mana of any one color.');
const BIG = synthetic('Test Big', 'Sorcery', '{W}{U}{B}', 'Draw a card.');
const WHITE = synthetic('Test White', 'Sorcery', '{W}{W}{W}', 'Draw a card.');

describe('CR 106.1, 605.3a: a filter ability paid by hand can add one mana of each type', () => {
  const start = () => scenario(['Swamp'], { defs: [HEATH, GOLD], p1: { hand: ['Test Gold'], battlefield: ['Swamp', 'Test Heath'] } });
  it('Swamp pays the filter, the filter adds {W}{B}, which pays {W}{B}', () => {
    const s = start();
    const pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gold', 'hand', 'p1') });
    expect(pay.pending?.kind).toBe('payCost');
    const d = pay.pending as PayCostDecision;
    const swamp = d.manaSources.find((m) => m.objectId === find(s, 'Swamp', 'battlefield'))!;
    const filter = d.manaSources.find((m) => m.objectId === find(s, 'Test Heath', 'battlefield') && m.manaCost !== undefined)!;
    let after = answer(pay, { kind: 'payCost', auto: false, activations: [
      { objectId: swamp.objectId, abilityKey: swamp.abilityKey },
      { objectId: filter.objectId, abilityKey: filter.abilityKey, colors: ['W', 'B'] },
    ] });
    if (after.pending?.kind === 'payCost') after = answer(after, { kind: 'payCost', auto: true }); // the filter's own {W/B}, from the {B} in the pool
    expect(after.log.some((l) => /pays \{W\}\{B\}(?:\.| by tapping )/.test(l.text))).toBe(true);
  });
  it('a type the filter cannot add is refused', () => {
    const s = start();
    const pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gold', 'hand', 'p1') });
    const d = pay.pending as PayCostDecision;
    const filter = d.manaSources.find((m) => m.manaCost !== undefined)!;
    expect(() => answer(pay, { kind: 'payCost', auto: false, activations: [{ objectId: filter.objectId, abilityKey: filter.abilityKey, colors: ['W', 'G'] }] })).toThrow(/can't produce \{G\}/);
  });
  it('a type the ability cannot add is refused even beyond its mana: [W, B, G] on the filter, [G] on a Swamp', () => {
    const s = start();
    const pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gold', 'hand', 'p1') });
    const d = pay.pending as PayCostDecision;
    const filter = d.manaSources.find((m) => m.manaCost !== undefined)!;
    const swamp = d.manaSources.find((m) => m.objectId === find(s, 'Swamp', 'battlefield'))!;
    expect(() => answer(pay, { kind: 'payCost', auto: false, activations: [{ objectId: swamp.objectId, abilityKey: swamp.abilityKey }, { objectId: filter.objectId, abilityKey: filter.abilityKey, colors: ['W', 'B', 'G'] }] })).toThrow(/can't produce \{G\}/);
    expect(() => answer(pay, { kind: 'payCost', auto: false, activations: [{ objectId: swamp.objectId, abilityKey: swamp.abilityKey, colors: ['G'] }] })).toThrow(/can't produce \{G\}/);
  });
  it('colors must be mana types', () => {
    const s = start();
    const pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gold', 'hand', 'p1') });
    const filter = (pay.pending as PayCostDecision).manaSources.find((m) => m.manaCost !== undefined)!;
    expect(() => answer(pay, { kind: 'payCost', auto: false, activations: [{ objectId: filter.objectId, abilityKey: filter.abilityKey, colors: ['X' as 'W'] }] })).toThrow(/color/);
  });
});

describe('CR 106.1b: the payment question says an ability adds mana of one type only', () => {
  it('"three mana of any one color" is marked oneColor; the filter is not', () => {
    const s = scenario(['Swamp'], { defs: [HEATH, LOTUS, BIG], p1: { hand: ['Test Big'], battlefield: ['Test Lotus', 'Test Heath', 'Swamp'] } });
    const pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Big', 'hand', 'p1') });
    const d = pay.pending as PayCostDecision;
    const lotus = d.manaSources.find((m) => m.objectId === find(s, 'Test Lotus', 'battlefield'))!;
    expect(lotus.oneColor).toBe(true);
    expect(d.manaSources.find((m) => m.manaCost !== undefined)!.oneColor).toBeUndefined();
  });
  it('"any one color" refuses a different type for each mana', () => {
    const s = scenario(['Swamp'], { defs: [LOTUS, WHITE], p1: { hand: ['Test White'], battlefield: ['Test Lotus'] } });
    const pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test White', 'hand', 'p1') });
    const lotus = (pay.pending as PayCostDecision).manaSources.find((m) => m.objectId === find(s, 'Test Lotus', 'battlefield'))!;
    expect(() => answer(pay, { kind: 'payCost', auto: false, activations: [{ objectId: lotus.objectId, abilityKey: lotus.abilityKey, colors: ['W', 'U', 'B'] }] })).toThrow(/one color only/);
  });
});
