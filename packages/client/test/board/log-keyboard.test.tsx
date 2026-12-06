/**
 * The game log by keyboard: the log is drawn over the table, far from its Log button in the page order. Opened from the button, the focus moves into the
 * log; Escape (or its close button) closes it and gives the focus back to the Log button, without also cancelling the prompt.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { playGame } from './fixtures';

describe('the game log by keyboard', () => {
  const game = playGame(8);
  const last = game.captured[game.captured.length - 1]!;

  it('opening it from the Log button puts the focus in the log; Escape closes it and gives the focus back', () => {
    const { container } = render(<GameBoard view={last.view} />);
    const button = screen.getByRole('button', { name: /^Log/ });
    button.focus();
    fireEvent.click(button);
    const log = container.querySelector<HTMLElement>('#game-log')!;
    expect(log).not.toBeNull();
    expect(document.activeElement).toBe(log);
    fireEvent.keyDown(log, { key: 'Escape' });
    expect(container.querySelector('#game-log')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Log/ }));
  });

  it('the close button also gives the focus back to the Log button', () => {
    const { container } = render(<GameBoard view={last.view} />);
    const button = screen.getByRole('button', { name: /^Log/ });
    button.focus();
    fireEvent.click(button);
    const x = screen.getByRole('button', { name: 'Close the log' });
    x.focus();
    fireEvent.click(x);
    expect(container.querySelector('#game-log')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Log/ }));
  });

  it('Escape inside the log does not reach the page (the prompt keeps its decision)', () => {
    const { container } = render(<GameBoard view={last.view} />);
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    let reached = false;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') reached = true;
    };
    window.addEventListener('keydown', onKey);
    fireEvent.keyDown(container.querySelector('#game-log')!, { key: 'Escape' });
    window.removeEventListener('keydown', onKey);
    expect(reached).toBe(false);
  });
});
