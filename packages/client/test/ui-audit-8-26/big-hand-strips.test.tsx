/**
 * A big own hand with card pictures too narrow to read (eight cards or more, under 60px each) is drawn as text strips: each card a row with its name and
 * mana cost, still glowing when playable, still a button that plays it, still focusable. A hand of seven, or a hand whose cards are wide enough, keeps its
 * pictures. Where the hand's column holds fewer than two strips the hand takes a row of its own (`wide`).
 */
import { fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameState, LegalAction, PlayerId } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { handStrips } from '../../src/board/Hand';
import { tableState, viewOf } from '../m12-board/fixtures';
import { cssRules, decl, injectBoardCss } from '../board/css';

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

/** The own hand's column measured `px` wide (jsdom lays nothing out). */
function handColumn(px: number) {
  const real = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('hand-own') ? ({ x: 0, y: 0, left: 0, top: 0, right: px, bottom: 100, width: px, height: 100, toJSON: () => ({}) } as DOMRect) : real.call(this);
  });
}

afterEach(() => vi.restoreAllMocks());

describe('handStrips: when the own hand is drawn as text strips', () => {
  it('measured hands of the live check (check 391 and this one)', () => {
    // 21 cards: 19px each at 1366x768 (425px column), 36px at 1920x1080 (775px), 1px at 800x600 (40px), 10px at 1024x768 (223px)
    expect(handStrips(425, 21)).toBe('strips');
    expect(handStrips(775, 21)).toBe('strips');
    expect(handStrips(40, 21)).toBe('wide');
    expect(handStrips(223, 21)).toBe('wide');
    // normal hand sizes keep their pictures, however narrow; a big hand with cards wide enough too
    expect(handStrips(40, 7)).toBe('cards');
    expect(handStrips(425, 7)).toBe('cards');
    expect(handStrips(775, 12)).toBe('cards');
    expect(handStrips(775, 13)).toBe('strips');
    expect(handStrips(0, 20)).toBe('cards');
  });
});

describe('a big hand drawn as text strips', () => {
  it('keeps full card pictures even for a large hand, with playable glow, click, and keyboard focus', () => {
    handColumn(425);
    const s = handOf(tableState(2), 'p1', 20);
    const view = viewOf(s, 'p1');
    const ids = view.zones.hand['p1']!;
    const forest = ids.find((id) => view.defs[view.objects[id]!.defId]!.name === 'Forest')!;
    const legal: LegalAction[] = [
      { action: { type: 'pass', player: 'p1' }, kind: 'pass', label: 'Pass', isMana: false },
      { action: { type: 'playLand', player: 'p1', card: forest }, kind: 'playLand', label: 'Play Forest', isMana: false, object: forest },
    ];
    const onObjectClick = vi.fn();
    const { container } = render(<GameBoard view={view} legalActions={legal} interaction={{ onObjectClick }} />);
    const hand = container.querySelector('section.hand-own')!;
    expect(hand.hasAttribute('data-strips')).toBe(false);
    const cards = [...hand.querySelectorAll(':scope > .hand-card .board-card')];
    expect(cards).toHaveLength(20);
    const playable = cards.find((c) => c.getAttribute('data-object-id') === forest)!;
    expect(playable.getAttribute('data-highlight')).toBe('playable');
    expect(playable.getAttribute('role')).toBe('button');
    expect((playable as HTMLElement).tabIndex).toBe(0);
    fireEvent.click(playable);
    expect(onObjectClick).toHaveBeenCalledWith(forest);
    fireEvent.keyDown(playable, { key: 'Enter' });
    expect(onObjectClick).toHaveBeenCalledTimes(2);
    expect(container.querySelector('.is-own .pile-hand-count')!.hasAttribute('data-many')).toBe(true);
  });

  it('keeps card pictures for both small and large hands even in a narrow column', () => {
    handColumn(40);
    const seven = render(<GameBoard view={viewOf(handOf(tableState(2), 'p1', 7), 'p1')} />);
    expect(seven.container.querySelector('section.hand-own')!.hasAttribute('data-strips')).toBe(false);
    expect(seven.container.querySelector('section.hand-own .compact-face')).toBeNull();
    seven.unmount();
    const { container } = render(<GameBoard view={viewOf(handOf(tableState(2), 'p1', 18), 'p1')} />);
    expect(container.querySelector('section.hand-own')!.hasAttribute('data-strips')).toBe(false);
  });

  it('the stylesheet keeps large overlapping cards in the hand', () => {
    injectBoardCss();
    const { container } = render(<GameBoard view={viewOf(handOf(tableState(2), 'p1', 18), 'p1')} />);
    const hand = container.querySelector('section.hand-own')!;
    expect(getComputedStyle(hand).display).toBe('flex');
    const wide = cssRules().find((r) => !r.media && r.selectors.join(',').endsWith(".side-bottom:not(.table-hud) .hand-own[data-strips='wide']"));
    expect(wide?.decls).toMatchObject({ 'grid-column': '1 / 3', 'grid-row': '3' });
    expect(decl(".side-bottom:not(.table-hud):has(.hand-own[data-strips='wide']) .table-actions")).toMatchObject({ 'grid-row': '2 / span 2' });
  });
});
