/** Pay by hand (CR 106.1, 605.3a): a filter ability's three outputs ({W}{W}, {W}{B}, {B}{B}) can each be chosen, and the answer names a type per mana. */
import { describe, expect, it } from 'vitest';
import type { PayCostDecision } from '@openmtg/engine';
import { chosenMana, manaOutputs, manualAnswer, neededColors, outputForCost, togglePicked, type PickedSource } from '../../src/prompts/payCost';

type Src = PayCostDecision['manaSources'][number];
const HEATH: Src = { objectId: 'heath', abilityKey: 'f', label: 'Fetid Heath: {W/B}, {T}: Add {W}{W}, {W}{B}, or {B}{B}.', produces: ['W', 'B'], adds: [['W', 'B'], ['W', 'B']], manaCost: '{W/B}' };
const LOTUS: Src = { objectId: 'lotus', abilityKey: 'l', label: 'Gilded Lotus: {T}: Add three mana of any one color.', produces: ['W', 'U', 'B', 'R', 'G'], adds: [['W', 'U', 'B', 'R', 'G'], ['W', 'U', 'B', 'R', 'G'], ['W', 'U', 'B', 'R', 'G']], oneColor: true };
const RING: Src = { objectId: 'ring', abilityKey: 'c', label: 'Sol Ring: {T}: Add {C}{C}.', produces: ['C'], adds: [['C'], ['C']] };
const SWAMP: Src = { objectId: 'swamp', abilityKey: 'b', label: 'Swamp: {T}: Add {B}.', produces: ['B'] };

describe('manaOutputs', () => {
  it('a filter has its three printed outputs', () => {
    expect(manaOutputs(HEATH)).toEqual([['W', 'W'], ['W', 'B'], ['B', 'B']]);
  });
  it('none for a one-type-only ability, a fixed one, or a one-mana source', () => {
    expect(manaOutputs(LOTUS)).toBeNull();
    expect(manaOutputs(RING)).toBeNull();
    expect(manaOutputs(SWAMP)).toBeNull();
  });
});

describe('the filter output picked', () => {
  it('a cost needing {W} and {B} starts the filter at {W}{B}', () => {
    expect(togglePicked([], HEATH, ['W', 'B'])).toEqual([{ objectId: 'heath', abilityKey: 'f', colors: ['W', 'B'] }]);
  });
  it('a cost needing only {B} starts it at {B}{B}', () => {
    expect(togglePicked([], HEATH, ['B'])).toEqual([{ objectId: 'heath', abilityKey: 'f', colors: ['B', 'B'] }]);
  });
  it('Swamp then the filter at {W}{B}: the Chosen line is {W}{B} (the {B} paid the filter) and the answer names both types', () => {
    const picked: PickedSource[] = [{ objectId: 'swamp', abilityKey: 'b' }, { objectId: 'heath', abilityKey: 'f', colors: ['W', 'B'] }];
    expect(chosenMana(picked, [SWAMP, HEATH]).mana).toEqual(['W', 'B']);
    expect(manualAnswer(picked, [])).toEqual({ kind: 'payCost', auto: false, activations: [{ objectId: 'swamp', abilityKey: 'b' }, { objectId: 'heath', abilityKey: 'f', colors: ['W', 'B'] }] });
  });
  it('a one-type-only ability keeps one color for all its mana', () => {
    expect(togglePicked([], LOTUS, ['U', 'B'])).toEqual([{ objectId: 'lotus', abilityKey: 'l', color: 'U' }]);
    expect(chosenMana([{ objectId: 'lotus', abilityKey: 'l', color: 'U' }], [LOTUS]).mana).toEqual(['U', 'U', 'U']);
  });
  it('Swamp clicked first, then the filter, for {W}{B}: the filter starts at {W}{B} (the Swamp\'s {B} pays the filter\'s cost), as the panel works it out', () => {
    const rest = togglePicked([], SWAMP, ['W', 'B']);
    const { mana, poolLeft } = chosenMana(rest, [SWAMP, HEATH]);
    const needed = neededColors('{W}{B}', mana.map((color) => ({ color })), poolLeft);
    const picked = togglePicked(rest, HEATH, needed, (outputs, r) => outputForCost(outputs, r, HEATH, [SWAMP, HEATH], [], '{W}{B}'));
    expect(picked[1]).toEqual({ objectId: 'heath', abilityKey: 'f', colors: ['W', 'B'] });
    expect(chosenMana(picked, [SWAMP, HEATH]).mana).toEqual(['W', 'B']);
  });
});
