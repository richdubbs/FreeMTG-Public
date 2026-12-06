/**
 * Commander group E, part K=2, round edh-k-7: the round's cards played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Alice (p1) is the active player of turn 1, Bob (p2) the other player. CR cites are from memory: unverified.
 *
 *   CR 608.2d, 205.2a, 702.26a   "At the beginning of each player's upkeep, that player chooses artifact, creature, land, or non-Aura enchantment. All nontoken permanents of that type phase out." (Teferi's Realm)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { answer, card, cast, find, full, passBoth, resolveAll, scenario } from '../r3-cost/support';
import { declareAttackers, declareBlockers } from '../../m4/helpers';

describe('Teferi\'s Realm: the player whose upkeep it is chooses a kind and every nontoken permanent of it phases out (CR 608.2d, 205.2a, 702.26a)', () => {
  const REALM = card('Test Phase Realm', 'Enchantment', 'At the beginning of each player\'s upkeep, that player chooses artifact, creature, land, or non-Aura enchantment. All nontoken permanents of that type phase out.');
  const RELIC = card('Test Old Relic', 'Artifact', '', '{0}');
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const BANNER = card('Test Banner', 'Enchantment', '', '{0}');
  const BOON = card('Test Boon', 'Enchantment — Aura', 'Enchant creature', '{0}');
  const FEN = card('Test Fen', 'Land', '');
  const SPAWN = card('Test Spawner', 'Creature — Elf', 'When this creature enters, create a 1/1 white Spirit creature token.', '{0}', ['1', '1']);
  const defs = [REALM, RELIC, BEAR, BANNER, BOON, FEN, SPAWN];
  const phased = (s: GameState, name: string, p: 'p1' | 'p2'): boolean[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === p).map((id) => s.objects[id]!.phasedOut === true);
  const start = () => {
    const s0 = scenario([], { p1: { hand: ['Test Spawner'], battlefield: ['Test Phase Realm', 'Test Old Relic', 'Test Plain Bear', 'Test Banner', 'Test Fen'] }, p2: { battlefield: ['Test Old Relic', 'Test Plain Bear', 'Test Fen'] }, defs } as never);
    return resolveAll(cast(s0, 'Test Spawner'));
  };
  const toChoice = (s0: GameState): GameState => {
    let s = s0;
    for (let i = 0; i < 40 && s.pending?.kind !== 'chooseName'; i++) {
      s = s.pending?.kind === 'declareAttackers' ? declareAttackers(s, []) : s.pending?.kind === 'declareBlockers' ? declareBlockers(s, []) : passBoth(s);
    }
    return s;
  };
  it('is automated', () => expect(full(REALM)).toBe(true));
  it('the active player (Bob, in his upkeep) chooses among exactly the four kinds; a creature choice phases out both players\' nontoken creatures and nothing else, tokens stay', () => {
    const s = toChoice(start());
    expect((s.pending as { player?: string }).player).toBe('p2');
    expect((s.pending as unknown as { options?: string[] }).options).toEqual(['Artifact', 'Creature', 'Land', 'Non-Aura Enchantment']);
    const t = answer(s, { kind: 'chooseName', name: 'Creature' });
    expect(phased(t, 'Test Plain Bear', 'p1')).toEqual([true]);
    expect(phased(t, 'Test Plain Bear', 'p2')).toEqual([true]);
    expect(phased(t, 'Test Spawner', 'p1')).toEqual([true]);
    const token = t.zones.battlefield.filter((id) => t.objects[id]!.kind === 'token');
    expect(token.length).toBe(1);
    expect(t.objects[token[0]!]!.phasedOut).toBeFalsy(); // a token is not phased out
    expect(phased(t, 'Test Old Relic', 'p1')).toEqual([false]);
    expect(phased(t, 'Test Fen', 'p2')).toEqual([false]);
    expect(phased(t, 'Test Banner', 'p1')).toEqual([false]);
  });
  it('non-Aura enchantment: the Realm itself and other non-Aura enchantments phase out, artifacts and lands do not', () => {
    const t = answer(toChoice(start()), { kind: 'chooseName', name: 'Non-Aura Enchantment' });
    expect(phased(t, 'Test Banner', 'p1')).toEqual([true]);
    expect(phased(t, 'Test Phase Realm', 'p1')).toEqual([true]);
    expect(phased(t, 'Test Old Relic', 'p1')).toEqual([false]);
    expect(phased(t, 'Test Fen', 'p1')).toEqual([false]);
    expect(phased(t, 'Test Plain Bear', 'p2')).toEqual([false]);
  });
  it('negative: an artifact choice leaves lands and creatures; a value outside the four kinds is refused', () => {
    const s = toChoice(start());
    expect(() => answer(s, { kind: 'chooseName', name: 'Enchantment' })).toThrow();
    const t = answer(s, { kind: 'chooseName', name: 'Artifact' });
    expect(phased(t, 'Test Old Relic', 'p2')).toEqual([true]);
    expect(phased(t, 'Test Old Relic', 'p1')).toEqual([true]);
    expect(phased(t, 'Test Plain Bear', 'p1')).toEqual([false]);
  });
});
