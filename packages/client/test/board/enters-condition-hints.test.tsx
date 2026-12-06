/**
 * Ability-word hints (board/conditions.ts, CR 207.2c) for a line checked only as the permanent itself enters (Festerhide Boar's morbid counters, Mardu
 * Heart-Piercer's raid trigger): shown on the card in hand, not on the permanent once it is on the battlefield, where "not met" would read as a lost bonus.
 * A line that keeps mattering on the battlefield (Nimble Mongoose's threshold) still shows. Real card wordings, driven with the real engine.
 */
import type { CardDef, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { conditionMarkers } from '../../src/board/conditions';
import { find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const BOAR = 'Trample\nMorbid — This creature enters with two +1/+1 counters on it if a creature died this turn.';
const PIERCER = 'Raid — When this creature enters, if you attacked this turn, this creature deals 2 damage to any target.';
const MONGOOSE = "Shroud (This creature can't be the target of spells or abilities.)\nThreshold — This creature gets +2/+2 as long as there are seven or more cards in your graveyard.";
const DEFS = [
  card('Festerhide Boar', 'Creature — Boar', BOAR, ['3', '3']),
  card('Mardu Heart-Piercer', 'Creature — Human Archer', PIERCER, ['2', '3']),
  card('Nimble Mongoose', 'Creature — Mongoose', MONGOOSE, ['1', '1']),
];

function toMain(s: GameState): GameState {
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const texts = (v: GameView, id: ObjectId): string[] => (v.objects[id] ? conditionMarkers(v, v.objects[id]).map((m) => m.text) : []);

describe('ability-word hints for a line checked as the permanent enters', () => {
  it('CR 207.2c: the hint shows on the card in hand, not on the permanent on the battlefield', () => {
    const s = toMain(scenario([], {
      p1: { battlefield: ['Festerhide Boar', 'Mardu Heart-Piercer', 'Nimble Mongoose'], hand: ['Festerhide Boar', 'Mardu Heart-Piercer'] },
      defs: DEFS,
    }));
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Festerhide Boar', 'hand', 'p1'))).toEqual(['Morbid: not met (no creature died this turn)']);
    expect(texts(v, find(s, 'Mardu Heart-Piercer', 'hand', 'p1'))).toEqual(['Raid: not met (you have not attacked this turn)']);
    expect(texts(v, find(s, 'Festerhide Boar', 'battlefield', 'p1'))).toEqual([]);
    expect(texts(v, find(s, 'Mardu Heart-Piercer', 'battlefield', 'p1'))).toEqual([]);
    expect(texts(v, find(s, 'Nimble Mongoose', 'battlefield', 'p1'))).toEqual(['Threshold: not met (0 of 7 cards in your graveyard)']);
  });
});
