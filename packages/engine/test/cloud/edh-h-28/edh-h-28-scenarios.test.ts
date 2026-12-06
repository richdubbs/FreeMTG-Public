/**
 * edh-h-28 (Commander group F, round edh-h-28): the round's reading played through the engine with a synthetic card compiled by the game's default compiler (invented name,
 * design 6.10). Alice (p1) casts the card, Bob (p2) is the opponent. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 107.3, 608.2c   "If X is 1, scry 1, then draw a card. If X is 2, you may choose a player. They return a creature they control to its owner's hand. If X is 3, create a 4/4
 *                       blue and red Elemental creature token. If X is 4 or more, do all of the above." (Multiple Choice)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full, tokens } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const hand = (s: GameState, p: string): string[] => s.zones.hand[p]!.map((id) => defOf(s, id)).sort();
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && s.objects[id]!.kind !== 'token').map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort();
const LOG = process.env['EDHH28_LOG'] === '1';

const QUIZ = card('Test Quiz', 'Sorcery', "If X is 1, scry 1, then draw a card.\nIf X is 2, you may choose a player. They return a creature they control to its owner's hand.\nIf X is 3, create a 4/4 blue and red Elemental creature token.\nIf X is 4 or more, do all of the above.", undefined, '{X}');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{3}{R}');

/** Casts the card with the given X and answers: X, automatic payment, `choose` (a player id, or null to decline), the first creature offered. Records every decision asked. */
function run(x: number, choose: string | null, p2Field: string[] = ['Test Bear'], p1Field: string[] = ['Test Ogre']): { s: GameState; asked: string[] } {
  const s0 = scenario([], { defs: [QUIZ, BEAR, OGRE], p1: { hand: ['Test Quiz'], battlefield: [...p1Field, 'Plains', 'Plains', 'Plains', 'Plains', 'Plains'] }, p2: { battlefield: p2Field } });
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Quiz', 'hand', 'p1') });
  const asked: string[] = [];
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p: Pending = s.pending;
    if (LOG && p.kind !== 'priority') console.log(p.kind, p.player, JSON.stringify(p).slice(0, 400));
    if (p.kind === 'priority') { s = pass(s); continue; }
    asked.push(`${p.kind}:${p.player}`);
    let a: DecisionAnswer;
    if (p.kind === 'chooseNumber') a = { kind: 'chooseNumber', n: x };
    else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: choose !== null };
    else if (p.kind === 'chooseOption') a = { kind: 'chooseOption', ids: choose !== null && p.options.some((o) => o.id === choose) ? [choose] : p.options.slice(0, p.min).map((o) => o.id) };
    else if (p.kind === 'chooseObjects') a = { kind: 'chooseObjects', ids: p.options.slice(0, p.min) };
    else if (p.kind === 'order') a = { kind: 'order', ids: p.items.map((o) => o.id) };
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
    s = answer(s, a);
  }
  return { s, asked };
}

describe('CR 107.3, 608.2c: "If X is 1, scry 1, then draw a card. If X is 2, you may choose a player. They return a creature they control to its owner\'s hand. If X is 3, create a 4/4 blue and red Elemental creature token. If X is 4 or more, do all of the above."', () => {
  it('is full', () => expect(full(QUIZ)).toBe(true));
  it('X is 0: nothing happens', () => {
    const { s } = run(0, 'p2');
    expect(hand(s, 'p1')).toEqual([]);
    expect(field(s, 'p2')).toEqual(['Test Bear']);
    expect(tokens(s)).toEqual([]);
  });
  it('X is 1: you scry 1 and draw a card; nothing else', () => {
    const { s } = run(1, 'p2');
    expect(hand(s, 'p1')).toEqual(['Plains']);
    expect(field(s, 'p2')).toEqual(['Test Bear']);
    expect(tokens(s)).toEqual([]);
  });
  it('X is 2: the player you choose returns a creature they control to its owner\'s hand (their choice); no card is drawn', () => {
    const { s, asked } = run(2, 'p2');
    expect(field(s, 'p2')).toEqual([]);
    expect(hand(s, 'p2')).toContain('Test Bear');
    expect(hand(s, 'p1')).toEqual([]);
    expect(field(s, 'p1')).toEqual(['Test Ogre']);
    expect(tokens(s)).toEqual([]);
    const two = run(2, 'p2', ['Test Bear', 'Test Ogre']);
    expect(two.asked).toContain('chooseObjects:p2'); // the chosen player picks which creature
    expect(two.s.zones.battlefield.filter((id) => two.s.objects[id]!.controller === 'p2').length).toBe(1);
    expect(asked.filter((a) => a.startsWith('chooseObjects:p1'))).toEqual([]);
  });
  it('X is 2 and you choose yourself: your creature returns; you choose nobody: nothing returns', () => {
    const me = run(2, 'p1');
    expect(field(me.s, 'p1')).toEqual([]);
    expect(field(me.s, 'p2')).toEqual(['Test Bear']);
    const none = run(2, null);
    expect(field(none.s, 'p1')).toEqual(['Test Ogre']);
    expect(field(none.s, 'p2')).toEqual(['Test Bear']);
  });
  it('X is 2 and the chosen player controls no creature: nothing returns', () => {
    const { s } = run(2, 'p2', []);
    expect(field(s, 'p1')).toEqual(['Test Ogre']);
  });
  it('X is 3: one 4/4 blue and red Elemental token; nothing else', () => {
    const { s } = run(3, 'p2');
    expect(tokens(s).length).toBe(1);
    const t = s.objects[tokens(s)[0]!]!;
    expect(JSON.stringify(t)).toContain('Elemental');
    expect(hand(s, 'p1')).toEqual([]);
    expect(field(s, 'p2')).toEqual(['Test Bear']);
  });
  it('X is 4: the order is the card\'s (the scry, then the choice of a player, then that player\'s choice of a creature); declining the choice still gives the card and the token', () => {
    const all = run(4, 'p2', ['Test Bear', 'Test Ogre']);
    const order = all.asked.filter((a) => !a.startsWith('chooseNumber') && !a.startsWith('payCost'));
    expect(order.indexOf('yesNo:p1')).toBeGreaterThan(0); // the scry's question comes first
    expect(order.slice(0, order.indexOf('yesNo:p1')).every((a) => a.endsWith(':p1'))).toBe(true);
    expect(order.indexOf('yesNo:p1')).toBeLessThan(order.indexOf('chooseObjects:p2'));
    const no = run(4, null);
    expect(hand(no.s, 'p1')).toEqual(['Plains']);
    expect(field(no.s, 'p2')).toEqual(['Test Bear']);
    expect(tokens(no.s).length).toBe(1);
  });
  it('X is 4 and X is 5: all three, in the order printed', () => {
    for (const x of [4, 5]) {
      const { s } = run(x, 'p2');
      expect(hand(s, 'p1')).toEqual(['Plains']);
      expect(field(s, 'p2')).toEqual([]);
      expect(tokens(s).length).toBe(1);
    }
  });
});
