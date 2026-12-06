/**
 * Round edh-e-89: the readings it added or widened (no new template; holes and lowering), with synthetic sentences (design 6.10) and near misses that must stay manual.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';

const level = (type: string, text: string): string =>
  compileCard({ name: 'Test Subject', layout: 'normal', mana_cost: '{1}', type_line: type, oracle_text: text, colors: [] } as OracleCard).automation.level;

describe('spend restrictions: the clauses of Cultivator Drone and Qarsi Deceiver (parser/holes/spend.ts)', () => {
  const add = (rest: string): string => `{T}: Add {C}. Spend this mana only ${rest}`;
  it.each([
    'to activate an ability of a colorless permanent.',
    'to pay a cost that contains {C}.',
    'to cast a colorless spell or pay a cost that contains {C}.',
    'to pay a morph cost.',
    'to pay a mana cost to turn a manifested creature face up.',
    'to cast an artifact spell, activate an ability of a colorless permanent, or pay a cost that contains {C}.',
  ])('%s is full', (rest) => { expect(level('Creature — Human', add(rest))).toBe('full'); });
  it.each([
    'to pay a cost that contains {X}.',                   // the {X} wording is another restriction (costHasX), "to pay" is not its sentence
    'to pay a cost that contains {C} or {G}.',
    'to pay a morph cost or a disguise cost.',
    'to pay a mana cost to turn a cloaked creature face up.',
    'to activate an ability of a permanent that is colorless.',
  ])('near miss "%s" stays manual', (rest) => { expect(level('Creature — Human', add(rest))).not.toBe('full'); });
});

describe('"the greatest mana value among the milled cards"  (parser/holes/qty.ts)', () => {
  it.each([
    'Mill three cards. You gain life equal to the greatest mana value among the milled cards.',
    'Choose any target, then mill three cards. ~ deals damage to that permanent or player equal to the greatest mana value among the milled cards.',
  ])('%s is full', (text) => { expect(level('Instant', text.replace(/~/g, 'Test Subject'))).toBe('full'); });
  it('negative: with no mill before it, "the milled cards" has no antecedent', () => {
    expect(level('Instant', 'You gain life equal to the greatest mana value among the milled cards.')).not.toBe('full');
  });
  it('negative: "choose any target, then <something else>" does not become a reading of the choose sentence', () => {
    expect(level('Instant', 'Choose any target, then scry 2. Test Subject deals damage to that permanent or player equal to the number of cards in your hand.')).not.toBe('full');
  });
});
