/**
 * CR 601.2f, 602.2b: an ability button shows what the activation costs now when another object changes its mana cost, beside the printed label: a cycling
 * cost of {2} under "Cycling abilities you activate cost {2} less" reads "costs {0} now"; under "Activated abilities cost {2} more" it reads "costs {4} now";
 * both together leave the printed {2} and no note. Real wordings: Fluctuator, Suppression Field.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { find, legal, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{5}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(type.includes('Creature') ? { power: '2', toughness: '2' } : {}) } as OracleCard);
}
const CYCLER = card('Test Cycler', 'Creature — Beast', 'Cycling {2}');
const LESS = card('Test Fluctuator', 'Artifact', 'Cycling abilities you activate cost {2} less to activate.');
const MORE = card('Test Field', 'Enchantment', "Activated abilities cost {2} more to activate unless they're mana abilities.");

function noteOf(battlefield: string[]): string | undefined {
  const s: GameState = scenario([], { defs: [CYCLER, LESS, MORE], p1: { hand: ['Test Cycler'], battlefield: [...battlefield, 'Plains', 'Plains', 'Plains', 'Plains'] } });
  const id = find(s, 'Test Cycler', 'hand', 'p1');
  const a = legal(s, 'p1', 'activate').find((x) => x.object === id);
  expect(a?.label).toBe('Test Cycler: Cycling {2}');
  return a?.costNote;
}

describe('an ability button says what the activation costs now', () => {
  it('nothing changes the cost: no note', () => expect(noteOf([])).toBeUndefined());
  it('cycling costs {2} less: "costs {0} now"', () => expect(noteOf(['Test Fluctuator'])).toBe('costs {0} now'));
  it('activated abilities cost {2} more: "costs {4} now"', () => expect(noteOf(['Test Field'])).toBe('costs {4} now'));
  it('both: the printed {2}, no note', () => expect(noteOf(['Test Fluctuator', 'Test Field'])).toBeUndefined());
});
