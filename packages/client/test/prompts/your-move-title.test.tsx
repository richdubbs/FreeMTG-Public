/**
 * The tab title says "Your move" while a decision of the player on screen waits and the page is in the background (another tab or window), and goes
 * back to the usual title when the page is in front again or the bar goes away.
 */
import { act as rtlAct } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { yourMoveTitle } from '../../src/game/tabTitle';
import { renderPrompt, scenario } from './harness';

const BASE = 'FreeMTG by DigiDice';

afterEach(() => {
  vi.restoreAllMocks();
  document.title = BASE;
});

describe('yourMoveTitle', () => {
  it('marks the title only for a decision of the player while the page is away', () => {
    expect(yourMoveTitle(BASE, true, true)).toBe(`Your move - ${BASE}`);
    expect(yourMoveTitle(BASE, true, false)).toBe(BASE);
    expect(yourMoveTitle(BASE, false, true)).toBe(BASE);
  });

  it('never doubles the mark and removes it again', () => {
    const marked = yourMoveTitle(BASE, true, true);
    expect(yourMoveTitle(marked, true, true)).toBe(marked);
    expect(yourMoveTitle(marked, false, true)).toBe(BASE);
  });
});

describe('the prompt bar and the tab title', () => {
  it('shows "Your move" in the title while the page is in the background, and the usual title once it is in front', () => {
    document.title = BASE;
    const focus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    const s = scenario(['Mountain'], { p1: { battlefield: ['Mountain'] } });
    const { unmount } = renderPrompt(s);
    expect(document.title).toBe(`Your move - ${BASE}`);

    focus.mockReturnValue(true);
    rtlAct(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(document.title).toBe(BASE);

    focus.mockReturnValue(false);
    rtlAct(() => {
      window.dispatchEvent(new Event('blur'));
    });
    expect(document.title).toBe(`Your move - ${BASE}`);

    unmount();
    expect(document.title).toBe(BASE);
  });

  it('keeps the usual title while the page is in front', () => {
    document.title = BASE;
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    renderPrompt(scenario(['Mountain'], { p1: { battlefield: ['Mountain'] } }));
    expect(document.title).toBe(BASE);
  });
});
