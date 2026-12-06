/**
 * edh-j-508 (Commander effort, replacement worker): the behavior of the round's engine piece, the player's own mana ability "pay N life: add {C}"
 * (core/special/life-mana.ts, permission `lifeForColorless`). Each test is named after the rule it checks and has its negative case.
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, advanceTo, legal, life, pool, reject, scenario } from '../../m3/scenario';
import { castWith, synthetic } from '../../m6/costs/support';
import { full, resolveAll } from '../cmd3/helpers';
import { Game } from '../../../src/core/game';
import { hasPriorityActions } from '../../../src/core/legal';

const LIFEMANA = synthetic('Test Lifewell', 'Instant', '{0}', 'Until end of turn, any time you could activate a mana ability, you may pay 2 life. If you do, add {C}.');
const LIFE1 = synthetic('Test Lifewell One', 'Instant', '{0}', 'Until end of turn, any time you could activate a mana ability, you may pay 1 life. If you do, add {C}.');
const PROBE = synthetic('Test Colorless Spell', 'Sorcery', '{3}', 'You gain 1 life.');
const DEFS = [LIFEMANA, LIFE1, PROBE];
const lifeActions = (s: GameState, p: 'p1' | 'p2' = 'p1') => legal(s, p, 'special').filter((a) => a.action.type === 'special' && a.action.kind === 'lifeForColorless');
const lifeAction = (s: GameState, p: 'p1' | 'p2' = 'p1') => lifeActions(s, p)[0]!.action;

function board(cast: 'two' | 'one' | 'none' = 'two', startLife = 20): GameState {
  let s = scenario(['Forest'], { defs: DEFS, p1: { hand: ['Test Lifewell', 'Test Lifewell One', 'Test Colorless Spell'] } });
  s = { ...s, players: s.players.map((p) => (p.id === 'p1' ? { ...p, life: startLife } : p)) };
  if (cast === 'two') s = resolveAll(castWith(s, 'Test Lifewell'));
  if (cast === 'one') s = resolveAll(castWith(s, 'Test Lifewell One'));
  return s;
}

describe('CR 605.1a, 119.4, 609.4: "Until end of turn, any time you could activate a mana ability, you may pay N life. If you do, add {C}." (Channel)', () => {
  it('is automated', () => {
    expect(full(LIFEMANA)).toBe(true);
    expect(full(LIFE1)).toBe(true);
  });
  it('lists no life action before the effect has resolved (negative)', () => {
    expect(lifeActions(board('none'))).toEqual([]);
  });
  it('pays the life and puts {C} in the pool, as often as the player likes (CR 605.3b: no stack, no priority change)', () => {
    let s = board('two');
    expect(lifeActions(s).length).toBe(1);
    s = act(s, lifeAction(s));
    expect(life(s, 'p1')).toBe(18);
    expect(pool(s, 'p1')).toBe('C');
    expect(s.zones.stack.length).toBe(0);
    s = act(s, lifeAction(s));
    s = act(s, lifeAction(s));
    expect(life(s, 'p1')).toBe(14);
    expect(pool(s, 'p1')).toBe('CCC');
  });
  it('the mana pays for a spell: three {C} cast a {3} spell', () => {
    let s = board('one');
    for (let i = 0; i < 3; i++) s = act(s, lifeAction(s));
    expect(life(s, 'p1')).toBe(17);
    s = resolveAll(castWith(s, 'Test Colorless Spell'));
    expect(life(s, 'p1')).toBe(18);
  });
  it('is not listed as something to do for auto-pass (it is a mana ability)', () => {
    const a = legal(board('two'), 'p1', 'special').find((x) => x.action.type === 'special' && x.action.kind === 'lifeForColorless')!;
    expect(a.isMana).toBe(true);
  });
  it('negative: a player cannot pay more life than they have (CR 119.4): at 2 life the 2-life payment is allowed once, at 1 life not at all', () => {
    let s = board('two', 2);
    s = act(s, lifeAction(s));
    expect(life(s, 'p1')).toBe(0);
    expect(lifeActions(s)).toEqual([]);
    const s1 = board('two', 1);
    expect(lifeActions(s1)).toEqual([]);
    expect(reject(s1, { type: 'special', player: 'p1', kind: 'lifeForColorless' }).rules).toContain('CR 119.4');
  });
  it("negative: the opponent gets nothing from your effect, and can't take the action", () => {
    const s = board('two');
    expect(lifeActions(s, 'p2')).toEqual([]);
    expect(reject(s, { type: 'special', player: 'p2', kind: 'lifeForColorless' }).rules.length).toBeGreaterThan(0);
  });
  it('negative: the effect ends with the turn (CR 611.2a): next turn the action is gone', () => {
    let s = board('two');
    expect(lifeActions(s).length).toBe(1);
    s = advanceTo(s, 3, 'upkeep');
    expect(lifeActions(s, 'p1')).toEqual([]);
  });
  it('negative: the mana empties with the step (CR 500.5): nothing is left after the turn ends', () => {
    let s = board('two');
    s = act(s, lifeAction(s));
    s = advanceTo(s, 3, 'upkeep');
    expect(pool(s, 'p1')).toBe('');
  });
});

describe('CR 605.1a: the mana of the life action counts for auto-pass (the player is stopped when it could pay for a spell)', () => {
  const stops = (cast: boolean): boolean => {
    let s = scenario([], { defs: DEFS, p1: { hand: cast ? ['Test Lifewell One', 'Test Colorless Spell'] : ['Test Colorless Spell'] } });
    if (cast) s = resolveAll(castWith(s, 'Test Lifewell One'));
    return hasPriorityActions(new Game(s), 'p1');
  };
  it('with the effect and a {3} spell in hand but no lands, p1 still has something to do', () => expect(stops(true)).toBe(true));
  it('negative: without the effect the same hand and no lands gives nothing to do (auto-pass would skip them)', () => expect(stops(false)).toBe(false));
});
