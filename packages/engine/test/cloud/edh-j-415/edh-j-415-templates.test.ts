/**
 * Round edh-j-415 (code edhj415): the template of zz-cloud/edh-j-415.json compiles its examples and refuses its counter-examples; the cost part "Untap a tapped land an opponent
 * controls" is read. CR cites are from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../../src/index';
import edhJ415 from '../../../src/parser/templates/zz-cloud/edh-j-415.json';

const compile = (text: string) => compileCard({ name: 'Test Card', layout: 'normal', mana_cost: '{1}', type_line: 'Creature — Merfolk', oracle_text: text, colors: [], power: '1', toughness: '1' } as OracleCard);
const level = (text: string): string => compile(text).automation.level;
const json = (text: string): string => JSON.stringify(compile(text).faces[0]!.abilities);

describe('edhj415 templates', () => {
  it('every example is automated and every counter-example is not', () => {
    for (const t of edhJ415) {
      expect(t.examples.length).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
      for (const e of t.examples) expect(level(e.text), e.text).toBe('full');
      for (const c of t.counterExamples) expect(json(c), c).not.toContain('"ref":"costUntapped"');
    }
  });
  it('"Untap a tapped land an opponent controls" is the cost part untapTapped with the opponent\'s lands', () => {
    expect(json('{T}, Untap a tapped land an opponent controls: Add one mana of any type that land could produce.')).toContain('{"kind":"untapTapped","filter":{"types":["Land"],"controller":"opponent"},"count":1}');
  });
  it('negative: "that land" without an untap cost is not read as the untapped land', () => {
    expect(level('{T}: Add one mana of any type that land could produce.')).not.toBe('full');
  });
  it('negative: a group of lands is not "that land" (the cost untaps two)', () => {
    expect(level('{T}, Untap two tapped lands an opponent controls: Add one mana of any type that land could produce.')).not.toBe('full');
  });
});
