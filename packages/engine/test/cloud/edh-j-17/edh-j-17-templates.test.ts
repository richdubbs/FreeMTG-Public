/**
 * Commander group B/D, part 17, round edh-j-17: the round's parser, lowering and renderer changes (hole readings, anaphora, folds), played in edh-j-17-scenarios.test.ts.
 * The round's one template (Security Rhox) was built on another line of work too; that line's template (parser/templates/zz-cloud/edh-h-37.json) is the one kept, so this round has
 * no template file of its own. CR cites from memory: unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';

describe('edh-j-17: the parser, renderer and engine changes (one test each)', () => {
  const fullCard = (type: string, text: string): boolean => compileCard({ name: 'Example Relic', layout: 'normal', mana_cost: '{3}', type_line: type, oracle_text: text, colors: [], ...(type.includes('Creature') ? { power: '2', toughness: '2' } : {}) } as OracleCard).automation.level === 'full';
  it("parser/holes/cond.ts: \"if {S} of any of that spell's colors was spent to cast it\" is read in a cast trigger only; two snow symbols, or a spell of no color named, is not", () => {
    const trig = "Whenever you cast a creature spell, if {S} of any of that spell's colors was spent to cast it, that creature enters with an additional +1/+1 counter on it.";
    expect(fullCard('Snow Creature — Elf Warrior', trig)).toBe(true);
    expect(fullCard('Snow Creature — Elf Warrior', trig.replace('{S}', '{S}{S}'))).toBe(false);
    expect(fullCard('Snow Creature — Elf Warrior', trig.replace("that spell's colors", 'that land'))).toBe(false);
  });
  it('parser/holes/cond.ts and rules/history.ts: "an oil counter was removed from a permanent you controlled this turn" and "a permanent with an oil counter on it was put into a graveyard this turn"; a plain creature put into a graveyard is not read', () => {
    const act = (c: string) => `{T}: You gain 1 life. Activate only if ${c}.`;
    expect(fullCard('Artifact', act('an oil counter was removed from a permanent you controlled this turn'))).toBe(true);
    expect(fullCard('Artifact', act('a permanent with an oil counter on it was put into a graveyard this turn'))).toBe(true);
    expect(fullCard('Artifact', act('an oil counter was removed from a permanent this turn'))).toBe(false);
    expect(fullCard('Artifact', act('a creature was put into a graveyard this turn'))).toBe(false);
  });
});
