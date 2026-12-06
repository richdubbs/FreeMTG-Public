/**
 * Choices made while a spell is cast or resolves are seen by the players: the division of damage announced with the targets is in the cast's log line
 * (CR 601.2d: announced as the spell is cast, so public), and the pile choices of Fact or Fiction name the card that asks them (CR 608.2d).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const ARC = card('Arc Lightning', 'Sorcery', 'Arc Lightning deals 3 damage divided as you choose among one, two, or three targets.');
const FACT = card('Fact or Fiction', 'Instant', 'Reveal the top five cards of your library. An opponent separates those cards into two piles. Put one pile into your hand and the other into your graveyard.');

function main1(s: GameState): GameState {
  for (let i = 0; i < 10 && s.turn.step !== 'main1'; i++) s = pass(s);
  return s;
}

describe('choices made for a spell are shown', () => {
  it('CR 601.2d: the cast log line gives each target its share of the divided damage', () => {
    let s = main1(scenario([], { p1: { hand: ['Arc Lightning'] }, p2: { battlefield: ['Test Bear'] }, defs: [ARC, BEAR] }));
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Arc Lightning', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }, { kind: 'object', id: find(s, 'Test Bear', 'battlefield', 'p2') }] } as DecisionAnswer);
    expect(s.pending?.kind).toBe('chooseDivision');
    s = answer(s, { kind: 'chooseDivision', amounts: [1, 2] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    expect(s.log.some((l) => l.text === 'Alice casts Arc Lightning targeting Bob (1 damage), Test Bear (2 damage).')).toBe(true);
  });

  it('CR 601.2d: a single target gets the whole amount, and the line says so', () => {
    let s = main1(scenario([], { p1: { hand: ['Arc Lightning'] }, p2: { battlefield: ['Test Bear'] }, defs: [ARC, BEAR] }));
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Arc Lightning', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    expect(s.log.some((l) => l.text === 'Alice casts Arc Lightning targeting Bob (3 damage).')).toBe(true);
  });

  it('CR 608.2d: the separating and the pile choice of Fact or Fiction say which card asks', () => {
    let s = main1(scenario([], { p1: { hand: ['Fact or Fiction'], library: Array(6).fill('Test Bear') }, defs: [FACT, BEAR] }));
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fact or Fiction', 'hand', 'p1') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = pass(pass(s));
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p2' });
    expect(s.pending!.prompt).toMatch(/^Fact or Fiction: separate these cards into two piles/);
    s = answer(s, { kind: 'chooseObjects', ids: [(s.pending as { options: string[] }).options[0]!] });
    expect(s.pending).toMatchObject({ kind: 'chooseOption', player: 'p1', prompt: 'Fact or Fiction: choose a pile.' });
  });
});
