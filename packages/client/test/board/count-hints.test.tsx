/**
 * The counts a card's number depends on (board/counts.ts): devotion, ascend, party, "X is the number of creatures you control", affinity on a card in hand,
 * and the current power and toughness of a "*" creature card in hand. Real card wordings, driven with the real engine.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { countMarkers } from '../../src/board/counts';
import { find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Gray Merchant of Asphodel', '{3}{B}{B}', 'Creature — Zombie', 'When this creature enters, each opponent loses X life, where X is your devotion to black. You gain life equal to the life lost this way. (Each {B} in the mana costs of permanents you control counts toward your devotion to black.)', ['2', '4']),
  card('Athreos, God of Passage', '{1}{W}{B}', 'Legendary Enchantment Creature — God', 'Indestructible\nAs long as your devotion to white and black is less than seven, Athreos isn\'t a creature.\nWhenever another creature you own dies, return it to your hand unless target opponent pays 3 life.', ['5', '4']),
  card('Wayward Swordtooth', '{2}{G}', 'Creature — Dinosaur', "Ascend (If you control ten or more permanents, you get the city's blessing for the rest of the game.)\nYou may play an additional land on each of your turns.\nThis creature can't attack or block unless you have the city's blessing.", ['5', '5']),
  card('Archpriest of Iona', '{W}', 'Creature — Human Cleric', "Archpriest of Iona's power is equal to the number of creatures in your party. (Your party consists of up to one each of Cleric, Rogue, Warrior, and Wizard.)\nAt the beginning of combat on your turn, if you have a full party, target creature gets +1/+1 and gains flying until end of turn.", ['*', '2']),
  card('Craterhoof Behemoth', '{5}{G}{G}{G}', 'Creature — Beast', 'Haste\nWhen this creature enters, creatures you control gain trample and get +X/+X until end of turn, where X is the number of creatures you control.', ['5', '5']),
  card('Frogmite', '{4}', 'Artifact Creature — Frog', 'Affinity for artifacts (This spell costs {1} less to cast for each artifact you control.)', ['2', '2']),
  card('Tarmogoyf', '{1}{G}', 'Creature — Lhurgoyf', "Tarmogoyf's power is equal to the number of card types among cards in all graveyards and its toughness is equal to that number plus 1.", ['*', '1+*']),
  card('Test Knight', '{W}{B/G}', 'Creature — Human Warrior', '', ['2', '2']),
  card('Test Rogue', '{B}', 'Creature — Human Rogue', '', ['1', '1']),
  card('Test Rock', '{1}', 'Artifact', ''),
  card('Test Land', '', 'Land', ''),
  card('Test Spell', '{R}', 'Instant', ''),
];

function toMain(s: GameState): GameState {
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const texts = (v: GameView, id: ObjectId): string[] => (v.objects[id] ? countMarkers(v, v.objects[id]).map((m) => m.text) : []);

describe('counts shown on the cards', () => {
  it('CR 700.5: devotion counts the mana symbols on your permanents; a hybrid symbol counts once', () => {
    const s = toMain(scenario([], { p1: { battlefield: ['Gray Merchant of Asphodel', 'Test Knight', 'Test Rogue'], hand: ['Gray Merchant of Asphodel', 'Athreos, God of Passage'] }, p2: { battlefield: ['Test Rogue'] }, defs: DEFS }));
    const v = viewFor(s, 'p1');
    // B B (Gray Merchant) + B/G (Knight) + B (Rogue) = 4; the opponent's Rogue does not count
    expect(texts(v, find(s, 'Gray Merchant of Asphodel', 'hand', 'p1'))).toEqual(['Devotion to black: 4']);
    // white and black: W + B/G from the Knight (+2), B B, B = 5
    expect(texts(v, find(s, 'Athreos, God of Passage', 'hand', 'p1'))).toEqual(['Devotion to white and black: 5']);
    render(<GameBoard view={v} />);
    expect(screen.getAllByText('Devotion to black: 4').length).toBeGreaterThan(0);
  });

  it("CR 702.131a: ascend shows the permanents toward ten; CR 700.8: the party counts one of each type", () => {
    const s = toMain(scenario([], { p1: { battlefield: ['Wayward Swordtooth', 'Archpriest of Iona', 'Test Knight', 'Test Land', 'Test Land'], hand: [] }, defs: DEFS }));
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Wayward Swordtooth', 'battlefield', 'p1'))).toEqual(['Ascend: 5 of 10 permanents you control']);
    expect(texts(v, find(s, 'Archpriest of Iona', 'battlefield', 'p1'))).toEqual(['Party: 2 of 4 (Cleric, Rogue, Warrior, Wizard)']);
    // the opponent sees the same public counts on Alice's permanents, with Alice named: "you" would read as the opponent's own permanents
    expect(texts(viewFor(s, 'p2'), find(s, 'Wayward Swordtooth', 'battlefield', 'p1'))).toEqual(['Ascend: 5 of 10 permanents Alice controls']);
    expect(texts(viewFor(s, 'p2'), find(s, 'Archpriest of Iona', 'battlefield', 'p1'))).toEqual(['Party: 2 of 4 (Cleric, Rogue, Warrior, Wizard)']);
  });

  it("the city's blessing on another player's ascend card names that player", () => {
    const s = toMain(scenario([], { p1: { battlefield: ['Wayward Swordtooth'] }, defs: DEFS }));
    s.designations.citysBlessing = ['p1'];
    expect(texts(viewFor(s, 'p1'), find(s, 'Wayward Swordtooth', 'battlefield', 'p1'))).toEqual(["Ascend: you have the city's blessing"]);
    expect(texts(viewFor(s, 'p2'), find(s, 'Wayward Swordtooth', 'battlefield', 'p1'))).toEqual(["Ascend: Alice has the city's blessing"]);
  });

  it('X is the number of creatures you control; affinity shows the discount; a "*" creature in hand shows its size now', () => {
    const s = toMain(scenario([], { p1: { battlefield: ['Test Knight', 'Test Rogue', 'Test Rock', 'Frogmite'], hand: ['Craterhoof Behemoth', 'Frogmite', 'Tarmogoyf'], graveyard: ['Test Land', 'Test Spell'] }, p2: { battlefield: ['Test Rock'] }, defs: DEFS }));
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Craterhoof Behemoth', 'hand', 'p1'))).toEqual(['X = 3 (3 creatures you control)']);
    expect(texts(v, find(s, 'Frogmite', 'hand', 'p1'))).toEqual(['Affinity: costs {2} less now (2 artifacts you control)']);
    // two card types (land, instant) in all graveyards: 2/3
    expect(texts(v, find(s, 'Tarmogoyf', 'hand', 'p1'))).toEqual(['Now 2/3']);
    // the opponent's view has nothing for Alice's hidden hand
    expect(texts(viewFor(s, 'p2'), find(s, 'Tarmogoyf', 'hand', 'p1'))).toEqual([]);
  });
});
