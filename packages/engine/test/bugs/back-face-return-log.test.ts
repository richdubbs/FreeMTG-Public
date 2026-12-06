/**
 * CR 712.14: a double-faced card put onto the battlefield transformed enters with its back face up; the log line names what it becomes ("Fable of the
 * Mirror-Breaker is put onto the battlefield with its back face up: Reflection of Kiki-Jiki."), not only the front face's name it had in exile.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type OracleCard } from '../../src/index';
import { find, scenario } from '../m3/scenario';
import { activate, resolveTop } from '../m5/cr-examples/helpers';

function transformCard(front: string, frontText: string, back: string): CardDef {
  const face = (name: string, text: string, cost: string) => ({ name, type_line: 'Creature — Human', mana_cost: cost, oracle_text: text, colors: [], power: '2', toughness: '2' });
  return compileCard({ name: `${front} // ${back}`, layout: 'transform', type_line: 'Creature — Human // Creature — Human', mana_cost: '{1}{R}', colors: [], card_faces: [face(front, frontText, '{1}{R}'), face(back, '', '')] } as unknown as OracleCard);
}

describe('a card returned to the battlefield transformed is named as what it becomes', () => {
  it('"exile ~, then return it to the battlefield transformed": the return line names the back face', () => {
    const def = transformCard('Test Squire', '{0}: Exile this creature, then return it to the battlefield transformed under its owner\'s control.', 'Test Knight');
    let s = scenario([], { p1: { battlefield: ['Test Squire // Test Knight'] }, defs: [def] });
    s = resolveTop(activate(s, find(s, 'Test Squire // Test Knight', 'battlefield')));
    const back = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Squire // Test Knight')!;
    expect(s.objects[back]!.face).toBe(1);
    const lines = s.log.map((l) => l.text);
    expect(lines).toContain('Test Squire is put into exile.');
    expect(lines).toContain('Test Squire is put onto the battlefield with its back face up: Test Knight.');
  });
});
