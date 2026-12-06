/**
 * A first game: the priority prompt says how to play a card, and what Pass priority does while the stack is empty (in the first main phase, passing is
 * how combat is reached; in the second, it ends the turn). With something on the stack the stack line explains passing instead.
 */
import type { GameView } from '@openmtg/engine';
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PLAY_CARD_HINT, passMeaningLine } from '../../src/prompts/PriorityPrompt';
import { advanceTo, castAuto, renderPrompt, scenario } from './harness';

afterEach(cleanup);

const meaning = () => document.querySelector('.prompt-pass-meaning')?.textContent ?? null;
const playHint = () => document.querySelector('.prompt-play-hint')?.textContent ?? null;
const board = () => scenario(['Forest', 'Grizzly Bears'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] }, stops: { fullControl: false } });

describe('first-game hints on the priority prompt', () => {
  it('in the first main phase: omits redundant play-card and pass-priority tutorial hints', () => {
    renderPrompt(board());
    expect(playHint()).toBeNull();
    expect(meaning()).toBeNull();
  });

  it('in the second main phase: omits redundant pass-priority tutorial hint', () => {
    const s = board();
    renderPrompt(advanceTo(s, s.turn.number, 'main2'));
    expect(meaning()).toBeNull();
  });

  it('with a spell on the stack the redundant hints stay omitted', () => {
    renderPrompt(castAuto(scenario(['Forest', 'Grizzly Bears'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] } }), 'Grizzly Bears'));
    expect(meaning()).toBeNull();
    expect(document.querySelector('.prompt-stack-top')).toBeNull();
  });

  it("in another player's turn or another step: passing does nothing and the game goes on", () => {
    const view = { zones: { stack: [] }, turn: { activePlayer: 'p2', step: 'main1' } } as unknown as GameView;
    expect(passMeaningLine(view, 'p1')).toBe('Pass priority: you do nothing now and the game goes on.');
    const upkeep = { zones: { stack: [] }, turn: { activePlayer: 'p1', step: 'upkeep' } } as unknown as GameView;
    expect(passMeaningLine(upkeep, 'p1')).toBe('Pass priority: you do nothing now and the game goes on.');
  });
});
