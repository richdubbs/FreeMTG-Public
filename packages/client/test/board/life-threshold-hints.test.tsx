/**
 * Life-total conditions on the cards (board/conditions.ts, CR 119.1, 603.4): "if you have 40 or more life, you win the game" and "as long as you have 30
 * or more life" show how far the player is from them. Real card wordings, driven with the real engine.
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
  card('Felidar Sovereign', 'Creature — Cat Beast', 'Vigilance (Attacking doesn\'t cause this creature to tap.)\nLifelink (Damage dealt by this creature also causes you to gain that much life.)\nAt the beginning of your upkeep, if you have 40 or more life, you win the game.', ['4', '6']),
  card('Serra Ascendant', 'Creature — Human Monk', 'Lifelink (Damage dealt by this creature also causes you to gain that much life.)\nAs long as you have 30 or more life, this creature gets +5/+5 and has flying.', ['1', '1']),
  card('Resplendent Angel', 'Creature — Angel', 'Flying\nAt the beginning of each end step, if you gained 5 or more life this turn, create a 4/4 white Angel creature token with flying and vigilance.\n{3}{W}{W}{W}: Until end of turn, this creature gets +2/+0 and gains lifelink.', ['3', '3']),
  card('Gavony Ironwright', 'Creature — Human Soldier', 'Fateful hour — As long as you have 5 or less life, other creatures you control get +1/+4.', ['1', '4']),
  card('Righteous Valkyrie', 'Creature — Angel Cleric', 'Flying\nWhenever another Angel or Cleric you control enters, you gain life equal to that creature\'s toughness.\nAs long as you have at least 7 life more than your starting life total, creatures you control get +2/+2.', ['2', '4']),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
];

function toMain(s: GameState): GameState {
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const texts = (v: GameView, id: ObjectId): string[] => (v.objects[id] ? conditionMarkers(v, v.objects[id]).map((m) => m.text) : []);

describe('life-total conditions on the cards', () => {
  it('Felidar Sovereign: "40 or more life" not met at 34, met at 40; the opponent reads it with the player named', () => {
    let s = toMain(scenario([], { p1: { battlefield: ['Felidar Sovereign', 'Test Bear'], hand: ['Serra Ascendant'] }, defs: DEFS }));
    s.players[0]!.life = 34;
    let v = viewFor(s, 'p1');
    const felidar = find(s, 'Felidar Sovereign', 'battlefield', 'p1');
    expect(texts(v, felidar)).toEqual(['40 or more life: not met (you have 34 life, needs 40)']);
    expect(texts(v, find(s, 'Serra Ascendant', 'hand', 'p1'))).toEqual(['30 or more life: met (you have 34 life)']);
    expect(texts(v, find(s, 'Test Bear', 'battlefield', 'p1'))).toEqual([]);
    render(<GameBoard view={v} />);
    expect(screen.getAllByText('40 or more life: not met (you have 34 life, needs 40)').length).toBeGreaterThan(0);

    s.players[0]!.life = 40;
    v = viewFor(s, 'p1');
    expect(texts(v, felidar)).toEqual(['40 or more life: met (you have 40 life)']);
    const v2 = viewFor(s, 'p2');
    expect(texts(v2, felidar)).toEqual(['40 or more life: met (Alice has 40 life)']);
    // the card in Alice's hand stays hidden from Bob: no hint for it
    expect(texts(v2, find(s, 'Serra Ascendant', 'hand', 'p1'))).toEqual([]);
  });

  it('Resplendent Angel: "gained 5 or more life this turn" counts the life gained this turn', () => {
    const s = toMain(scenario([], { p1: { battlefield: ['Resplendent Angel'] }, defs: DEFS }));
    const angel = find(s, 'Resplendent Angel', 'battlefield', 'p1');
    expect(texts(viewFor(s, 'p1'), angel)).toEqual(['Gained 5 or more life this turn: not met (0 gained this turn)']);
    s.players[0]!.turnStats.lifeGained = 6;
    expect(texts(viewFor(s, 'p1'), angel)).toEqual(['Gained 5 or more life this turn: met (6 gained this turn)']);
  });

  it('a fateful hour line keeps its one marker (no second "5 or less life" one)', () => {
    const s = toMain(scenario([], { p1: { battlefield: ['Gavony Ironwright'] }, defs: DEFS }));
    expect(texts(viewFor(s, 'p1'), find(s, 'Gavony Ironwright', 'battlefield', 'p1'))).toEqual(['Fateful hour: not met (you have 20 life, needs 5 or less)']);
  });

  it('Righteous Valkyrie: "at least 7 life more than your starting life total" says the number it needs (27 from 20), also to the opponent', () => {
    const s = toMain(scenario([], { p1: { battlefield: ['Righteous Valkyrie'] }, defs: DEFS }));
    const valkyrie = find(s, 'Righteous Valkyrie', 'battlefield', 'p1');
    s.players[0]!.life = 25;
    expect(texts(viewFor(s, 'p1'), valkyrie)).toEqual(['7 more life than the starting 20: not met (you have 25 life, needs 27)']);
    s.players[0]!.life = 27;
    expect(texts(viewFor(s, 'p1'), valkyrie)).toEqual(['7 more life than the starting 20: met (you have 27 life)']);
    expect(texts(viewFor(s, 'p2'), valkyrie)).toEqual(['7 more life than the starting 20: met (Alice has 27 life)']);
  });
});
