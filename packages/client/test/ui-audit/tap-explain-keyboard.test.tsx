/**
 * Tap to explain from the keyboard (board/TapExplain.tsx): each explained badge takes the keyboard focus, Enter or Space opens its note (and does not press
 * the prompt's main button), a second press or Escape closes it. A player the prompt asks to choose is not given a badge focus.
 */
import { act, fireEvent, render } from '@testing-library/react';
import type { GameView } from '@openmtg/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installNoHoverText } from '../../src/app/noHoverText';
import { GameBoard } from '../../src/board';
import { ALICE, BOB, editable, playGame } from '../board/fixtures';

let stop: (() => void) | undefined;
beforeEach(() => {
  stop = installNoHoverText(document);
});
afterEach(() => {
  stop?.();
  stop = undefined;
});
const flush = (): Promise<void> => act(() => Promise.resolve());

const game = playGame(6);
function view(): GameView {
  const c = game.captured.find((x) => x.turn === 5 && x.step === 'main1' && x.view.viewer === ALICE);
  if (!c) throw new Error('no capture at 5:main1');
  const v = editable(c.view);
  v.designations = { ...v.designations, monarch: BOB };
  v.players.find((p) => p.id === BOB)!.poison = 3;
  return v;
}
const bobPanel = (c: HTMLElement) => c.querySelector<HTMLElement>(`.player-panel[data-player-id="${BOB}"]`)!;
const note = (c: HTMLElement) => c.querySelector<HTMLElement>('.tap-explain');

describe('tap to explain from the keyboard', () => {
  it('the badges take the focus; Enter opens the note, Enter again closes it, Space opens it, Escape closes it', async () => {
    const { container } = render(<GameBoard view={view()} />);
    await flush();
    const step = container.querySelector<HTMLElement>('.phase-step[data-step="combatDamage"]')!;
    expect(step.tabIndex).toBe(0); // the poison mark is a button of its own (markHelp), focusable already
    const words = step.querySelector('.step-long')!.textContent;
    step.focus();
    expect(document.activeElement).toBe(step);
    const enter = fireEvent.keyDown(step, { key: 'Enter' });
    await flush();
    expect(enter).toBe(false); // handled: the prompt's own Enter / Space does not run
    expect(note(container)?.textContent).toBe(words);
    fireEvent.keyDown(step, { key: 'Enter' });
    await flush();
    expect(note(container)).toBeNull();
    fireEvent.keyDown(step, { key: ' ' });
    await flush();
    expect(note(container)?.textContent).toBe(words);
    const esc = fireEvent.keyDown(step, { key: 'Escape' });
    await flush();
    expect(esc).toBe(false);
    expect(note(container)).toBeNull();
  });

  it('a player to choose gets no badge focus, and gets it back once the choice is over', async () => {
    const v = view();
    const { container, rerender } = render(<GameBoard view={v} interaction={{ selectable: [BOB], onPlayerClick: vi.fn() }} />);
    await flush();
    expect(bobPanel(container).querySelector<HTMLElement>('.stat-poison')!.hasAttribute('tabindex')).toBe(false);
    rerender(<GameBoard view={v} />);
    await act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))));
    await flush();
    expect(bobPanel(container).querySelector<HTMLElement>('.stat-poison')!.tabIndex).toBe(0);
  });
});
