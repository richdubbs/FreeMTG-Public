/**
 * edh-j-326: Cover of Winter played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). CR cites are from memory
 * unverified.
 *
 *   CR 615.1a, 615.7, 510.2, 107.3   "If a creature would deal combat damage to you and/or one or more creatures you control, prevent X of that damage, where X is the number of age counters on ~."
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { card, full } from '../cmd3/helpers';

const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const COVER = card('Test Cover', 'Enchantment', 'If a creature would deal combat damage to you and/or one or more creatures you control, prevent X of that damage, where X is the number of age counters on this enchantment.');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);
const TRAMPLER = card('Test Trampler', 'Creature — Beast', 'Trample', ['6', '6']);
const WALL = card('Test Wall', 'Creature — Wall', '', ['0', '2']);
const BIGWALL = card('Test Big Wall', 'Creature — Wall', '', ['0', '5']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS = [COVER, OGRE, TRAMPLER, WALL, BIGWALL, BEAR];

/** Answer decisions until a player has priority with an empty stack; `wallShare` is how much the affected player lets the cover prevent of the first division prompt. */
function settle(s0: GameState, onDivide: (n: { min: number; max: number }) => number = (n) => n.max): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.turn.step === 'endCombat' && s.pending.kind === 'priority'); i++) {
    const p = s.pending as { kind: string; min?: number; max?: number; options?: unknown[]; amount?: number; recipients?: { id: string }[] };
    if (p.kind === 'priority') s = pass(s);
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: onDivide({ min: p.min!, max: p.max! }) });
    else if (p.kind === 'assignDamage') {
      // trample: lethal damage (the blocker's toughness) to the first recipient, the rest to the last
      const r = p.recipients!;
      const first = p.amount! >= 2 ? 2 : p.amount!;
      s = answer(s, { kind: 'assignDamage', amounts: r.map((x, k) => ({ id: x.id, amount: k === 0 ? first : k === r.length - 1 ? p.amount! - first : 0 })) });
    } else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}

describe('Cover of Winter (CR 615.1a, 615.7, 510.2, 107.3): X of the damage each creature deals is prevented, once per source', () => {
  const board = (age: number, mine: string[] = ['Test Ogre', 'Test Bear']): GameState =>
    scenario([], { defs: DEFS, p1: { battlefield: mine }, p2: { battlefield: [{ name: 'Test Cover', counters: { age } }, 'Test Wall', 'Test Big Wall'] } });
  const combat = (s0: GameState, attackers: string[], block?: [string, string], onDivide?: (n: { min: number; max: number }) => number): GameState => {
    let s = toDeclareBlockers(declareAttackers(toDeclareAttackers(s0), attackers.map((n) => [find(s0, n, 'battlefield', 'p1')] as [ObjectId])));
    s = declareBlockers(s, block ? [[find(s0, block[0], 'battlefield', 'p2'), find(s0, block[1], 'battlefield', 'p1')]] : []);
    return settle(s, onDivide);
  };
  it('is full', () => expect(full(COVER)).toBe(true));
  it('2 age counters: each unblocked attacker deals 2 less (4+2 -> 2+0)', () => {
    const s = combat(board(2), ['Test Ogre', 'Test Bear']);
    expect(life(s, 'p2')).toBe(20 - 2);
  });
  it('the damage a protected creature takes in combat is reduced', () => {
    const s = combat(board(3), ['Test Ogre'], ['Test Big Wall', 'Test Ogre']);
    expect(s.objects[find(s, 'Test Big Wall', 'battlefield', 'p2')]!.damage).toBe(1); // 4 - 3
  });
  it('one source: X is prevented from ALL the damage of a trampler, not X per recipient (6 damage: 2 to the wall, 4 to the player; X = 2 prevents 2 in total)', () => {
    const s = combat(board(2, ['Test Trampler']), ['Test Trampler'], ['Test Wall', 'Test Trampler'], (n) => n.max);
    const wall = s.objects[find(s, 'Test Wall', 'battlefield', 'p2')];
    const wallDamage = wall ? wall.damage : 2; // destroyed walls leave the battlefield
    const total = (20 - life(s, 'p2')) + wallDamage;
    expect(total).toBe(4); // 6 - 2, not 6 - 4
  });
  it('the affected player divides the prevention among the source\'s events: the two divisions differ (2 more life, or the wall spared) and each prevents exactly X in total', () => {
    const lives = [(n: { min: number; max: number }) => n.max, (n: { min: number; max: number }) => n.min].map((pick) => life(combat(board(2, ['Test Trampler']), ['Test Trampler'], ['Test Wall', 'Test Trampler'], pick), 'p2'));
    expect([...lives].sort()).toEqual([16, 18]); // 6 damage, 2 prevented: 4 to the player, or 2 to the player when the wall's 2 is the part prevented
  });
  it('negative: without age counters nothing is prevented', () => {
    const s = combat(board(0), ['Test Ogre']);
    expect(life(s, 'p2')).toBe(16);
  });
  it('negative: two attackers each get their own X (a second source does not share the first one\'s amount)', () => {
    const s = combat(board(1), ['Test Ogre', 'Test Bear']);
    expect(life(s, 'p2')).toBe(20 - 3 - 1);
  });
  it('negative: damage to the controller of the Cover is not reduced by the Cover of the other player (the Cover\'s controller attacks)', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: [{ name: 'Test Cover', counters: { age: 2 } }, 'Test Ogre'] }, p2: { battlefield: ['Test Wall'] } });
    // p1 controls the Cover and attacks p2, who has no Cover: all 4 damage is dealt
    const s = combat(s0, ['Test Ogre']);
    expect(life(s, 'p2')).toBe(16);
  });
});
