/**
 * edh-j-371: the round's piece played through the engine with synthetic cards (invented names, design 6.10), four players where it matters.
 *   CR 116.2, 603.7, 503.1, 122.1f  "<player> gets another poison counter at the beginning of their next upkeep unless they pay {n} before that step": a delayed trigger on that player's
 *                                   next upkeep; the player may pay at any time they have priority until it triggers (a special action), which ends it; not paying gives the counter, once
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type TargetChoice } from '../../../src/index';
import { mpScenario } from '../../m12/rules/helpers';
import { act, advanceTo, answer, find, legal, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';
const player = (id: string): TargetChoice => ({ kind: 'player', id } as TargetChoice);
const poison = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.poison;

const TEXT = 'When ~ enters, target opponent gets a poison counter. That player gets another poison counter at the beginning of their next upkeep unless they pay {2} before that step.';
const COBRA = card('Test Venom Snake', 'Creature — Snake', TEXT, ['1', '1']);
const payOffs = (s: GameState, p: string) => legal(s, p, 'special').filter((a) => (a.action as { kind?: string }).kind === 'payOff');

function cast(s0: GameState, target = 'p2'): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Venom Snake', 'hand', 'p1') });
  for (let i = 0; i < 12 && (s.zones.stack.length > 0 || s.pending?.kind === 'chooseTargets'); i++) {
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [player(target)] });
    else s = pass(s);
  }
  return s;
}
const board = (): GameState => scenario([], { p1: { hand: ['Test Venom Snake'] }, p2: { battlefield: ['Plains', 'Plains'] }, defs: [COBRA] } as never);
function toUpkeepTrigger(s0: GameState, turn: number): GameState {
  let s = advanceTo(s0, turn, 'upkeep');
  for (let i = 0; i < 10 && s.zones.stack.length === 0 && s.turn.step === 'upkeep'; i++) s = pass(s);
  return s;
}
function resolveTrigger(s0: GameState): GameState {
  let s = s0;
  for (let i = 0; i < 8 && s.turn.step === 'upkeep' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('CR 116.2, 603.7, 503.1, 122.1f: gets another poison counter at the beginning of their next upkeep unless they pay {n} before that step', () => {
  it('the card is automated (also in the printed Sabertooth Cobra wording)', () => {
    expect(full(COBRA), JSON.stringify(COBRA.automation)).toBe(true);
    const d = card('Test Cobra Two', 'Creature — Snake', 'Whenever ~ deals damage to a player, that player gets a poison counter. The player gets another poison counter at the beginning of their next upkeep unless they pay {2} before that step.', ['1', '1']);
    expect(full(d), JSON.stringify(d.automation)).toBe(true);
  });
  it('the first counter is immediate; the second comes at the start of the player\'s next upkeep, once', () => {
    const s1 = cast(board());
    expect(poison(s1, 'p2')).toBe(1);
    expect(s1.delayedTriggers.length).toBe(1);
    const s2 = toUpkeepTrigger(s1, 2);
    expect(s2.turn.activePlayer).toBe('p2');
    expect(s2.zones.stack.length).toBe(1);
    const s3 = resolveTrigger(s2);
    expect(poison(s3, 'p2')).toBe(2);
    const s4 = toUpkeepTrigger(s3, 4);
    expect(s4.zones.stack.length).toBe(0);
    expect(poison(s4, 'p2')).toBe(2);
  });
  it('the player pays {2} as a special action before their upkeep and keeps to one counter', () => {
    const s1 = pass(cast(board()));
    const acts = payOffs(s1, 'p2');
    expect(acts.length).toBe(1);
    const s2 = act(s1, acts[0]!.action);
    const s3 = s2.pending ? answer(s2, { kind: 'payCost', auto: true } as never) : s2;
    expect(s3.delayedTriggers.length).toBe(0);
    const s4 = toUpkeepTrigger(s3, 2);
    expect(s4.zones.stack.length).toBe(0);
    expect(poison(s4, 'p2')).toBe(1);
  });
  it('negative: the player without priority has no pay-off; once the trigger is on the stack it is too late', () => {
    const s1 = pass(cast(board()));
    expect(payOffs(s1, 'p1')).toEqual([]);
    expect(payOffs(toUpkeepTrigger(cast(board()), 2), 'p2')).toEqual([]);
  });
  it('negative (4 players): only the targeted player gets the second counter at their own upkeep', () => {
    const s0 = mpScenario({ defs: [COBRA], zones: { p1: { hand: ['Test Venom Snake'] }, p2: { battlefield: ['Plains', 'Plains'] }, p3: { battlefield: ['Plains', 'Plains'] }, p4: { battlefield: ['Plains', 'Plains'] } } });
    const s1 = cast(s0, 'p3');
    expect(poison(s1, 'p3')).toBe(1);
    const s2 = toUpkeepTrigger(s1, 2);
    expect(s2.zones.stack.length).toBe(0);
    const s3 = toUpkeepTrigger(s2, 3);
    expect(s3.turn.activePlayer).toBe('p3');
    const s4 = resolveTrigger(s3);
    expect(poison(s4, 'p3')).toBe(2);
    expect(poison(s4, 'p2')).toBe(0);
    expect(poison(s4, 'p4')).toBe(0);
  });
});
