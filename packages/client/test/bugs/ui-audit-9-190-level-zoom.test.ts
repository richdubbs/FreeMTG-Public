/**
 * Rise of the Eldrazi play-through (CR 702.87a, 711.2, 613.1f): Student of Warfare at level 3 has first strike from its level text; the close-up line "Has First
 * strike" cites the rule for gained abilities, without the protection rule (CR 702.16) that only fits protection.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { charsOf } from '../../src/board/model';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { find, scenario } from '../prompts/harness';

const STUDENT: CardDef = compileCard({
  name: 'Student of Warfare', layout: 'leveler', mana_cost: '{W}', type_line: 'Creature — Human Knight', colors: ['W'], keywords: ['Level Up', 'First strike', 'Double strike'], power: '1', toughness: '1',
  oracle_text: 'Level up {W} ({W}: Put a level counter on this. Level up only as a sorcery.)\nLEVEL 2-6\n3/3\nFirst strike\nLEVEL 7+\n4/4\nDouble strike',
} as OracleCard);

function zoom(s: GameState) {
  const v = viewFor(s, 'p1');
  const o = v.objects[find(s, 'Student of Warfare', 'battlefield', 'p1')]!;
  return currentCharsLines(o, v.defs[o.defId]!, charsOf(v, o), v.chars?.[o.id]).find((l) => l.key === 'gained');
}

describe('a level-up creature\'s gained first strike on the close-up', () => {
  it('Student of Warfare with 3 level counters: "Has First strike" without the protection rule', () => {
    const s = scenario([], { p1: { battlefield: [{ name: 'Student of Warfare', counters: { level: 3 } }] }, defs: [STUDENT] });
    const line = zoom(s);
    expect(line?.text).toMatch(/^Has First strike$/i);
    expect(line?.rule).toBe('CR 613.1f: abilities an effect gave it');
  });
});
