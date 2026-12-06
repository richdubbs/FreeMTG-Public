/**
 * A big own hand (draw spells, no maximum hand size): with card pictures on, the hand's cards share the hand's width and get too narrow to count, so the
 * viewer's own hand count shows beside their piles once the hand holds more than seven cards; up to seven it stays for screen readers only.
 * The opponent's hand stays card backs and a count.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { GameState, PlayerId } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { tableState, viewOf } from '../m12-board/fixtures';
import { injectBoardCss } from '../board/css';

/** `player`'s hand made `n` cards long, drawn from the top of their library. */
function handOf(s: GameState, player: PlayerId, n: number): GameState {
  const t = structuredClone(s);
  const hand = (t.zones.hand[player] ??= []);
  const lib = t.zones.library[player]!;
  while (hand.length < n) {
    const oid = lib.shift()!;
    t.objects[oid]!.zone = 'hand';
    hand.push(oid);
  }
  hand.splice(n);
  return t;
}

const ownCount = (root: Element) => root.querySelector('.is-own .pile-hand-count')!;

describe('the own hand count with a big hand', () => {
  it('shows from eight cards on (marked data-many) and stays for screen readers at seven', () => {
    const base = tableState(2);
    const seven = render(<GameBoard view={viewOf(handOf(base, 'p1', 7), 'p1')} />);
    expect(ownCount(seven.container).hasAttribute('data-many')).toBe(false);
    expect(ownCount(seven.container).getAttribute('aria-label')).toBe('Hand: 7 cards');
    seven.unmount();

    const s = handOf(handOf(base, 'p1', 20), 'p2', 15);
    const { container } = render(<GameBoard view={viewOf(s, 'p1')} />);
    expect(container.querySelectorAll('.hand-own .hand-card')).toHaveLength(20);
    expect(ownCount(container).hasAttribute('data-many')).toBe(true);
    expect(ownCount(container).querySelector('.count')!.textContent).toBe('20');
    // the opponent's big hand: backs only (twelve drawn, the rest as "+3"), no card of it named
    const other = container.querySelector('.hand-hidden')!;
    expect(other.getAttribute('aria-label')).toMatch(/'s hand: 15 cards$/);
    expect(other.querySelectorAll('.hand-back[data-face="down"]')).toHaveLength(12);
    expect(other.querySelector('.more')!.textContent).toBe('+3');
    expect(other.querySelector('[data-face="up"]')).toBeNull();
  });

  it('the stylesheet shows a marked own count and keeps an unmarked one for screen readers only', () => {
    injectBoardCss();
    const base = tableState(2);
    for (const [n, position] of [[7, 'absolute'], [12, 'static']] as const) {
      const { container, unmount } = render(<GameBoard view={viewOf(handOf(base, 'p1', n), 'p1')} />);
      expect(getComputedStyle(ownCount(container)).position, `${n} cards`).toBe(position);
      unmount();
    }
  });
});
