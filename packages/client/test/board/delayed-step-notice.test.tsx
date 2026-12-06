/**
 * Delayed triggered abilities that wait for a step and name no object are named above the prompt too (board/DelayedEventNotice.tsx, CR 603.7): Final
 * Fortune ("Take an extra turn after this one. At the beginning of that turn's end step, you lose the game."), Glorious End ("End the turn. At the beginning
 * of your next end step, you lose the game.") and Pact of Negation ("At the beginning of your next upkeep, pay {3}{U}{U}. If you don't, you lose the game.").
 * Real Oracle wordings, real engine.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { DelayedEventNotice, delayedEventLines } from '../../src/board/DelayedEventNotice';
import { act, answer, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, extra: Partial<OracleCard> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...extra } as OracleCard);
}
const DEFS = [
  card('Final Fortune', 'Instant', "Take an extra turn after this one. At the beginning of that turn's end step, you lose the game."),
  card('Glorious End', 'Instant', 'End the turn. At the beginning of your next end step, you lose the game.'),
  card('Time Warp', 'Sorcery', 'Target player takes an extra turn after this one.'),
  card('Pact of Negation', 'Instant', "Counter target spell.\nAt the beginning of your next upkeep, pay {3}{U}{U}. If you don't, you lose the game."),
];
const NOTICE = 'Delayed abilities waiting for an event';

function settle(s: GameState): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
function play(s: GameState, label: string): GameState {
  const a = legal(s, 'p1').find((x) => x.label.includes(label));
  if (!a) throw new Error(`no action ${label}: ${legal(s, 'p1').map((x) => x.label).join(' | ')}`);
  s = settle(act(s, a.action));
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = settle(pass(s));
  return s;
}
function start(hand: string[]): GameState {
  let s = scenario([], { p1: { hand }, p2: {}, defs: DEFS });
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const lines = (s: GameState, p: 'p1' | 'p2') => delayedEventLines(viewFor(s, p)).map((l) => l.text);

describe('delayed abilities that wait for a step and name no object', () => {
  it('Final Fortune: "you lose the game" at that turn\'s end step is named for its controller and quoted for the opponent', () => {
    const s = play(start(['Final Fortune']), 'Cast Final Fortune');
    expect(s.delayedTriggers).toHaveLength(1);
    const own = lines(s, 'p1');
    expect(own).toHaveLength(1);
    expect(own[0]).toBe("Final Fortune (your delayed ability): Lose the game at the beginning of the extra turn's end step.");
    expect(lines(s, 'p2')[0]).toBe(`Final Fortune (${s.players[0]!.name}'s delayed ability): “Lose the game at the beginning of the extra turn's end step.”`);
    render(<GameBoard view={viewFor(s, 'p1')} prompt={<DelayedEventNotice />} />);
    expect(screen.getByRole('status', { name: NOTICE }).textContent).toContain('Lose the game');
    // in the extra turn itself it is "this turn's end step"
    let t = s;
    for (let i = 0; i < 60 && t.turn.number === 1; i++) t = t.pending?.kind === 'declareAttackers' ? answer(t, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer) : pass(t);
    expect(t.turn.extra).toBe(true);
    expect(lines(t, 'p1')).toEqual(["Final Fortune (your delayed ability): Lose the game at the beginning of this turn's end step."]);
  });
  it('Glorious End: still named during the next turns until it triggers', () => {
    let s = play(start(['Glorious End']), 'Cast Glorious End');
    expect(s.turn.number).toBe(2); // the turn ended
    expect(lines(s, 'p1')).toEqual(['Glorious End (your delayed ability): Lose the game at the beginning of your next end step.']);
  });
  it('Pact of Negation: the upkeep payment is named', () => {
    let s = start(['Time Warp', 'Pact of Negation']);
    const tw = legal(s, 'p1').find((x) => x.label.includes('Cast Time Warp'))!;
    s = settle(act(s, tw.action));
    const pact = legal(s, 'p1').find((x) => x.label.includes('Cast Pact of Negation'))!;
    s = act(s, pact.action);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: s.zones.stack[0]! }] } as DecisionAnswer);
    s = settle(s);
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = settle(pass(s));
    expect(lines(s, 'p1')).toEqual(["Pact of Negation (your delayed ability): At the beginning of your next upkeep, pay {3}{U}{U}. If you don't, lose the game."]);
  });
  it('an extra turn spell alone makes no delayed ability: nothing is named', () => {
    const s = play(start(['Time Warp']), 'Cast Time Warp');
    expect(lines(s, 'p1')).toEqual([]);
  });
});
