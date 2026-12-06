/**
 * Commander round edh-j-1: "II — When you cast a spell with the chosen name for the first time this turn, draw two cards." after "I — Choose a card name." (Medomai's Prophecy), played
 * through the engine with synthetic cards (invented names, design 6.10) compiled by the game's default compiler. CR 603.7, 603.7c, 607.2d, 601.2i, 715.2 (cites from memory: unverified).
 */
import { describe, expect, it } from 'vitest';
import { type GameState } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { passUntil } from '../../m4/helpers';
import { card, full, resolveAll } from '../cmd3/helpers';

const SAGA = card('Test Prophecy Saga', 'Enchantment — Saga', 'I — Choose a card name.\nII — When you cast a spell with the chosen name for the first time this turn, draw two cards.\nIII — You gain 1 life.');
const APPLE = card('Test Apple Spell', 'Instant', 'You gain 1 life.');
const PEAR = card('Test Pear Spell', 'Instant', 'You gain 1 life.');
const handCount = (s: GameState): number => s.zones.hand['p1']!.length;

function game(hand: string[]): GameState {
  return scenario([], { defs: [SAGA, APPLE, PEAR], p1: { hand: ['Test Prophecy Saga', ...hand] } });
}
/** Cast the Saga, choose the name `chosen` for chapter I, and play on until chapter II has resolved on the next turn of p1 (its delayed trigger waits for the turn's spells). */
function toChapterII(s0: GameState, chosen: string, beforeChapter?: (s: GameState) => GameState): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Prophecy Saga', 'hand', 'p1') } as never);
  s = passUntil(s, (x) => x.pending?.kind === 'chooseName', 'chapter I asks for a name');
  s = answer(s, { kind: 'chooseName', name: chosen });
  s = resolveAll(s);
  s = passUntil(s, (x) => x.turn.number === 3 && x.turn.step === 'upkeep' && x.pending?.kind === 'priority' && x.pending.player === 'p1', 'p1 upkeep of turn 3');
  if (beforeChapter) s = beforeChapter(s);
  s = passUntil(s, (x) => x.turn.number === 3 && x.turn.step === 'main1' && (x.zones.stack.length > 0 || x.pending?.kind === 'priority'), 'chapter II on the stack');
  return resolveAll(s);
}
const castNamed = (s: GameState, name: string): GameState => resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') } as never));

describe('CR 603.7, 607.2d, 601.2i: "When you cast a spell with the chosen name for the first time this turn, draw two cards." (eff.edhj1.firstCast.thisTurn.thenEffects)', () => {
  it('the Saga is full', () => { expect(full(SAGA)).toBe(true); });
  it('the first spell with the chosen name draws two cards; a second one the same turn draws nothing', () => {
    let s = toChapterII(game(['Test Apple Spell', 'Test Apple Spell']), 'Test Apple Spell');
    const before = handCount(s);
    s = castNamed(s, 'Test Apple Spell');
    expect(handCount(s)).toBe(before - 1 + 2);
    s = castNamed(s, 'Test Apple Spell');
    expect(handCount(s)).toBe(before - 1 + 2 - 1);
  });
  it('negative: a spell with another name does not trigger it, and does not use up the first time', () => {
    let s = toChapterII(game(['Test Apple Spell', 'Test Pear Spell']), 'Test Apple Spell');
    const before = handCount(s);
    s = castNamed(s, 'Test Pear Spell');
    expect(handCount(s)).toBe(before - 1);
    s = castNamed(s, 'Test Apple Spell');
    expect(handCount(s)).toBe(before - 2 + 2);
  });
  it('negative: a spell with the chosen name cast earlier this turn (before chapter II) was the first time, so the later one draws nothing', () => {
    const early = (x: GameState): GameState => castNamed(x, 'Test Apple Spell');
    let s = toChapterII(game(['Test Apple Spell', 'Test Apple Spell']), 'Test Apple Spell', early);
    const before = handCount(s);
    s = castNamed(s, 'Test Apple Spell');
    expect(handCount(s)).toBe(before - 1);
  });
  it('negative: a spell cast on a later turn (after the turn of chapter II) draws nothing', () => {
    let s = toChapterII(game(['Test Apple Spell']), 'Test Apple Spell');
    s = passUntil(s, (x) => x.turn.number === 5 && x.turn.step === 'main1' && x.pending?.kind === 'priority' && x.pending.player === 'p1', 'turn 5');
    const before = handCount(s);
    s = castNamed(s, 'Test Apple Spell');
    expect(handCount(s)).toBe(before - 1);
  });
});
void pass;
