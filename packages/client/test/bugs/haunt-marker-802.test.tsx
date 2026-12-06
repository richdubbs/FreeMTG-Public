/**
 * Haunt (CR 702.55a, 702.55c): the board shows which creature a card in exile haunts: the creature reads "Haunted by <card>", the card in exile "Haunting
 * <creature>". Nothing else showed it, so a player could not tell which creature's death would trigger the card again.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { lastingMarkers } from '../../src/board/lasting';
import { answer, castAuto, find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const SPELL = card('Test Haunt Spell', 'Sorcery', 'You gain 1 life.\nHaunt (When this spell card is put into a graveyard after resolving, exile it haunting target creature.)\nWhen the creature this card haunts dies, you gain 3 life.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const WOLF = card('Test Wolf', 'Creature — Wolf', '', ['3', '3']);

const settle = (s: GameState): GameState => {
  let t = s;
  for (let i = 0; i < 16 && t.pending?.kind === 'priority' && (t.zones.stack.length > 0 || i === 0); i++) t = pass(t);
  return t;
};
const texts = (s: GameState, id: string): string[] => { const v = viewFor(s, 'p2'); return lastingMarkers(v, v.objects[id]!).map((m) => m.text); };

describe('haunt: the haunted creature and the haunting card are marked', () => {
  const s = scenario([], { defs: [SPELL, BEAR, WOLF], p1: { hand: ['Test Haunt Spell'] }, p2: { battlefield: ['Test Bear', 'Test Wolf'] } });
  const bear = find(s, 'Test Bear', 'battlefield');
  const t = settle(answer(settle(castAuto(s, 'Test Haunt Spell')), { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] }));
  it('the creature reads "Haunted by Test Haunt Spell"', () => {
    expect(texts(t, bear)).toContain('Haunted by Test Haunt Spell');
  });
  it('the card in exile reads "Haunting Test Bear"', () => {
    expect(texts(t, find(t, 'Test Haunt Spell', 'exile'))).toContain('Haunting Test Bear');
  });
  it('another creature is not marked (the negative case)', () => {
    expect(texts(t, find(t, 'Test Wolf', 'battlefield')).some((x) => /Haunt/.test(x))).toBe(false);
  });
});
