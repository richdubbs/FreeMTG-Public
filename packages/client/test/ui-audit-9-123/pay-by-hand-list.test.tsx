/**
 * Paying by hand with many sources (CR 601.2g-h, 605.3a): the sources sit side by side in a box of their own that scrolls, so "Still to pay", the
 * "pay with 2 life" boxes and Cancel under the list stay in sight however many lands the player has.
 */
import { screen } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { cssOf, injectCss } from '../css-rules';
import { act, clickRole, find, renderPrompt, scenario } from '../prompts/harness';

function bearsWithNineLands(): GameState {
  const lands = [...Array.from({ length: 5 }, () => 'Forest'), ...Array.from({ length: 4 }, () => 'Mountain')];
  const s = scenario(['Grizzly Bears', 'Forest', 'Mountain'], { p1: { hand: ['Grizzly Bears'], battlefield: lands } });
  return act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand') });
}

let undo: (() => void) | null = null;
afterEach(() => {
  undo?.();
  undo = null;
});

describe('Pay by hand with nine lands', () => {
  it('the list of sources wraps and scrolls in its own box, with "Still to pay" after it', async () => {
    undo = injectCss('prompts/prompts.css');
    renderPrompt(bearsWithNineLands());
    await clickRole('button', 'Pay by hand');
    const list = screen.getByRole('list', { name: 'Mana sources' });
    expect(list.querySelectorAll('button')).toHaveLength(9);
    const style = getComputedStyle(list);
    expect(style.display).toBe('flex');
    expect(style.flexWrap).toBe('wrap');
    expect(style.overflowY).toBe('auto');
    expect(style.maxHeight).toBe('min(136px, 15vh)');
    const owed = document.querySelector('.prompt-still-owed');
    expect(owed?.textContent).toMatch(/^Still to pay/);
    expect(list.compareDocumentPosition(owed!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('on a phone the list keeps to two rows of 40px chips', () => {
    const css = cssOf('prompts/prompts.css');
    expect(css).toMatch(/@media \(max-width: 700px\), \(max-height: 500px\) \{\s*\.prompt-pay \.prompt-sources \{\s*max-height: 96px;/);
  });
});
