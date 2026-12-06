/**
 * Haunt (CR 702.55a): the log says which creature a card haunts when it is exiled haunting it ("is put into exile from Player 1's graveyard" alone named none).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { answer, castAuto, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const SPELL = card('Test Haunt Spell', 'Sorcery', 'You gain 1 life.\nHaunt (When this spell card is put into a graveyard after resolving, exile it haunting target creature.)\nWhen the creature this card haunts dies, you gain 3 life.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);

const settle = (s: GameState): GameState => {
  let t = s;
  for (let i = 0; i < 16 && t.pending?.kind === 'priority' && (t.zones.stack.length > 0 || i === 0); i++) t = pass(t);
  return t;
};

describe('haunt: the log names the haunted creature', () => {
  it('a spell card exiled haunting a creature: the line after the move names the creature', () => {
    const s = scenario([], { defs: [SPELL, BEAR], p1: { hand: ['Test Haunt Spell'] }, p2: { battlefield: ['Test Bear'] } });
    let t = settle(castAuto(s, 'Test Haunt Spell'));
    expect(t.pending?.kind).toBe('chooseTargets');
    t = settle(answer(t, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Bear', 'battlefield') }] }));
    const lines = t.log.map((l) => l.text);
    expect(lines).toContain('Test Haunt Spell haunts Test Bear.');
    expect(lines.indexOf('Test Haunt Spell haunts Test Bear.')).toBeGreaterThan(lines.findIndex((l) => /Test Haunt Spell is put into exile/.test(l)));
  });
});
