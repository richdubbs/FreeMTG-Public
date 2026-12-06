/**
 * A big own hand (more than seven cards): its cards narrow until they can't be counted or told apart, so the own piles show the hand's count, and how many
 * of its cards can be played now (CR 402.3: the number of cards in a hand is public). A hand of seven or fewer keeps its count for screen readers only.
 */
import { render } from '@testing-library/react';
import type { GameState, LegalAction, ObjectId, PlayerId } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { tableState, viewOf } from '../m12-board/fixtures';

function withHand(n: number, player: PlayerId = 'p1'): GameState {
  const s = structuredClone(tableState(2)) as GameState;
  const lib = s.zones.library[player]!;
  const hand = (s.zones.hand[player] ??= []);
  while (hand.length < n) {
    const oid = lib.shift()!;
    s.objects[oid]!.zone = 'hand';
    hand.push(oid);
  }
  while (hand.length > n) {
    const oid = hand.pop()!;
    s.objects[oid]!.zone = 'library';
    lib.unshift(oid);
  }
  return s;
}

const plays = (ids: readonly ObjectId[]): LegalAction[] => [
  { action: { type: 'pass', player: 'p1' }, kind: 'pass', label: 'Pass', isMana: false },
  ...ids.map((id) => ({ action: { type: 'playLand', player: 'p1', card: id }, kind: 'playLand', label: 'Play it', isMana: false, object: id }) as LegalAction),
];

const ownCount = (root: Element) => root.querySelector<HTMLElement>('.piles[data-player-id="p1"] .pile-hand-count')!;

describe('the count of a big own hand', () => {
  it('more than seven cards: the count is shown with how many can be played now, and it follows the hand and the playable cards', () => {
    let s = withHand(12);
    const hand = s.zones.hand.p1!;
    const { container, rerender } = render(<GameBoard view={viewOf(s, 'p1')} legalActions={plays(hand.slice(0, 3))} interaction={{ onObjectClick: () => {} }} />);
    let c = ownCount(container);
    expect(c.classList.contains('is-big')).toBe(true);
    expect(c.querySelector('.count')!.textContent).toBe('12');
    expect(c.querySelector('.pile-hand-ready')!.textContent).toBe('3 playable');
    expect(c.getAttribute('aria-label')).toBe('Hand: 12 cards, 3 playable now');
    expect(container.querySelectorAll('.hand-own > .hand-card')).toHaveLength(12);

    // twenty cards, and nothing playable (the other player's turn, no instant)
    s = withHand(20);
    rerender(<GameBoard view={viewOf(s, 'p1')} legalActions={plays([])} interaction={{ onObjectClick: () => {} }} />);
    c = ownCount(container);
    expect(c.querySelector('.count')!.textContent).toBe('20');
    expect(c.querySelector('.pile-hand-ready')!.textContent).toBe('0 playable');
    expect(container.querySelectorAll('.hand-own > .hand-card')).toHaveLength(20);
  });

  it('seven cards or fewer: the own count stays for screen readers only, without the playable count', () => {
    const s = withHand(7);
    const { container } = render(<GameBoard view={viewOf(s, 'p1')} legalActions={plays(s.zones.hand.p1!.slice(0, 2))} interaction={{ onObjectClick: () => {} }} />);
    const c = ownCount(container);
    expect(c.classList.contains('is-big')).toBe(false);
    expect(c.querySelector('.pile-hand-ready')).toBeNull();
    expect(c.getAttribute('aria-label')).toBe('Hand: 7 cards');
  });

  it("another player's big hand: its count only, never a playable count", () => {
    const s = withHand(10, 'p2');
    const { container } = render(<GameBoard view={viewOf(s, 'p1')} legalActions={plays([])} interaction={{ onObjectClick: () => {} }} />);
    const c = container.querySelector<HTMLElement>('.piles[data-player-id="p2"] .pile-hand-count')!;
    expect(c.querySelector('.count')!.textContent).toBe('10');
    expect(c.classList.contains('is-big')).toBe(false);
    expect(c.querySelector('.pile-hand-ready')).toBeNull();
  });
});
