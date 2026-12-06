/**
 * CR 616.1, 609.3: the questions about replacement effects (which one applies first, "apply this effect?") name the card the event is about, so a player asked
 * about two discarded cards in a row can tell which card each question is about (Library of Leng with a two-card discard).
 */
import { describe, expect, it } from 'vitest';
import { answer, pass } from '../m3/scenario';
import type { GameState } from '../../src/index';
import { card, cast, find, scenario } from '../cloud/r3-cost/support';

const VAULT = card('Test Lore Vault', 'Artifact', 'If an effect causes you to discard a card, discard it, but you may put it on top of your library instead of into your graveyard.');
const VOID = card('Test Grave Void', 'Enchantment', 'If a card would be put into a graveyard from anywhere, exile it instead.');
const SHRED = card('Test Shred', 'Sorcery', 'Target player discards a card.');
const NOTE = card('Test Spare Note', 'Sorcery', 'You gain 1 life.');
const defs = [VAULT, VOID, SHRED, NOTE];
const tgt = { targets: [[{ kind: 'player' as const, id: 'p1' }]] };

/** Passes and answers the discard choice until a replacement question is pending. */
function toQuestion(s0: GameState, note: string): GameState {
  let s = s0;
  for (let i = 0; i < 20 && s.pending; i++) {
    const d = s.pending;
    if (d.kind === 'yesNo' || d.kind === 'chooseReplacement') return s;
    s = d.kind === 'priority' ? pass(s) : answer(s, { kind: 'chooseObjects', ids: [note] });
  }
  return s;
}

describe('replacement questions name the card (CR 616.1, 609.3)', () => {
  it('"apply this effect?" names the discarded card', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Lore Vault'], hand: ['Test Shred', 'Test Spare Note'] }, defs });
    const s = toQuestion(cast(s0, 'Test Shred', tgt), find(s0, 'Test Spare Note', 'hand', 'p1'));
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.prompt).toBe('Test Lore Vault: If an effect causes you to discard a card, discard it, but you may put it on top of your library instead of into your graveyard. (it: Test Spare Note) Do you?');
  });
  it('"which effect first" names the discarded card', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Lore Vault', 'Test Grave Void'], hand: ['Test Shred', 'Test Spare Note'] }, defs });
    const s = toQuestion(cast(s0, 'Test Shred', tgt), find(s0, 'Test Spare Note', 'hand', 'p1'));
    expect(s.pending?.kind).toBe('chooseReplacement');
    expect(s.pending?.prompt).toBe('Choose which replacement or prevention effect to apply first to Test Spare Note being discarded.');
  });
});

describe('a card in hand is named to its owner (CR 400.2)', () => {
  it('the opponent\'s own Library of Leng question names their own discarded card', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Lore Vault'], hand: ['Test Shred'] }, p2: { battlefield: ['Test Lore Vault'], hand: ['Test Spare Note'] }, defs });
    const s = toQuestion(cast(s0, 'Test Shred', { targets: [[{ kind: 'player' as const, id: 'p2' }]] }), find(s0, 'Test Spare Note', 'hand', 'p2'));
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.player).toBe('p2');
    expect(s.pending?.prompt).toBe('Test Lore Vault: If an effect causes you to discard a card, discard it, but you may put it on top of your library instead of into your graveyard. (it: Test Spare Note) Do you?');
  });
});
