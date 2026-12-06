/**
 * Commander group F, third wave, round edh-h-31: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * design 6.10), with their negative cases. CR cites from memory (unverified).
 *
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { life, scenario } from '../../m3/scenario';
import { castWith, synthetic } from '../../m6/costs/support';
import { full, resolveAll } from '../cmd3/helpers';

describe('CR 702.56a, 105.2, 707.10: "Each spell you cast that\'s exactly three colors has replicate {3}." (Threefold Signal)', () => {
  const SIGNAL = synthetic('Test Triple Beacon', 'Artifact', '{0}', "Each spell you cast that's exactly three colors has replicate {1}.");
  const TRI = synthetic('Test Tri Spell', 'Sorcery', '{0}', 'You gain 1 life.', { colors: ['W', 'U', 'B'] });
  const DUO = synthetic('Test Duo Spell', 'Sorcery', '{0}', 'You gain 1 life.', { colors: ['W', 'U'] });
  const FOUR = synthetic('Test Quad Spell', 'Sorcery', '{0}', 'You gain 1 life.', { colors: ['W', 'U', 'B', 'R'] });
  const D = [SIGNAL, TRI, DUO, FOUR];
  const board = (signal = true): GameState => scenario([], { defs: D, p1: { hand: ['Test Tri Spell', 'Test Duo Spell', 'Test Quad Spell'], battlefield: [...(signal ? ['Test Triple Beacon'] : []), 'Plains', 'Plains', 'Plains'] } });
  it('is full', () => expect(full(SIGNAL), JSON.stringify(SIGNAL.automation)).toBe(true));
  it('a spell of exactly three colors asks how many times to pay replicate: paid twice, it is copied twice', () => {
    let s = castWith(board(), 'Test Tri Spell', [{ kind: 'chooseNumber', n: 2 }]);
    expect(s.zones.stack.length).toBe(2); // the spell and the replicate trigger
    s = resolveAll(s);
    expect(life(s, 'p1')).toBe(23); // the spell and its two copies
  });
  it('negative: a two-colored spell and a four-colored spell have no replicate', () => {
    for (const name of ['Test Duo Spell', 'Test Quad Spell']) {
      const s = castWith(board(), name);
      expect(s.pending?.kind, name).not.toBe('chooseNumber');
      expect(s.zones.stack.length, name).toBe(1);
    }
  });
  it('negative: without the artifact the three-colored spell has no replicate', () => {
    const s = castWith(board(false), 'Test Tri Spell');
    expect(s.pending?.kind).not.toBe('chooseNumber');
  });
});
