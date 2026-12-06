/**
 * A touch screen has no hover: a finger held on a card name in the game log shows that card in the zoom, as a finger held on a card on the table does.
 * A tap on the name opens nothing (the mouse events a browser sends after a tap are not a pointer resting on it).
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameBoard } from '../../src/board';
import { TOUCH_ZOOM_MS } from '../../src/board/GameBoard';
import { playGame } from '../board/fixtures';

function pointer(target: EventTarget, type: string, pointerType: string): void {
  // jsdom has no PointerEvent: a mouse event with the pointer's type is what the listener reads.
  const ev = new MouseEvent(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'pointerType', { value: pointerType });
  target.dispatchEvent(ev);
}

const zoomed = () => document.querySelector('.zoom:not(.zoom-empty)');

describe('card names in the game log on a touch screen', () => {
  afterEach(() => vi.useRealTimers());
  const game = playGame(8);
  const last = game.captured[game.captured.length - 1]!;

  function bearName(): HTMLElement {
    const { container } = render(<GameBoard view={last.view} />);
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    const bear = [...container.querySelectorAll<HTMLElement>('.game-log .log-card')].find((n) => n.textContent === 'Test Bear');
    expect(bear).toBeDefined();
    return bear!;
  }

  it('a finger held on a card name shows the card until the finger lifts', async () => {
    vi.useFakeTimers();
    const name = bearName();
    await act(async () => {
      pointer(name, 'pointerdown', 'touch');
    });
    expect(zoomed()).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(TOUCH_ZOOM_MS + 10);
    });
    expect(zoomed()).not.toBeNull();
    expect(screen.getByLabelText('Card zoom').textContent).toMatch(/Test Bear/);
    await act(async () => {
      pointer(name, 'pointerup', 'touch');
    });
    expect(zoomed()).toBeNull();
  });

  it('a tap on a card name opens nothing', async () => {
    const name = bearName();
    await act(async () => {
      pointer(name, 'pointerdown', 'touch');
      pointer(name, 'pointerup', 'touch');
      fireEvent.mouseOver(name);
      fireEvent.click(name);
    });
    expect(zoomed()).toBeNull();
  });
});

describe('a held card zoom on a touch screen', () => {
  afterEach(() => vi.useRealTimers());
  const game = playGame(8);
  const last = game.captured[game.captured.length - 1]!;

  it('stays open when the browser makes up a mouseleave while the finger holds it (the page under an earlier tap moved), and a finger that moves away closes it', async () => {
    vi.useFakeTimers();
    const { container } = render(<GameBoard view={last.view} />);
    const name = container.querySelector<HTMLElement>('.board-card[data-zone="battlefield"][data-object-id]')!;
    expect(name).not.toBeNull();
    await act(async () => {
      pointer(name, 'pointerdown', 'touch');
      vi.advanceTimersByTime(TOUCH_ZOOM_MS + 10);
    });
    expect(zoomed()).not.toBeNull();
    await act(async () => {
      fireEvent.mouseLeave(name);
    });
    expect(zoomed()).not.toBeNull();
    await act(async () => {
      const move = new MouseEvent('pointermove', { bubbles: true, cancelable: true, clientX: 60, clientY: 60 });
      Object.defineProperty(move, 'pointerType', { value: 'touch' });
      name.dispatchEvent(move);
    });
    expect(zoomed()).toBeNull();
  });
});
