/**
 * edh-j-347: "A player who controls more permanents than each other player can't play lands or cast artifact, creature, or enchantment spells. That player may sacrifice a permanent of
 * their choice for that player to ignore this effect until end of turn." (Damping Engine) played through the engine with a synthetic card compiled by the game's default compiler.
 * CR cites are from memory: unverified.
 *
 *   CR 109.4, 102.2, 604.1   the one player who controls strictly more permanents than every other player is restricted; on a tie nobody is
 *   CR 305.1, 601.2, 101.2   a restricted player can't play a land or cast an artifact, creature or enchantment spell (an instant is fine)
 *   CR 116.2d                the restricted player may sacrifice a permanent to ignore the effect until end of turn (a special action); the other player is not offered it
 */
import { describe, expect, it } from 'vitest';
import { applyAction } from '../../../src/index';
import type { GameState } from '../../../src/index';
import { act, card, drive, find, full, legal, scenario } from '../r4-cost/support';

const ENGINE = card('Test Damping Box', 'Artifact', 'A player who controls more permanents than each other player can\'t play lands or cast artifact, creature, or enchantment spells. That player may sacrifice a permanent of their choice for that player to ignore this effect until end of turn.', '{0}');
const BEAR = card('Test Damped Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const BOLT = card('Test Damped Bolt', 'Instant', 'Test Damped Bolt deals 1 damage to any target.', '{0}');
const defs = [ENGINE, BEAR, BOLT];
const ignoreActions = (s: GameState, p: string) => legal(s, p, 'special').filter((a) => (a.action as { kind?: string }).kind === 'ignoreEffect');
const canPlayLand = (s: GameState, p: string): boolean => legal(s, p, 'playLand').length > 0;
const canCast = (s: GameState, p: string, name: string): boolean => legal(s, p, 'cast').some((a) => a.label.includes(name));

/** p1 has the Engine and `p1n` other permanents (Plains), p2 has `p2n`. */
const game = (p1n: number, p2n: number, players?: number): GameState => scenario([], {
  defs, p1: { hand: ['Plains', 'Test Damped Bear', 'Test Damped Bolt'], battlefield: ['Test Damping Box', ...Array(p1n).fill('Plains') as string[]] }, p2: { battlefield: Array(p2n).fill('Plains') as string[] },
  ...(players !== undefined ? { players } : {}),
} as never);

describe('CR 109.4, 102.2, 305.1, 601.2, 116.2d: Damping Engine', () => {
  it('is full', () => expect(full(ENGINE)).toBe(true));

  it('the player with strictly more permanents can\'t play a land or cast a creature spell, but can cast an instant', () => {
    const s = game(2, 1);
    expect(canPlayLand(s, 'p1')).toBe(false);
    expect(canCast(s, 'p1', 'Test Damped Bear')).toBe(false);
    expect(canCast(s, 'p1', 'Test Damped Bolt')).toBe(true);
    expect(applyAction(s, { type: 'playLand', player: 'p1', card: find(s, 'Plains', 'hand') }).error).toBeDefined();
  });

  it('negative: a tie for the most permanents restricts nobody (3 and 3)', () => {
    const s = game(2, 3);
    expect(canPlayLand(s, 'p1')).toBe(true);
    expect(canCast(s, 'p1', 'Test Damped Bear')).toBe(true);
  });

  it('negative: the player with fewer permanents is not restricted', () => {
    const s = game(0, 3);
    expect(canPlayLand(s, 'p1')).toBe(true);
    expect(canCast(s, 'p1', 'Test Damped Bear')).toBe(true);
  });

  it('CR 116.2d: the restricted player may sacrifice a permanent to ignore it until end of turn; then a land can be played; the other player is not offered the action', () => {
    const s0 = game(2, 1);
    expect(ignoreActions(s0, 'p2')).toEqual([]);
    const acts = ignoreActions(s0, 'p1');
    expect(acts.length).toBe(1);
    const lands = s0.zones.battlefield.filter((id) => s0.objects[id]!.defId === 'Plains' && s0.objects[id]!.controller === 'p1');
    const s1 = drive(act(s0, acts[0]!.action), { objects: [[lands[0]!]] });
    expect(s1.zones.battlefield).not.toContain(lands[0]!);
    expect(canPlayLand(s1, 'p1')).toBe(true);
    expect(canCast(s1, 'p1', 'Test Damped Bear')).toBe(true);
    expect(ignoreActions(s1, 'p1')).toEqual([]); // paid this turn
  });
});
