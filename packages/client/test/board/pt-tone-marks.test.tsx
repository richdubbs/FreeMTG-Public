/**
 * A raised or lowered power/toughness, loyalty or defense number carries an up or down arrow beside its green or red, so a player who cannot tell the two
 * colors apart still sees the change (a lowered 1/1 is not taken for a printed 1/1).
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CardOverlay, type Overlay } from '../../src/board/CardOverlay';

const marks = (el: Element) => [...el.querySelectorAll('.pt-mark')].map((m) => m.textContent);

describe('P/T change arrows', () => {
  it('marks a raised number with an up arrow and a lowered one with a down arrow; an unchanged number gets none', () => {
    const overlay: Overlay = { counters: [], pt: { power: { text: '6', tone: 'up' }, toughness: { text: '1', tone: 'down' }, title: 'Power/toughness 6/1' } };
    const { container } = render(<CardOverlay overlay={overlay} />);
    const pt = container.querySelector('.card-pt')!;
    expect(marks(pt)).toEqual(['▲', '▼']);
    expect(pt.querySelector('.pt-up + .pt-mark-up')).not.toBeNull();
    expect(pt.querySelector('.pt-down + .pt-mark-down')).not.toBeNull();
    expect(pt.querySelector('.pt-mark')!.getAttribute('aria-hidden')).toBe('true'); // the spoken title already says "printed ..."
  });

  it('draws no arrow on a plate equal to the printed values', () => {
    const overlay: Overlay = { counters: [], pt: { power: { text: '1', tone: 'same' }, toughness: { text: '1', tone: 'same' }, title: 'Power/toughness 1/1' } };
    const { container } = render(<CardOverlay overlay={overlay} />);
    expect(marks(container)).toEqual([]);
  });

  it('marks a changed loyalty too', () => {
    const overlay: Overlay = { counters: [], stat: { kind: 'loyalty', value: { text: '2', tone: 'down' }, title: 'Loyalty 2, printed 3' } };
    const { container } = render(<CardOverlay overlay={overlay} />);
    expect(marks(container.querySelector('.card-loyalty')!)).toEqual(['▼']);
  });
});
