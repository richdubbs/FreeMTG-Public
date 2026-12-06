/**
 * edh-j-101 (Commander group B/D): the round's pieces played through the engine with synthetic cards (invented names, design 6.10), four players where it matters.
 *   CR 116.2, 603.7, 504.1, 119.3  "<player> loses N life at the beginning of their next draw step unless they pay {n} before that step": a delayed trigger on that player's next draw
 *                                  step; the player may pay at any time they have priority until it triggers (a special action, no stack), which ends it; not paying loses the life, once
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type TargetChoice } from '../../../src/index';
import { mpScenario } from '../../m12/rules/helpers';
import { act, advanceTo, answer, battlefieldNames, find, isTapped, legal, life, pass, reject, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';
const player = (id: string): TargetChoice => ({ kind: 'player', id } as TargetChoice);

const VIPER = card('Test Hex Viper', 'Creature — Snake', 'When ~ enters, target opponent loses 3 life at the beginning of their next draw step unless they pay {2} before that step.', ['1', '1']);

const payOffs = (s: GameState, p: string) => legal(s, p, 'special').filter((a) => (a.action as { kind?: string }).kind === 'payOff');

/** p1 casts a viper, targeting `target`; the trigger resolves. Ends with the stack empty (priority with p1 in the main phase). */
function cast(s0: GameState, target = 'p2'): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Hex Viper', 'hand', 'p1') });
  for (let i = 0; i < 12 && (s.zones.stack.length > 0 || s.pending?.kind === 'chooseTargets'); i++) {
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [player(target)] });
    else s = pass(s);
  }
  return s;
}
const board = (extra: Record<string, unknown> = {}): GameState => scenario([], { p1: { hand: ['Test Hex Viper', 'Test Hex Viper'] }, p2: { battlefield: ['Plains', 'Plains'] }, defs: [VIPER], ...extra } as never);
/** Pass priority until the delayed trigger is on the stack in `turn`'s draw step. */
function toDrawTrigger(s0: GameState, turn: number): GameState {
  let s = advanceTo(s0, turn, 'draw');
  for (let i = 0; i < 10 && s.zones.stack.length === 0 && s.turn.step === 'draw'; i++) s = pass(s);
  return s;
}
function resolveTrigger(s0: GameState): GameState {
  let s = s0;
  for (let i = 0; i < 8 && s.turn.step === 'draw' && s.zones.stack.length > 0; i++) s = pass(s); // nothing is asked: the payment time is over
  return s;
}

describe('CR 116.2, 603.7, 504.1: lose life at the beginning of their next draw step unless they pay {n} before that step', () => {
  it('the cards are automated', () => {
    expect(full(VIPER), JSON.stringify(VIPER.automation)).toBe(true);
    for (const [n, t] of [['Test Glass Viper', 'Whenever ~ deals combat damage to a player, that player loses 2 life at the beginning of their next draw step unless they pay {2} before that step.'], ['Test Nafs Viper', 'Whenever ~ deals damage to a player, that player loses 1 life at the beginning of their next draw step unless they pay {1} before that draw step.']]) {
      const d = card(n!, 'Creature — Snake', t!, ['1', '1']);
      expect(full(d), `${n}: ${JSON.stringify(d.automation)}`).toBe(true);
    }
  });
  it('nothing is lost when the delayed trigger is made, nor before the draw step', () => {
    const s1 = cast(board());
    expect(life(s1, 'p2')).toBe(20);
    expect(s1.delayedTriggers.length).toBe(1);
  });
  it('not paying: the player loses the life as their draw step begins, and only once', () => {
    const s1 = toDrawTrigger(cast(board()), 2);
    expect(s1.turn.activePlayer).toBe('p2');
    expect(s1.zones.stack.length).toBe(1);
    expect(life(s1, 'p2')).toBe(20);
    const s2 = resolveTrigger(s1);
    expect(life(s2, 'p2')).toBe(17);
    const s3 = toDrawTrigger(s2, 4);
    expect(s3.zones.stack.length).toBe(0);
    expect(life(s3, 'p2')).toBe(17);
  });
  it('rulings 2004-10-04, 2006-09-25: the player pays {2} as a special action while the Snake\'s turn goes on, with nothing on the stack, and keeps the life', () => {
    const s1 = pass(cast(board())); // p1 passes in their main phase with the stack empty: p2 has priority
    expect(s1.priority.player).toBe('p2');
    const acts = payOffs(s1, 'p2');
    expect(acts.length).toBe(1);
    const s2 = act(s1, acts[0]!.action);
    const answered = s2.pending ? answer(s2, { kind: 'payCost', auto: true } as never) : s2;
    expect(answered.zones.stack.length).toBe(0); // no stack (CR 116.1)
    expect(answered.delayedTriggers.length).toBe(0);
    expect(battlefieldNames(answered, 'p2').filter((n) => n === 'Plains').length).toBe(2);
    expect(answered.zones.battlefield.filter((id) => answered.objects[id]!.defId === 'Plains' && isTapped(answered, id)).length).toBe(2);
    const s3 = toDrawTrigger(answered, 2);
    expect(s3.zones.stack.length).toBe(0);
    expect(life(s3, 'p2')).toBe(20);
  });
  it('the player can also pay in their own upkeep, just before the draw step', () => {
    const s1 = advanceTo(cast(board()), 2, 'upkeep');
    const acts = payOffs(s1, 'p2');
    expect(acts.length).toBe(1);
    const s2 = act(s1, acts[0]!.action);
    const s3 = s2.pending ? answer(s2, { kind: 'payCost', auto: true } as never) : s2;
    expect(life(toDrawTrigger(s3, 2), 'p2')).toBe(20);
  });
  it('negative: once the delayed trigger is on the stack it is too late to pay', () => {
    const s1 = toDrawTrigger(cast(board()), 2);
    expect(s1.zones.stack.length).toBe(1);
    expect(payOffs(s1, 'p2')).toEqual([]);
  });
  it('negative: nobody else can pay for the player, and the player cannot pay without the mana', () => {
    const s1 = pass(cast(board()));
    expect(payOffs(s1, 'p1')).toEqual([]);
    expect(payOffs(s1, 'p3')).toEqual([]);
    const poor = pass(cast(board({ p2: { battlefield: ['Plains'] } })));
    expect(payOffs(poor, 'p2')).toEqual([]);
    expect(reject(poor, { type: 'special', player: 'p2', kind: 'payOff', object: find(poor, 'Test Hex Viper', 'battlefield', 'p1'), option: 0 }).rules).toContain('CR 116.2');
  });
  it("negative: it is not the other players' draw steps (4 players): only the targeted player's next draw step is affected", () => {
    const s0 = mpScenario({ defs: [VIPER], zones: { p1: { hand: ['Test Hex Viper'] }, p2: { battlefield: ['Plains', 'Plains'] }, p3: { battlefield: ['Plains', 'Plains'] }, p4: { battlefield: ['Plains', 'Plains'] } } });
    const s1 = cast(s0, 'p3');
    const s2 = toDrawTrigger(s1, 2); // p2's draw step: nothing triggers
    expect(s2.zones.stack.length).toBe(0);
    const s3 = toDrawTrigger(s2, 3);
    expect(s3.turn.activePlayer).toBe('p3');
    expect(s3.zones.stack.length).toBe(1);
    expect(life(resolveTrigger(s3), 'p3')).toBe(17);
    expect(life(s3, 'p2')).toBe(20);
    expect(life(s3, 'p4')).toBe(20);
  });
  it('each record is paid for separately: two Snakes aimed at the same player give two payments', () => {
    const s0 = board({ p2: { battlefield: ['Plains', 'Plains', 'Plains', 'Plains'] } });
    const s1 = pass(cast(cast(s0)));
    expect(s1.delayedTriggers.length).toBe(2);
    const a = payOffs(s1, 'p2');
    expect(a.length).toBe(2);
    const s2 = act(s1, a[0]!.action);
    const s3 = s2.pending ? answer(s2, { kind: 'payCost', auto: true } as never) : s2;
    expect(s3.delayedTriggers.length).toBe(1);
    expect(payOffs(s3, 'p2').length).toBe(1);
    expect(life(resolveTrigger(toDrawTrigger(s3, 2)), 'p2')).toBe(17);
  });
});
