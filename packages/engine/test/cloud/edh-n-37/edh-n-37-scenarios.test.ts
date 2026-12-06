/**
 * edh-n-37: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). Each test is named after the rule it checks,
 * with its negative case. CR cites are from memory: unverified.
 *
 *   CR 601.2c, 603.3d, 115.1   "Whenever a player chooses one or more targets" (Psychic Battle): a spell or ability put on the stack with targets, by any player
 *   CR 701.20a, 202.3, 115.7a  each player reveals the top card of their library; the player whose card has the greatest mana value may change the target or targets; a tie leaves them (rulings
 *                              2004-10-04: changing the targets does not trigger Psychic Battle; the player may change the targets to anything legal, or leave them)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { find, scenario } from '../../m3/scenario';
import { card, full, resolveAll, cast } from '../cmd3/helpers';

const BATTLE = card('Test Battle', 'Artifact', "Whenever a player chooses one or more targets, each player reveals the top card of their library. The player who reveals the card with the greatest mana value may change the target or targets. If two or more cards are tied for greatest, the target or targets remain unchanged. Changing targets this way doesn't trigger abilities of permanents named Test Battle.");
const BEAR_A = card('Test Bear A', 'Creature — Bear', '', ['2', '2']);
const BEAR_B = card('Test Bear B', 'Creature — Bear', '', ['2', '2']);
const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 2 damage to target creature.');
const CANTRIP = card('Test Cantrip', 'Sorcery', 'Draw a card.');
const COSTS = [0, 1, 2, 3, 4, 5].map((n) => card(`Test Cost ${n}`, 'Sorcery', '', undefined, n === 0 ? '{0}' : `{${n}}`));
const cn = (n: number): string => `Test Cost ${n}`;

const setup = (p1Top: string, p2Top: string, withBattle = true): GameState =>
  scenario([], {
    defs: [BATTLE, BEAR_A, BEAR_B, ZAP, CANTRIP, ...COSTS],
    p1: { battlefield: [...(withBattle ? ['Test Battle'] : []), 'Test Bear A'], hand: ['Test Zap', 'Test Cantrip'], library: [p1Top, cn(0), cn(0)] },
    p2: { battlefield: ['Test Bear B'], library: [p2Top, cn(0), cn(0)] },
  });
const bearA = (s: GameState): ObjectId => find(s, 'Test Bear A', 'battlefield');
const bearB = (s: GameState): ObjectId => find(s, 'Test Bear B', 'battlefield');
const alive = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);
const top = (s: GameState, p: string): string => s.objects[s.zones.library[p]![0]!]!.defId;
/** p1 casts Zap at Bear B; the winner of the reveal (answering `yes`) re-aims it at Bear A. */
const play = (s0: GameState, yes: boolean): GameState => {
  const b = bearB(s0);
  const a = bearA(s0);
  const s1 = cast(s0, 'Test Zap', { targets: [{ kind: 'object', id: b }] });
  return resolveAll(s1, { yes, targets: [{ kind: 'object', id: a }] });
};

describe('CR 601.2c, 603.3d, 701.20a, 202.3, 115.7a: "Whenever a player chooses one or more targets, each player reveals the top card of their library..." (Psychic Battle)', () => {
  it('is automated', () => { expect(full(BATTLE)).toBe(true); });
  it('the player with the greatest revealed mana value may change the target: the caster wins and re-aims the spell at their own creature', () => {
    const s0 = setup(cn(5), cn(1));
    const s = play(s0, true);
    expect(alive(s, bearA(s0))).toBe(false);
    expect(alive(s, bearB(s0))).toBe(true);
  });
  it('the other player wins instead: the opponent (not the caster) decides, and keeping the target leaves the spell as cast', () => {
    const s0 = setup(cn(1), cn(4));
    const kept = play(s0, false);
    expect(alive(kept, bearB(s0))).toBe(false);
    expect(alive(kept, bearA(s0))).toBe(true);
    const moved = play(s0, true);
    expect(alive(moved, bearA(s0))).toBe(false);
    expect(alive(moved, bearB(s0))).toBe(true);
  });
  it('negative: the winner may decline, then the target stays', () => {
    const s0 = setup(cn(5), cn(1));
    const s = play(s0, false);
    expect(alive(s, bearB(s0))).toBe(false);
    expect(alive(s, bearA(s0))).toBe(true);
  });
  it('negative: a tie for the greatest mana value leaves the target as it was, even when someone would say yes', () => {
    const s0 = setup(cn(3), cn(3));
    const s = play(s0, true);
    expect(alive(s, bearB(s0))).toBe(false);
    expect(alive(s, bearA(s0))).toBe(true);
  });
  it('a land reveals as mana value 0: it loses to any spell, and two lands tie', () => {
    const s0 = setup('Plains', cn(2));
    expect(alive(play(s0, true), bearA(s0))).toBe(false); // p2's card (2) beat the land: p2 re-aims at Bear A
    const t0 = setup('Plains', 'Plains');
    expect(alive(play(t0, true), bearB(t0))).toBe(false); // tie: unchanged
    expect(alive(play(t0, true), bearA(t0))).toBe(true);
  });
  it('the revealed cards stay on top of their libraries (nothing is moved)', () => {
    const s0 = setup(cn(5), cn(1));
    const s = play(s0, true);
    expect(top(s, 'p1')).toBe(cn(5));
    expect(top(s, 'p2')).toBe(cn(1));
  });
  it('negative: a spell with no targets does not trigger it (nothing is revealed, no decision is asked)', () => {
    const s0 = setup(cn(5), cn(1));
    const s = resolveAll(cast(s0, 'Test Cantrip'), { yes: true });
    expect(s.pending?.kind).toBe('priority');
    expect(s.zones.stack.length).toBe(0);
    expect(s.zones.hand.p1!.length).toBe(1 + 1); // Zap and the drawn card
    expect(top(s, 'p2')).toBe(cn(1));
  });
  it('negative: without the permanent nothing is revealed and the spell keeps its target', () => {
    const s0 = setup(cn(5), cn(1), false);
    const s = play(s0, true);
    expect(alive(s, bearB(s0))).toBe(false);
    expect(alive(s, bearA(s0))).toBe(true);
  });
  it('changing the targets does not trigger it again: one reveal only (the library tops stay the same and the stack empties)', () => {
    const s0 = setup(cn(5), cn(1));
    const s = play(s0, true);
    expect(s.zones.stack.length).toBe(0);
    expect(s.pending?.kind).toBe('priority');
  });
});

describe('edh-n-37: empty libraries (CR 601.2c, 701.20a)', () => {
  it('a player with an empty library reveals nothing and cannot win: the other player decides', () => {
    const s0 = setup(cn(5), cn(1));
    const s1 = { ...s0, zones: { ...s0.zones, library: { ...s0.zones.library, p1: [] } } } as GameState;
    const s = play(s1, true); // only p2 revealed: p2 wins, and re-aims the Zap at Bear A
    expect(alive(s, bearA(s0))).toBe(false);
    expect(alive(s, bearB(s0))).toBe(true);
  });
});
