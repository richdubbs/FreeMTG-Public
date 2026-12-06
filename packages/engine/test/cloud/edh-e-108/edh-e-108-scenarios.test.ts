/**
 * edh-e-108 (Commander group E): the round's readings played through the engine with synthetic cards (invented names, design 6.10).
 *   CR 701.9a, 201.3, 608.2c "Choose a nonland card name. Target player reveals their hand. That player discards a card with that name. If they can't, you draw a card.": the player discards
 *                            a card of the chosen name from their hand; with none, the caster draws
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, answer, find, pass, scenario, zoneNames } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';
const player = (id: string): TargetChoice => ({ kind: 'player', id } as TargetChoice);

// ---- discard a card with the chosen name -----------------------------------------------------------------------------------------------------------------
const SNARE = card('Test Mind Snare', 'Sorcery', 'Choose a nonland card name. Target player reveals their hand. That player discards a card with that name. If they can\'t, you draw a card.');
const OX = card('Test Ox', 'Creature — Ox', '', ['2', '2']);
const HOG = card('Test Hog', 'Creature — Boar', '', ['2', '2']);

function snare(hand2: string[], name: string): GameState {
  const s0 = scenario([], { p1: { hand: ['Test Mind Snare'], library: ['Test Hog', 'Test Hog', 'Test Hog'] }, p2: { hand: hand2, library: ['Test Hog', 'Test Hog'] }, defs: [SNARE, OX, HOG] });
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Mind Snare', 'hand', 'p1') });
  for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind === 'chooseTargets' || s.pending?.kind === 'chooseName' || s.pending?.kind === 'chooseObjects'); i++) {
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [player('p2')] });
    else if (s.pending?.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name });
    else if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [(s.pending as unknown as { options: string[] }).options[0]!] });
    else s = pass(s);
  }
  return s;
}

describe('CR 701.9a, 201.3, 608.2c: the player discards a card with the chosen name; if they can\'t, you draw', () => {
  it('is automated', () => expect(full(SNARE), JSON.stringify(SNARE.automation)).toBe(true));
  it('a card of that name is discarded (one of two copies) and the caster does not draw', () => {
    const s = snare(['Test Ox', 'Test Ox', 'Test Hog'], 'Test Ox');
    expect(zoneNames(s, 'graveyard', 'p2')).toEqual(['Test Ox']);
    expect(zoneNames(s, 'hand', 'p2').sort()).toEqual(['Test Hog', 'Test Ox']);
    expect(zoneNames(s, 'hand', 'p1')).toEqual([]);
  });
  it('negative: no card of that name in hand: nothing is discarded and the caster draws a card', () => {
    const s = snare(['Test Hog'], 'Test Ox');
    expect(zoneNames(s, 'graveyard', 'p2')).toEqual([]);
    expect(zoneNames(s, 'hand', 'p2')).toEqual(['Test Hog']);
    expect(zoneNames(s, 'hand', 'p1').length).toBe(1);
  });
  it('negative: an empty hand also draws', () => {
    const s = snare([], 'Test Ox');
    expect(zoneNames(s, 'hand', 'p1').length).toBe(1);
  });
});
