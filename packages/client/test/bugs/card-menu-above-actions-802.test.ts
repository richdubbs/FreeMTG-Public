/**
 * A card's list of actions opened in the prompt (Cast / Transmute) must not sit under the action row pinned at the prompt's bottom edge (Pass priority, Hold
 * priority, Mana abilities, Repeat): on a laptop the second button was hidden behind them. Opening the list scrolls the prompt so the list ends above the row.
 */
import { describe, expect, it } from 'vitest';
import { revealAbovePinned } from '../../src/prompts/revealMenu';

/** An element whose box is fixed (jsdom draws nothing). */
function box(tag: string, top: number, height: number, cls = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  let shift = 0;
  (e as unknown as { __shift: (n: number) => void }).__shift = (n) => { shift = n; };
  e.getBoundingClientRect = () => ({ top: top - shift, bottom: top + height - shift, height, left: 0, right: 300, width: 300, x: 0, y: top - shift, toJSON: () => ({}) }) as DOMRect;
  return e;
}

function build(menuTop: number, menuHeight: number) {
  const scroller = box('div', 450, 300, 'board-prompt');
  Object.defineProperty(scroller, 'scrollHeight', { value: 600 });
  Object.defineProperty(scroller, 'clientHeight', { value: 300 });
  scroller.style.overflowY = 'auto';
  const bar = box('section', 450, 300, 'prompt-bar');
  const menu = box('div', menuTop, menuHeight, 'prompt-menu');
  const row = box('div', 620, 130, 'prompt-actions');
  row.style.position = 'sticky';
  bar.append(menu, row);
  scroller.append(bar);
  document.body.append(scroller);
  // scrolling the box moves the menu up (the pinned row stays where it is)
  let st = 0;
  Object.defineProperty(scroller, 'scrollTop', { get: () => st, set: (v: number) => { st = v; (menu as unknown as { __shift: (n: number) => void }).__shift(v); } });
  return { scroller, menu, row };
}

describe('a card menu opened in the prompt is scrolled above the pinned action row', () => {
  it('a menu running under the row: the prompt scrolls until its bottom is above the row', () => {
    const { scroller, menu, row } = build(519, 135); // ends at 654, the row starts at 620
    revealAbovePinned(menu);
    expect(scroller.scrollTop).toBeGreaterThan(0);
    expect(menu.getBoundingClientRect().bottom).toBeLessThanOrEqual(row.getBoundingClientRect().top);
  });
  it('a menu already above the row: nothing scrolls (the negative case)', () => {
    const { scroller, menu } = build(480, 100); // ends at 580
    revealAbovePinned(menu);
    expect(scroller.scrollTop).toBe(0);
  });
});
