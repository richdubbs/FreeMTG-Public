/**
 * A crowded battlefield row (40 tokens) scrolls sideways; the hint at each end that holds hidden cards says how many are hidden there ("23 ›"), so the
 * player knows how much of the board is out of view.
 */
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useRowScroll } from '../../src/board/rowScroll';
import { cssOf } from '../css-rules';

const CARD = 50;
const BOX = 300;

function Row({ n }: { n: number }) {
  const ref = useRowScroll([n]);
  return (
    <div ref={ref} className="bf-row" data-testid="row">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="bf-slot" data-i={i} />
      ))}
    </div>
  );
}

describe('a crowded row says how many cards each end hides', () => {
  const saved: [string, PropertyDescriptor][] = [];
  const stub = (name: string, d: PropertyDescriptor) => {
    saved.push([name, Object.getOwnPropertyDescriptor(Element.prototype, name)!]);
    Object.defineProperty(Element.prototype, name, { configurable: true, ...d });
  };
  beforeEach(() => {
    stub('scrollWidth', { get(this: Element) { return this.classList.contains('bf-row') ? this.children.length * CARD : 0; } });
    stub('clientWidth', { get(this: Element) { return this.classList.contains('bf-row') ? BOX : 0; } });
    stub('getBoundingClientRect', {
      value(this: Element) {
        if (this.classList.contains('bf-row')) return { left: 0, right: BOX, width: BOX, top: 0, bottom: 70, height: 70 } as DOMRect;
        const row = this.parentElement!;
        const left = Number((this as HTMLElement).dataset['i']) * CARD - row.scrollLeft;
        return { left, right: left + CARD, width: CARD, top: 0, bottom: 70, height: 70 } as DOMRect;
      },
    });
  });
  afterEach(() => {
    for (const [name, d] of saved.reverse()) Object.defineProperty(Element.prototype, name, d);
    saved.length = 0;
  });

  it('40 cards in a box six wide: 34 hidden at the end; scrolled to the middle, some at each end; a row that fits has no count', () => {
    const { getByTestId, unmount } = render(<Row n={40} />);
    const row = getByTestId('row');
    expect(row.getAttribute('data-more-end-n')).toBe('34');
    expect(row.hasAttribute('data-more-start-n')).toBe(false);
    act(() => {
      row.scrollLeft = 500;
      row.dispatchEvent(new Event('scroll'));
    });
    expect(row.getAttribute('data-more-start-n')).toBe('10');
    expect(row.getAttribute('data-more-end-n')).toBe('24');
    unmount();
    const small = render(<Row n={5} />).getByTestId('row');
    expect(small.hasAttribute('data-more-end-n')).toBe(false);
    expect(small.hasAttribute('data-more-start-n')).toBe(false);
  });

  it('the hint shows the number beside its arrow', () => {
    const css = cssOf('board/board.css');
    expect(css).toMatch(/\.bf-row\[data-more-end-n\]::after \{[^}]*content: attr\(data-more-end-n\)/);
    expect(css).toMatch(/\.bf-row\[data-more-start-n\]::before \{[^}]*attr\(data-more-start-n\)/);
  });
});
