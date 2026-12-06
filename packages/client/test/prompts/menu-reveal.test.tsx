/**
 * A card's actions opened from a chip in a prompt that scrolls under its pinned row of main actions (a laptop-height rail with the stack panel above
 * it): the prompt scrolls so the actions sit above that row, where they can be clicked, and never past their top.
 */
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { click, renderPrompt, scenario } from './harness';

const hand = () => scenario(['Forest', 'Mountain', 'Grizzly Bears'], { p1: { hand: ['Forest', 'Mountain', 'Grizzly Bears'] } });
const rect = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 300, width: 300, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;

/** The scrolling box spans 0-300; the pinned row 180-300; the opened list `menuTop`-`menuBottom` before any scrolling. */
function layout(box: HTMLElement, menuTop: number, menuBottom: number) {
  box.style.overflowY = 'auto';
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const shift = box.scrollTop;
    if (this === box) return rect(0, 300);
    if (this.classList.contains('prompt-actions')) return rect(180, 300);
    if (this.classList.contains('prompt-menu')) return rect(menuTop - shift, menuBottom - shift);
    return rect(0, 0);
  });
}

afterEach(() => vi.restoreAllMocks());

describe("a card's actions are scrolled into the clickable part of the prompt", () => {
  it('a list opened under the pinned row is scrolled above it', async () => {
    const { container } = renderPrompt(hand());
    layout(container, 250, 300);
    await click(/^Forest \(in hand\)/);
    expect(screen.getByRole('group', { name: 'Actions of Forest' })).toBeTruthy();
    expect(container.scrollTop).toBe(120); // its bottom (300) up to the row's top (180)
  });

  it('a list taller than the room left keeps its top in sight', async () => {
    const { container } = renderPrompt(hand());
    layout(container, 100, 500);
    await click(/^Forest \(in hand\)/);
    expect(container.scrollTop).toBe(100);
  });

  it('a list already above the row is left where it is', async () => {
    const { container } = renderPrompt(hand());
    layout(container, 60, 150);
    await click(/^Forest \(in hand\)/);
    expect(container.scrollTop).toBe(0);
  });
});
