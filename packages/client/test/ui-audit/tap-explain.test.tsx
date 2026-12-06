/**
 * Tap to explain (board/TapExplain.tsx): the app takes every hover text off the page, so on a touch screen (and with a mouse) the player badges and the
 * turn-structure bar could not say what they mean. A tap on one shows its explanation as a visible note that a screen reader hears; a second tap on it,
 * a tap elsewhere or Escape closes it. A tap that chooses a player still chooses the player and explains nothing.
 */
import { act, fireEvent, render } from '@testing-library/react';
import type { GameView } from '@openmtg/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installNoHoverText } from '../../src/app/noHoverText';
import { GameBoard } from '../../src/board';
import { placeNote, plainWords } from '../../src/board/TapExplain';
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
  v.designations = { ...v.designations, monarch: BOB, dayNight: 'day' };
  v.players.find((p) => p.id === BOB)!.poison = 3;
  return v;
}
const bobPanel = (c: HTMLElement) => c.querySelector<HTMLElement>(`.player-panel[data-player-id="${BOB}"]`)!;
const note = (c: HTMLElement) => c.querySelector<HTMLElement>('.tap-explain');
const statText = (c: HTMLElement, text: string) => [...bobPanel(c).querySelectorAll<HTMLElement>('.stat')].find((e) => e.textContent?.includes(text))!;

describe('tap to explain', () => {
  it('the monarch badge is a button with its own note (markHelp); a second tap closes it', async () => {
    const { container } = render(<GameBoard view={view()} />);
    await flush();
    const monarch = statText(container, 'Monarch');
    expect(monarch.getAttribute('title')).toBeNull();
    fireEvent.click(monarch);
    await flush();
    expect(container.querySelector('[data-mark-note="monarch"]')?.textContent).toMatch(/^The monarch:/);
    expect(note(container)).toBeNull(); // one note, not two
    fireEvent.click(monarch);
    await flush();
    expect(container.querySelector('[data-mark-note="monarch"]')).toBeNull();
  });

  it('poison has its own mark note; Escape closes a tap note', async () => {
    const { container } = render(<GameBoard view={view()} />);
    await flush();
    fireEvent.click(bobPanel(container).querySelector('.stat-poison')!);
    await flush();
    expect(container.querySelector('[data-mark-note="poison"]')).not.toBeNull(); // poison is a markHelp button with its own note
    expect(note(container)).toBeNull();
    const step = container.querySelector<HTMLElement>('.phase-step[data-step="combatDamage"]')!;
    fireEvent.click(step);
    await flush();
    expect(note(container)?.textContent).toBe(step.querySelector('.step-long')!.textContent);
    fireEvent.keyDown(document, { key: 'Escape' });
    await flush();
    expect(note(container)).toBeNull();
  });

  it('a step of the turn bar shows its full name', async () => {
    const { container } = render(<GameBoard view={view()} />);
    await flush();
    const step = container.querySelector<HTMLElement>('.phase-step[data-step="combatDamage"]')!;
    fireEvent.click(step);
    await flush();
    expect(note(container)?.textContent).toBe(step.querySelector('.step-long')!.textContent);
  });

  it('a tap that chooses a player explains nothing', async () => {
    const onPlayerClick = vi.fn();
    const { container } = render(<GameBoard view={view()} interaction={{ selectable: [BOB], onPlayerClick }} />);
    await flush();
    const plain = [...bobPanel(container).querySelectorAll<HTMLElement>('.stat:not(button)')].find((e) => e.getAttribute('data-hint') !== null);
    if (plain) fireEvent.click(plain);
    fireEvent.click(bobPanel(container).querySelector('.player-id')!);
    await flush();
    expect(onPlayerClick).toHaveBeenCalledWith(BOB);
    expect(note(container)).toBeNull();
  });
});
