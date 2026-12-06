/**
 * Commander worker K=2, round edh-k-22: the round's card played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Alice (p1) is the active player of turn 1, Bob (p2) the other player. CR cites are from memory: unverified.
 *
 *   CR 601.2, 707.12, 118.9, 607.2a   "Whenever a player casts an instant or sorcery card, exile it. Then that player copies each instant or sorcery card exiled with this enchantment.
 *   For each copy, the player may cast the copy without paying its mana cost." (Eye of the Storm)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { answer, card, cast, find, full, scenario } from '../r3-cost/support';
import { pass } from '../../m3/scenario';

const EYE = card('Test Storm Eye', 'Enchantment', 'Whenever a player casts an instant or sorcery card, exile it. Then that player copies each instant or sorcery card exiled with this enchantment. For each copy, the player may cast the copy without paying its mana cost.', '{0}');
const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 2 damage to each opponent.', '{0}');
const BOLT = card('Test Bolt', 'Sorcery', 'Test Bolt deals 3 damage to each opponent.', '{0}');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const defs = [EYE, ZAP, BOLT, BEAR];
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;

/** Pass priority, answering "may cast the copy?" questions from `yes` (in order), until the stack is empty again. */
function settle(s0: GameState, yes: boolean[]): GameState {
  let s = s0;
  const q = [...yes];
  for (let i = 0; i < 60; i++) {
    if (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: q.shift() ?? false });
    else if (s.pending?.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    else if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (s.pending?.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else if (s.pending?.kind === 'priority') return s;
    else throw new Error(`unexpected ${s.pending?.kind}: ${JSON.stringify(s.pending).slice(0, 200)}`);
  }
  throw new Error('did not settle');
}
const mk = () => scenario([], { p1: { hand: ['Test Zap', 'Test Bolt'], battlefield: ['Test Storm Eye'] }, p2: { battlefield: [] }, defs } as never);
const exiledNames = (s: GameState): string[] => s.zones.exile.map((id) => s.defs[s.objects[id]!.defId]!.name).sort();

describe('Eye of the Storm: "exile it. Then that player copies each instant or sorcery card exiled with this enchantment ... may cast the copy" (CR 601.2, 707.12, 118.9)', () => {
  it('is automated', () => expect(full(EYE)).toBe(true));
  it('the cast spell is exiled and does not resolve; its copy may be cast free and then resolves', () => {
    let s = cast(mk(), 'Test Zap', {});
    s = settle(s, [true]);
    expect(life(s, 'p2')).toBe(18); // the copy resolved, not the exiled original
    expect(exiledNames(s)).toEqual(['Test Zap']); // the original stays exiled with the enchantment
  });
  it('declining the copy: the spell stays exiled and nothing happens', () => {
    let s = cast(mk(), 'Test Zap', {});
    s = settle(s, [false]);
    expect(life(s, 'p2')).toBe(20);
    expect(exiledNames(s)).toEqual(['Test Zap']);
  });
  it('the second spell cast copies every card exiled so far (two copies, each cast or not)', () => {
    let s = cast(mk(), 'Test Zap', {});
    s = settle(s, [false]);
    s = cast(s, 'Test Bolt', {});
    s = settle(s, [true, true]);
    expect(exiledNames(s)).toEqual(['Test Bolt', 'Test Zap']);
    expect(life(s, 'p2')).toBe(15); // 2 + 3 damage from the two copies
  });
  it('negative: a creature spell is not exiled by it', () => {
    const s0 = scenario([], { p1: { hand: ['Test Bear'], battlefield: ['Test Storm Eye'] }, p2: {}, defs } as never);
    let s = cast(s0, 'Test Bear', {});
    s = settle(s, []);
    expect(find(s, 'Test Bear', 'battlefield', 'p1')).toBeDefined();
    expect(exiledNames(s)).toEqual([]);
  });
});
