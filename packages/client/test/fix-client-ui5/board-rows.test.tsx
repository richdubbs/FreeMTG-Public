/**
 * Battlefield rows stay inside the battlefield's box, so no permanent lies under the hand, the action buttons or the prompt's plate: a crowded row's
 * cards shrink to a readable minimum, then the row scrolls sideways (one line, never wrapping), with hints at the ends that hold hidden cards; on a
 * short table the cards also shrink to the battlefield's height.
 */
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { cssOf } from '../css-rules';
import { decl } from '../board/css';
import { ALICE, editable, playGame } from '../board/fixtures';

describe('the rows of a battlefield (CSS)', () => {
  it('one line; cards shrink down to --cw-min (40px), never to the old 34px floor', () => {
    const row = decl('.bf-row');
    expect(row['flex-wrap']).toBe('nowrap');
    expect(row['justify-content']).toBe('safe center');
    expect(row['--cw-min']).toBe('40px');
    expect(decl('.bf-slot')['--row-cw']).toMatch(/^max\(min\(26px, var\(--cw-row, var\(--cw-near\)\)\), min\(var\(--cw-min, 40px\), var\(--cw-eff\)\), min\(var\(--cw-eff\), calc\(\(100cqw/);
    expect(decl('.bf-slot').flex).toBe('none');
    expect(decl('.bf-lands')['justify-content']).toBe('safe flex-start');
    expect(decl('.bf-others')['justify-content']).toBe('safe flex-end');
  });

  it('a crowded row scrolls sideways inside its box, keeping room above and below for lifted and attacking cards', () => {
    const s = decl('.bf-row[data-scroll]');
    expect(s['overflow-x']).toBe('auto');
    expect(s['overflow-y']).toBe('hidden');
    expect(s['padding-block']).toBe('var(--bleed)');
    expect(s['margin-block']).toBe('calc(-1 * var(--bleed))');
    expect(s['scrollbar-width']).toBe('thin');
    // the hints: an arrow at each end that holds hidden cards, through to the cards under it
    const css = cssOf('board/board.css');
    expect(css).toMatch(/\.bf-row\[data-more-start\]::before,\s*\.bf-row\[data-more-end\]::after \{\s*opacity: 1;/);
    expect(css).toMatch(/\.bf-row\[data-scroll\]::after \{\s*content: '\\203A';/);
    expect(css).toMatch(/\.bf-row\[data-scroll\]::before,\s*\.bf-row\[data-scroll\]::after \{[^}]*pointer-events: none;/);
  });

  it('on the two-player and across-the-top tables, the cards also fit the battlefield height', () => {
    const css = cssOf('board/board.css');
    expect(css).toMatch(/\.board-top \.side > \.battlefield,\s*\.board-bottom \.side-bottom > \.battlefield \{\s*container-type: size;\s*--cw-fit: calc\(\(100cqh - 52px\) \/ 2\.5\);/);
    expect(decl('.bf-row')['--cw-eff']).toBe('min(var(--cw-row, var(--cw-near)), calc(var(--cw-fit, 1000px) * var(--fit-k, 1)))');
    expect(decl('.bf-support > .bf-row')['--fit-k']).toBe('0.78');
  });

  it("when even the smallest cards do not fit, the viewer's rows run over upward (toward the table's middle), never under the hand or the plate", () => {
    expect(decl('.board-bottom .side-bottom > .battlefield')['flex-direction']).toBe('column-reverse');
    // flex-start is the bottom in a reversed column: an overflow goes to the end, upward (space-around and safe center would push it down)
    expect(decl('.board-bottom .side-bottom > .battlefield')['justify-content']).toBe('flex-start');
    expect(decl('.bf-support:not(:has(.bf-slot)) > .bf-row')['min-height']).toBe('0');
    expect(decl('.board-bottom .side-bottom > .battlefield > .bf-support').order).toBe('-1');
  });
});

describe('the rows of a battlefield (the scroll marks)', () => {
  const widths = { scroll: 900, client: 300 };
  const saved: PropertyDescriptor[] = [];
  beforeEach(() => {
    for (const [name, key] of [['scrollWidth', 'scroll'], ['clientWidth', 'client']] as const) {
      saved.push(Object.getOwnPropertyDescriptor(Element.prototype, name)!);
      Object.defineProperty(Element.prototype, name, {
        configurable: true,
        get(this: Element) {
          return this.classList.contains('bf-creatures') ? widths[key] : 0;
        },
      });
    }
  });
  afterEach(() => {
    Object.defineProperty(Element.prototype, 'scrollWidth', saved[0]!);
    Object.defineProperty(Element.prototype, 'clientWidth', saved[1]!);
    saved.length = 0;
  });

  function crowdedRow() {
    const game = playGame(6);
    const c = game.captured.find((x) => x.view.viewer === ALICE && x.view.zones.battlefield.length > 0)!;
    render(<GameBoard view={editable(c.view)} />);
    return document.querySelector<HTMLElement>('.bf-creatures')!;
  }

  it('marks a row wider than its box, with the hint at the end that holds hidden cards; scrolling moves the hints', () => {
    const row = crowdedRow();
    expect(row.hasAttribute('data-scroll')).toBe(true);
    expect(row.hasAttribute('data-more-start')).toBe(false);
    expect(row.hasAttribute('data-more-end')).toBe(true);
    act(() => {
      row.scrollLeft = 600;
      row.dispatchEvent(new Event('scroll'));
    });
    expect(row.hasAttribute('data-more-start')).toBe(true);
    expect(row.hasAttribute('data-more-end')).toBe(false);
  });

  it('a vertical wheel over a crowded row scrolls it sideways', () => {
    const row = crowdedRow();
    row.scrollLeft = 0;
    const e = new WheelEvent('wheel', { deltaY: 120, cancelable: true });
    act(() => {
      row.dispatchEvent(e);
    });
    expect(e.defaultPrevented).toBe(true);
    expect(row.scrollLeft).toBe(120);
  });

  it('the wheel goes on when the row is at its end, on a pinch, and on the shared 3D table (its camera zooms)', () => {
    const row = crowdedRow();
    row.scrollLeft = 0;
    const up = new WheelEvent('wheel', { deltaY: -120, cancelable: true });
    row.dispatchEvent(up);
    expect(up.defaultPrevented).toBe(false);
    const pinch = new WheelEvent('wheel', { deltaY: 120, ctrlKey: true, cancelable: true });
    row.dispatchEvent(pinch);
    expect(pinch.defaultPrevented).toBe(false);
    document.querySelector('.game-board')!.classList.add('table-plane');
    const onTable = new WheelEvent('wheel', { deltaY: 120, cancelable: true });
    row.dispatchEvent(onTable);
    expect(onTable.defaultPrevented).toBe(false);
  });

  it('a row that fits is not marked and leaves the wheel alone', () => {
    widths.scroll = 300;
    const row = crowdedRow();
    widths.scroll = 900;
    expect(row.hasAttribute('data-scroll')).toBe(false);
    const e = new WheelEvent('wheel', { deltaY: 120, cancelable: true });
    row.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
  });
});

describe('the shared table keeps its chips off the cards', () => {
  it('the camera chips and the layout switch are a strip above the table area, not over it (a revealed hand under them could not be read)', async () => {
    const { tableState, viewOf } = await import('../m12-board/fixtures');
    const { container } = render(<GameBoard view={viewOf(tableState(3), 'p1')} tableLayout="shared" />);
    const chips = container.querySelector('.table-chips')!;
    expect(chips.parentElement!.classList.contains('table-shared')).toBe(true);
    expect(chips.closest('.table-area')).toBeNull();
    expect(chips.nextElementSibling!.classList.contains('table-area')).toBe(true);
    expect(chips.querySelector('.table-layout-switch')).not.toBeNull();
    expect(cssOf('board/table/table.css')).toMatch(/\.table-shared > \.table-chips \{\s*position: relative;\s*left: auto;\s*top: auto;\s*flex: none;/);
  });
});
