/**
 * Keyboard reach of a card's actions in the priority prompt: they are drawn after every chip, so a chip opened with Enter or Space moves the focus to its
 * first action; Close or Escape from there gives it back to the chip. A pointer click leaves the focus where the click put it.
 */
import { fireEvent, screen, act as reactAct } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { click, press, renderPrompt, scenario, tabTo } from './harness';

const hand = () => scenario(['Forest', 'Mountain', 'Grizzly Bears'], { p1: { hand: ['Forest', 'Mountain', 'Grizzly Bears'] } });
const keyPress = async (el: HTMLElement) => {
  await tabTo(el);
  await reactAct(async () => {
    fireEvent.click(el); // what the browser sends for Enter or Space on a button: a click with detail 0
  });
};

describe("a card's actions by keyboard", () => {
  it('Enter on a hand chip focuses its first action; Close returns the focus to the chip', async () => {
    renderPrompt(hand());
    const chip = screen.getByRole('button', { name: /^Forest \(in hand\)/ });
    await keyPress(chip);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Play Forest' }));
    await reactAct(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    });
    expect(screen.queryByRole('group', { name: 'Actions of Forest' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Forest \(in hand\)/ }));
  });

  it('Escape inside the actions closes them and returns the focus to the chip', async () => {
    renderPrompt(hand());
    await keyPress(screen.getByRole('button', { name: /^Mountain \(in hand\)/ }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Play Mountain' }));
    await press('Escape');
    expect(screen.queryByRole('group', { name: 'Actions of Mountain' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Mountain \(in hand\)/ }));
  });

  it('a pointer click on the chip opens the actions without moving the focus', async () => {
    renderPrompt(hand());
    await click(/^Forest \(in hand\)/);
    expect(screen.getByRole('group', { name: 'Actions of Forest' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Forest \(in hand\)/ }));
  });
});
