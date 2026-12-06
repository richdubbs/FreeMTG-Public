/** Pay by hand (CR 601.2h, 605.3a): the "Chosen:" mana of a filter ability is what it adds, after its own mana cost took mana picked before it. */
import { describe, expect, it } from 'vitest';
import type { PayCostDecision } from '@openmtg/engine';
import { chosenMana } from '../../src/prompts/payCost';

const SOURCES: PayCostDecision['manaSources'] = [
  { objectId: 'grave', abilityKey: 'b', label: 'Watery Grave: {T}: Add {B}.', produces: ['B'] },
  { objectId: 'heath', abilityKey: 'f', label: 'Fetid Heath: {W/B}, {T}: Add {W}{W}, {W}{B}, or {B}{B}.', produces: ['W', 'B'], adds: [['W', 'B'], ['W', 'B']], manaCost: '{W/B}' },
  { objectId: 'mountain', abilityKey: 'r', label: 'Mountain: {T}: Add {R}.', produces: ['R'] },
  { objectId: 'ring', abilityKey: 'c', label: 'Sol Ring: {T}: Add {C}{C}.', produces: ['C'], adds: [['C'], ['C']] },
  { objectId: 'signet', abilityKey: 's', label: 'Signet: {1}, {T}: Add {W}{U}.', produces: ['W', 'U'], adds: [['W'], ['U']], manaCost: '{1}' },
];

describe('chosenMana', () => {
  it('Watery Grave, then Fetid Heath for white, then a Mountain: {W}{W}{R} (the {B} pays the filter)', () => {
    expect(chosenMana([{ objectId: 'grave', abilityKey: 'b' }, { objectId: 'heath', abilityKey: 'f', color: 'W' }, { objectId: 'mountain', abilityKey: 'r' }], SOURCES).mana).toEqual(['W', 'W', 'R']);
  });
  it('a filter picked first with nothing before it and no pool takes nothing: {B}{B}', () => {
    expect(chosenMana([{ objectId: 'heath', abilityKey: 'f', color: 'B' }], SOURCES).mana).toEqual(['B', 'B']);
  });
  it('a generic cost takes one mana picked before: Mountain then Signet is {W}{U}', () => {
    expect(chosenMana([{ objectId: 'mountain', abilityKey: 'r' }, { objectId: 'signet', abilityKey: 's' }], SOURCES).mana).toEqual(['W', 'U']);
  });
  it('plain sources are as before: one mana each, the picked color or the one they make', () => {
    expect(chosenMana([{ objectId: 'grave', abilityKey: 'b' }, { objectId: 'mountain', abilityKey: 'r' }], SOURCES).mana).toEqual(['B', 'R']);
  });
  it('a filter picked first pays its cost from the pool: {B} floating, Fetid Heath for black is {B}{B} and the pool is used up', () => {
    expect(chosenMana([{ objectId: 'heath', abilityKey: 'f', color: 'B' }], SOURCES, [{ type: 'B' }])).toEqual({ mana: ['B', 'B'], poolLeft: [] });
  });
  it('Sol Ring then a Forest: {C}{C}{G}', () => {
    expect(chosenMana([{ objectId: 'ring', abilityKey: 'c' }, { objectId: 'forest', abilityKey: 'g' }], [...SOURCES, { objectId: 'forest', abilityKey: 'g', label: 'Forest: {T}: Add {G}.', produces: ['G'] }]).mana).toEqual(['C', 'C', 'G']);
  });
});
