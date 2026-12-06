/**
 * CR 601.2h, 702.66a: the delve question ("Exile cards from your graveyard to pay part of ...? Choose up to N (none to pay all the mana).") refuses "none"
 * when the mana sources can't pay the whole cost, as it refuses too few cards, so the player is not sent to a payment that can only be cancelled.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, reject, scenario } from '../m3/scenario';

const ANGLER = compileCard({ name: 'Test Angler', layout: 'normal', mana_cost: '{6}{B}', type_line: 'Creature — Zombie Fish', oracle_text: 'Delve', colors: ['B'], power: '5', toughness: '5' } as OracleCard);
const YARD = compileCard({ name: 'Test Yard', layout: 'normal', mana_cost: '{1}', type_line: 'Sorcery', oracle_text: '', colors: [] } as OracleCard);

function start(): GameState {
  const s0 = scenario(['Swamp'], { defs: [ANGLER, YARD], p1: { hand: ['Test Angler'], battlefield: Array<string>(6).fill('Swamp'), graveyard: ['Test Yard', 'Test Yard'] } });
  return act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Angler', 'hand', 'p1') });
}

describe('delve: "none" is refused when the lands alone cannot pay', () => {
  it('six lands and {6}{B}: choosing no card is refused with the reason; one card is accepted', () => {
    const s = start();
    expect(s.pending?.kind).toBe('chooseObjects');
    const d = s.pending!;
    const r = reject(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'chooseObjects', ids: [] } });
    expect(r.message).toBe('With none chosen the rest of the cost of Test Angler could not be paid.');
    const one = answer(s, { kind: 'chooseObjects', ids: [(d as unknown as { options: string[] }).options[0]!] });
    expect(one.pending?.kind).toBe('payCost');
  });
  it('seven lands: choosing none is still fine (the lands pay all of it)', () => {
    const s0 = scenario(['Swamp'], { defs: [ANGLER, YARD], p1: { hand: ['Test Angler'], battlefield: Array<string>(7).fill('Swamp'), graveyard: ['Test Yard'] } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Angler', 'hand', 'p1') });
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(answer(s, { kind: 'chooseObjects', ids: [] }).pending?.kind).toBe('payCost');
  });
});
