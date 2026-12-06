/**
 * Ability-word conditions on the cards (board/conditions.ts, CR 207.2c): whether threshold, delirium, metalcraft, morbid, revolt and raid are met now, on a
 * permanent and on a card in its owner's hand. Real card wordings, driven with the real engine.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { conditionMarkers } from '../../src/board/conditions';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Traverse the Ulvenwald', 'Sorcery', 'Search your library for a basic land card, reveal it, put it into your hand, then shuffle.\nDelirium — If there are four or more card types among cards in your graveyard, instead search your library for a creature or land card, reveal it, put it into your hand, then shuffle.'),
  card('Nimble Mongoose', 'Creature — Mongoose', 'Shroud (This creature can\'t be the target of spells or abilities.)\nThreshold — This creature gets +2/+2 as long as there are seven or more cards in your graveyard.', ['1', '1']),
  card('Tragic Slip', 'Instant', 'Target creature gets -1/-1 until end of turn.\nMorbid — That creature gets -13/-13 until end of turn instead if a creature died this turn.'),
  card('Fatal Push', 'Instant', 'Destroy target creature if it has mana value 2 or less.\nRevolt — Destroy that creature if it has mana value 4 or less instead if a permanent left the battlefield under your control this turn.'),
  card('Mardu Heart-Piercer', 'Creature — Human Archer', 'Raid — When this creature enters, if you attacked this turn, this creature deals 2 damage to any target.', ['2', '3']),
  card('Rigging Runner', 'Creature — Goblin Pirate', 'First strike\nRaid — This creature enters with a +1/+1 counter on it if you attacked this turn.', ['1', '1']),
  card('Galvanic Blast', 'Instant', 'Galvanic Blast deals 2 damage to any target.\nMetalcraft — Galvanic Blast deals 4 damage instead if you control three or more artifacts.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
  card('Test Rock', 'Artifact', ''),
  card('Test Land', 'Land', ''),
  card('Test Spell', 'Instant', ''),
  card('Test Kill', 'Instant', 'Destroy target creature.'),
];
const HAND = ['Traverse the Ulvenwald', 'Tragic Slip', 'Fatal Push', 'Mardu Heart-Piercer', 'Galvanic Blast', 'Test Kill'];

function toMain(s: GameState): GameState {
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const texts = (v: GameView, id: ObjectId): string[] => (v.objects[id] ? conditionMarkers(v, v.objects[id]).map((m) => m.text) : []);

describe('ability-word conditions on the cards', () => {
  it('CR 207.2c: delirium and threshold count the graveyard; not met, then met', () => {
    let s = toMain(scenario([], { p1: { battlefield: ['Nimble Mongoose'], hand: HAND, graveyard: ['Test Bear', 'Test Rock', 'Test Land'] }, defs: DEFS }));
    let v = viewFor(s, 'p1');
    const traverse = find(s, 'Traverse the Ulvenwald', 'hand', 'p1');
    const mongoose = find(s, 'Nimble Mongoose', 'battlefield', 'p1');
    expect(texts(v, traverse)).toEqual(['Delirium: not met (3 of 4 card types in your graveyard)']);
    expect(texts(v, mongoose)).toEqual(['Threshold: not met (3 of 7 cards in your graveyard)']);
    render(<GameBoard view={v} />);
    expect(screen.getAllByText('Delirium: not met (3 of 4 card types in your graveyard)').length).toBeGreaterThan(0);

    s = toMain(scenario([], { p1: { battlefield: ['Nimble Mongoose'], hand: HAND, graveyard: ['Test Bear', 'Test Rock', 'Test Land', 'Test Spell', 'Test Spell', 'Test Spell', 'Test Spell'] }, defs: DEFS }));
    v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Traverse the Ulvenwald', 'hand', 'p1'))).toEqual(['Delirium: met (4 card types in your graveyard)']);
    expect(texts(v, find(s, 'Nimble Mongoose', 'battlefield', 'p1'))).toEqual(['Threshold: met (7 cards in your graveyard)']);
    // the opponent sees the public threshold on the permanent, and nothing of the hidden hand card
    const v2 = viewFor(s, 'p2');
    expect(texts(v2, find(s, 'Nimble Mongoose', 'battlefield', 'p1'))).toEqual(["Threshold: met (7 cards in Alice's graveyard)"]);
    // a spectator reads it the same way: the graveyard is the player's, not the spectator's
    expect(texts(viewFor(s, null), find(s, 'Nimble Mongoose', 'battlefield', 'p1'))).toEqual(["Threshold: met (7 cards in Alice's graveyard)"]);
    // the card in Alice's hand stays hidden from Bob: his view has no hint for it
    expect(texts(v2, find(s, 'Traverse the Ulvenwald', 'hand', 'p1'))).toEqual([]);
  });

  it('CR 207.2c: metalcraft counts your artifacts; a card without an ability word shows nothing', () => {
    const s = toMain(scenario([], { p1: { battlefield: ['Test Rock', 'Test Rock'], hand: HAND }, p2: { battlefield: ['Test Rock'] }, defs: DEFS }));
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Galvanic Blast', 'hand', 'p1'))).toEqual(['Metalcraft: not met (2 of 3 artifacts you control)']);
    expect(texts(v, find(s, 'Test Kill', 'hand', 'p1'))).toEqual([]);
  });

  it('CR 700.4, 603.4: morbid, revolt and raid read this turn: not met at first, met after an attack and a death', () => {
    let s = toMain(scenario([], { p1: { battlefield: ['Test Bear', 'Test Bear'], hand: HAND }, p2: { battlefield: ['Test Bear'] }, defs: DEFS }));
    let v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Tragic Slip', 'hand', 'p1'))).toEqual(['Morbid: not met (no creature died this turn)']);
    expect(texts(v, find(s, 'Fatal Push', 'hand', 'p1'))).toEqual(['Revolt: not met (no permanent of yours left the battlefield this turn)']);
    expect(texts(v, find(s, 'Mardu Heart-Piercer', 'hand', 'p1'))).toEqual(['Raid: not met (you have not attacked this turn)']);

    // attack with one bear, then destroy the other bear of Alice's in the second main phase
    for (let i = 0; i < 20 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    const [attacker, other] = [find(s, 'Test Bear', 'battlefield', 'p1'), s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1')[1]!];
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker, defender: 'p2' }] } as DecisionAnswer);
    for (let i = 0; i < 20 && !(s.turn.step === 'main2' && s.pending?.kind === 'priority'); i++) s = s.pending?.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] } as DecisionAnswer) : pass(s);
    v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Mardu Heart-Piercer', 'hand', 'p1'))).toEqual(['Raid: met (you attacked this turn)']);
    expect(texts(v, find(s, 'Tragic Slip', 'hand', 'p1'))).toEqual(['Morbid: not met (no creature died this turn)']);

    s = act(s, legal(s, 'p1').find((a) => a.label.includes('Test Kill'))!.action);
    for (let i = 0; i < 5 && s.pending?.kind !== 'priority'; i++) {
      if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: other }] } as DecisionAnswer);
      else s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    }
    for (let i = 0; i < 5 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.objects[other]?.zone).not.toBe('battlefield');
    v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Tragic Slip', 'hand', 'p1'))).toEqual(['Morbid: met (a creature died this turn)']);
    expect(texts(v, find(s, 'Fatal Push', 'hand', 'p1'))).toEqual(['Revolt: met (a permanent of yours left the battlefield this turn)']);
  });

  it('CR 603.4, 614.1c: a raid line checked only as the permanent enters shows in hand, not once it is on the battlefield', () => {
    const s = toMain(scenario([], { p1: { battlefield: ['Rigging Runner', 'Mardu Heart-Piercer'], hand: ['Rigging Runner', 'Mardu Heart-Piercer'] }, defs: DEFS }));
    for (const viewer of ['p1', 'p2'] as const) {
      const v = viewFor(s, viewer);
      expect(texts(v, find(s, 'Rigging Runner', 'battlefield', 'p1'))).toEqual([]);
      expect(texts(v, find(s, 'Mardu Heart-Piercer', 'battlefield', 'p1'))).toEqual([]);
    }
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Rigging Runner', 'hand', 'p1'))).toEqual(['Raid: not met (you have not attacked this turn)']);
    expect(texts(v, find(s, 'Mardu Heart-Piercer', 'hand', 'p1'))).toEqual(['Raid: not met (you have not attacked this turn)']);
  });
});
