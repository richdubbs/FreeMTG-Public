import { describe, expect, it } from 'vitest';
import { cssOf } from '../css-rules';
import { PHONE_ACTIONS_QUERY } from '../../src/board/GameBoard';

const QUERY = '@media (max-width: 700px) and (orientation: landscape) and (max-height: 500px) {';

const block = () => {
  const css = cssOf('board/board.css');
  const i = css.lastIndexOf(QUERY);
  expect(i).toBeGreaterThan(-1);
  return { css, i, body: css.slice(i) };
};

describe('small phone held sideways (568-667px wide, 320-375px high)', () => {
  it('keeps the rail beside the table, a little narrower, instead of under it', () => {
    const { body } = block();
    expect(body).toMatch(/\.game-board \{\s*--rail-w: clamp\(176px, 31vw, 236px\);\s*grid-template-columns: minmax\(0, 1fr\) var\(--rail-w\);\s*grid-template-rows: minmax\(0, 1fr\);/);
    expect(body).toMatch(/\.board-side \{\s*grid-column: 2;\s*grid-row: 1;\s*border-top: none;/);
  });

  it('puts the hand on the bottom row beside the piles and the disc', () => {
    const { body } = block();
    expect(body).toMatch(/\.side-bottom:not\(\.table-hud\) \{\s*grid-template-rows: minmax\(0, 1fr\) auto;/);
    expect(body).toMatch(/\.side-bottom:not\(\.table-hud\) \.hand \{\s*grid-column: 2;\s*grid-row: 2;/);
  });

  it('makes the piles smaller and drops the rows\' padding so the far side stays above the band', () => {
    const { body } = block();
    expect(body).toMatch(/\.arena-stage \{\s*--pile-w: 20px;/);
    expect(body).toMatch(/\.pile-art \{\s*margin-bottom: 2px;/);
    expect(body).toMatch(/:is\(\.board-top, \.board-bottom\) \.bf-row \{\s*padding-block: 0;/);
    expect(body).toMatch(/\.board-bottom \{\s*flex-grow: 1\.04;/);
  });

  it('clips the table instead of letting a focused hand card scroll it up', () => {
    const { body } = block();
    expect(body).toMatch(/\.board-main \{\s*overflow: clip;/);
  });

  it('drops the wider tap area of the stop dots, which reached over the next dots in the narrower rail', () => {
    const { css, i, body } = block();
    expect(body).toMatch(/\.game-board \.stop-toggle::before \{\s*content: none;/);
    expect(css.lastIndexOf('@media (pointer: coarse) and (max-width: 700px)')).toBeLessThan(i);
  });

  it('comes after the upright-phone rules it overrides', () => {
    const { css, i } = block();
    expect(css.lastIndexOf('@media (max-width: 700px), (max-width: 1024px) and (orientation: portrait) {')).toBeLessThan(i);
  });

  it('the action buttons are in the prompt at that size, so the empty table plate can share the hand\'s column', () => {
    expect(PHONE_ACTIONS_QUERY).toContain('(max-height: 500px)');
  });
});
