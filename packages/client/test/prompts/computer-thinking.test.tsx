/**
 * While a computer player decides, the prompt says which computer is thinking and for how long once it takes longer than a moment, and after a long
 * think that the game has not stopped. Nothing for a person's decision.
 */
import { act as reactAct, render, screen } from '@testing-library/react';
import type { GameConfig } from '@openmtg/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalConnection } from '../../src/connection/LocalConnection';
import { ComputerGame } from '../../src/game/computer';
import { LONG_THINK_MS, THINKING_AFTER_MS, thinkingText } from '../../src/prompts/ThinkingNote';
import { hotSeatConfig, renderGameApp } from '../game-fixtures';

afterEach(() => {
  vi.useRealTimers();
});

function named(seed: string): GameConfig {
  const c = hotSeatConfig(seed, 8);
  return { ...c, options: { ...c.options, startingPlayer: 'p2' }, players: c.players.map((p, i) => (i === 1 ? { ...p, name: 'Computer 2' } : p)) };
}

const advance = (ms: number) =>
  reactAct(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

describe('thinkingText', () => {
  it('nothing before the threshold; seconds, then minutes; the reassurance after a long think', () => {
    expect(thinkingText('Computer 2', THINKING_AFTER_MS - 1)).toBeNull();
    expect(thinkingText('Computer 2', 6400)).toEqual({ line: 'Computer 2 is thinking…', time: '6 s', long: null });
    expect(thinkingText('Computer 2', 75_000)!.time).toBe('1 min 15 s');
    expect(thinkingText('Computer 2', LONG_THINK_MS)!.long).toMatch(/has not stopped/);
  });
});

describe('the prompt while a computer decides', () => {
  it('names the thinking computer and counts the time, adds the reassurance after a long think, and goes away when it acts', async () => {
    vi.useFakeTimers();
    // The computer's own pause stands in for a long think: the screen sees the same thing (no new view).
    const game = new ComputerGame(named('think-screen'), 'p1', 'p2', { delayMs: 80_000, seed: 's' });
    const { container } = render(renderGameApp(game));
    expect(container.querySelector('.prompt-bar')!.textContent).toContain('Waiting for Computer 2');
    expect(screen.queryByRole('status', { name: 'Computer thinking' })).toBeNull();
    await advance(1000);
    expect(screen.queryByRole('status', { name: 'Computer thinking' })).toBeNull();
    await advance(2000);
    const note = screen.getByRole('status', { name: 'Computer thinking' });
    expect(note.textContent).toMatch(/^Computer 2 is thinking… 3 s$/);
    await advance(13_000);
    expect(note.textContent).toContain('16 s');
    expect(note.textContent).toContain('The game has not stopped: the log and the card close-ups still work.');
    // The computer keeps its hand: the next decision (another seat's, or the human's) has no note until it too takes a while.
    await advance(4500);
    expect(game.view().pending?.player).not.toBe('p2');
    expect(screen.queryByText(/Computer 2 is thinking/)).toBeNull();
  });

  it('a person at this screen deciding (hot-seat) gets no note', async () => {
    vi.useFakeTimers();
    const conn = new LocalConnection(named('think-hotseat'), { seats: ['p1', 'p2'] });
    render(renderGameApp(conn));
    await advance(20_000);
    expect(screen.queryByText(/is thinking/)).toBeNull();
  });
});
