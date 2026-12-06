/**
 * Ability-word lines checked only as the permanent enters (raid on Mardu Heart-Piercer and War-Name Aspirant, CR 603.4, 614.1c): the "not met" note is
 * shown on the card in hand, not on the permanent once it is on the battlefield (its condition no longer matters there). Real card wordings.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { conditionMarkers } from '../../src/board/conditions';
import { find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Mardu Heart-Piercer', 'Creature — Human Archer', 'Raid — When this creature enters, if you attacked this turn, this creature deals 2 damage to any target.', ['2', '3']),
  card('War-Name Aspirant', 'Creature — Human Warrior', 'Raid — This creature enters with a +1/+1 counter on it if you attacked this turn.\nThis creature can\'t be blocked by creatures with power 1 or less.', ['2', '1']),
  card('Nimble Mongoose', 'Creature — Mongoose', 'Shroud (This creature can\'t be the target of spells or abilities.)\nThreshold — This creature gets +2/+2 as long as there are seven or more cards in your graveyard.', ['1', '1']),
];

function toMain(s: GameState): GameState {
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const texts = (v: GameView, id: ObjectId): string[] => (v.objects[id] ? conditionMarkers(v, v.objects[id]).map((m) => m.text) : []);

describe('raid lines that only matter as the permanent enters', () => {
  it('CR 603.4, 614.1c: no raid note on the permanents, still one on the card in hand; a lasting condition keeps its note', () => {
    const s = toMain(scenario([], {
      p1: { battlefield: ['Mardu Heart-Piercer', 'War-Name Aspirant', 'Nimble Mongoose'], hand: ['Mardu Heart-Piercer', 'War-Name Aspirant'] },
      defs: DEFS,
    }));
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Mardu Heart-Piercer', 'battlefield', 'p1'))).toEqual([]);
    expect(texts(v, find(s, 'War-Name Aspirant', 'battlefield', 'p1'))).toEqual([]);
    expect(texts(v, find(s, 'Mardu Heart-Piercer', 'hand', 'p1'))).toEqual(['Raid: not met (you have not attacked this turn)']);
    expect(texts(v, find(s, 'War-Name Aspirant', 'hand', 'p1'))).toEqual(['Raid: not met (you have not attacked this turn)']);
    expect(texts(v, find(s, 'Nimble Mongoose', 'battlefield', 'p1'))).toEqual(['Threshold: not met (0 of 7 cards in your graveyard)']);
    // the opponent sees no raid note on the permanents either
    const v2 = viewFor(s, 'p2');
    expect(texts(v2, find(s, 'War-Name Aspirant', 'battlefield', 'p1'))).toEqual([]);
    render(<GameBoard view={v} />);
    expect(screen.getAllByText('Raid: not met (you have not attacked this turn)').length).toBe(2);
  });
});
