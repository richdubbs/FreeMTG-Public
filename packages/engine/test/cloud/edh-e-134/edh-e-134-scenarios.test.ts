/**
 * edh-e-134 (Commander group E, round edh-e-134): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Bob (p2) controls the enchantment, Alice (p1) the permanents it watches (she has priority). Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (unverified, from memory).
 *
 *   CR 602.2, 605.3b, 107.5, 701.26a   "Whenever an artifact becomes tapped or a player activates an artifact's ability without {T} in its activation cost, ~ deals 1 damage to that artifact's controller."
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type GameState } from '../../../src/index';
import { act, find, life, scenario } from '../../m3/scenario';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const WIND = card('Test Wind', 'Enchantment', "Whenever an artifact becomes tapped or a player activates an artifact's ability without {T} in its activation cost, ~ deals 1 damage to that artifact's controller.");
const FREE = card('Test Free Gadget', 'Artifact', '{0}: You gain 1 life.');
const TAPPER = card('Test Tap Gadget', 'Artifact', '{T}: You gain 1 life.');
const MANA = card('Test Mana Rock', 'Artifact', '{T}: Add {C}.');
const SAC = card('Test Sac Gadget', 'Artifact', '{0}, Sacrifice ~: You gain 1 life.');
const LEECH = card('Test Leech', 'Enchantment', "Whenever an artifact an opponent controls becomes tapped or an opponent activates an artifact's ability without {T} in its activation cost, you gain 1 life.");
const IMP = card('Test Imp', 'Creature — Imp', '{0}: You gain 1 life.', ['1', '1']);

const game = (p1: string[], p2: string[] = ['Test Wind']): GameState => scenario([], { defs: [WIND, LEECH, FREE, TAPPER, MANA, SAC, IMP], p1: { battlefield: p1 }, p2: { battlefield: p2 } });
const activate = (s: GameState, name: string, player = 'p1'): GameState => {
  const src = find(s, name, 'battlefield', player);
  const a = act(s, { type: 'activate', player, source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key });
  return resolveAll(settle(a, { targets: [] }), {});
};

describe('CR 602.2, 107.5: an artifact ability without {T} in its cost, or an artifact becoming tapped', () => {
  it('is full', () => expect(full(WIND)).toBe(true));
  it('an ability with no {T} in its cost hurts the artifact\'s controller (not the enchantment\'s controller)', () => {
    const s0 = game(['Test Free Gadget']);
    const s = activate(s0, 'Test Free Gadget');
    expect(life(s, 'p1')).toBe(life(s0, 'p1') - 1 + 1); // 1 damage from the trigger, 1 life from the ability
    expect(life(s, 'p2')).toBe(life(s0, 'p2'));
  });
  it('a {T} ability triggers once, as the artifact becomes tapped (not twice)', () => {
    const s0 = game(['Test Tap Gadget']);
    const s = activate(s0, 'Test Tap Gadget');
    expect(life(s, 'p1')).toBe(life(s0, 'p1') - 1 + 1);
  });
  it('tapping an artifact for mana is becoming tapped: once', () => {
    const s0 = game(['Test Mana Rock']);
    const s = activate(s0, 'Test Mana Rock');
    expect(life(s, 'p1')).toBe(life(s0, 'p1') - 1);
  });
  it('negative: a non-artifact permanent\'s ability with no {T} does nothing', () => {
    const s0 = game(['Test Imp']);
    const s = activate(s0, 'Test Imp');
    expect(life(s, 'p1')).toBe(life(s0, 'p1') + 1);
  });
  it('a sacrifice-only ability (no {T}) triggers; the artifact is gone but its controller (last known) is hurt', () => {
    const s0 = game(['Test Sac Gadget']);
    const s = activate(s0, 'Test Sac Gadget');
    expect(life(s, 'p1')).toBe(life(s0, 'p1') - 1 + 1);
    expect(life(s, 'p2')).toBe(life(s0, 'p2'));
  });
});

describe('CR 602.2, 107.5: "an opponent activates an artifact\'s ability without {T}": the opponent is the activating player', () => {
  it('is full', () => expect(full(LEECH)).toBe(true));
  it('negative: the enchantment\'s own controller activating their own artifact does not trigger it', () => {
    const s0 = game(['Test Leech', 'Test Free Gadget'], []);
    const s = activate(s0, 'Test Free Gadget');
    expect(life(s, 'p1')).toBe(life(s0, 'p1') + 1); // only the gadget's own life gain
  });
});
