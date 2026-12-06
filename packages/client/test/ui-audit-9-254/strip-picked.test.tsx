/**
 * A big hand drawn as text strips (eight cards or more) while a question asks for cards from it, as the cleanup discard always does (CR 514.1): the chosen
 * strips are ticked and filled, so they stand out from the other strips; the unchosen ones are not ticked. A hand drawn with pictures gets no tick.
 */
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameState, PlayerId } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { tableState, viewOf } from '../m12-board/fixtures';
import { decl, injectBoardCss } from '../board/css';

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

function handColumn(px: number) {
  const real = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('hand-own') ? ({ x: 0, y: 0, left: 0, top: 0, right: px, bottom: 100, width: px, height: 100, toJSON: () => ({}) } as DOMRect) : real.call(this);
  });
}

afterEach(() => vi.restoreAllMocks());

describe('cards chosen from a hand drawn as text strips', () => {
  it('keeps full cards with selected highlight for a 9-card hand', () => {
    handColumn(425);
    const view = viewOf(handOf(tableState(2), 'p1', 9), 'p1');
    const ids = view.zones.hand['p1']!;
    const chosen = [ids[0]!, ids[4]!];
    const { container } = render(<GameBoard view={view} interaction={{ onObjectClick: vi.fn(), selectable: ids, selected: chosen }} />);
    const hand = container.querySelector('section.hand-own')!;
    expect(hand.hasAttribute('data-strips')).toBe(false);
    for (const id of ids) {
      const card = hand.querySelector(`.board-card[data-object-id="${id}"]`)!;
      const isChosen = chosen.includes(id);
      expect(card.getAttribute('data-highlight')).toBe(isChosen ? 'selected' : 'selectable');
      expect(card.getAttribute('aria-pressed')).toBe(String(isChosen));
    }
  });

  it('a hand drawn with pictures gets no tick', () => {
    handColumn(425);
    const view = viewOf(handOf(tableState(2), 'p1', 7), 'p1');
    const ids = view.zones.hand['p1']!;
    const { container } = render(<GameBoard view={view} interaction={{ onObjectClick: vi.fn(), selectable: ids, selected: [ids[0]!] }} />);
    expect(container.querySelector('section.hand-own')!.hasAttribute('data-strips')).toBe(false);
    expect(container.querySelector('.picked-tag')).toBeNull();
  });

  it('the stylesheet fills a chosen strip with the select colour and makes room for the tick', () => {
    injectBoardCss();
    expect(decl('.hand-own[data-strips] .board-card.hl-selected .compact-face')).toMatchObject({ 'padding-left': '19px' });
    expect(decl('.hand-own[data-strips] .board-card.hl-selected .compact-face')!['background']).toMatch(/hl-select/);
    expect(decl('.hand-own[data-strips] .picked-tag')).toMatchObject({ position: 'absolute' });
  });
});
