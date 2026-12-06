/**
 * The game table and the top bars in a narrow window (jsdom does no layout: the rules are checked on the stylesheets; the layout itself was measured in
 * Chromium at 390, 768, 800, 900 and 1280 px).
 */
import { describe, expect, it } from 'vitest';
import { cssOf } from './css-rules';

/** The body of the last (or, with `first`, the first) `@media` block whose condition contains `condition`. */
function mediaBlock(css: string, condition: string, first = false): string {
  const at = first ? css.indexOf(`@media ${condition}`) : css.lastIndexOf(`@media ${condition}`);
  expect(at).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let i = css.indexOf('{', at); i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(at, i + 1);
  }
  throw new Error('unclosed block');
}

describe('the game table in a narrow window', () => {
  const board = cssOf('board/board.css');

  it('the action buttons column is never narrower than their longest word (PASS PRIORITY is never cut)', () => {
    expect(board).toMatch(/\.side-bottom \{\s*grid-template-columns: auto minmax\(0, 1fr\) minmax\(min-content, auto\);/);
  });

  it('on a phone or an upright tablet the rail goes under the table and the hand gets the whole width', () => {
    const narrow = mediaBlock(board, '(max-width: 700px) and (min-height: 501px), (max-width: 1024px) and (orientation: portrait)', true);
    expect(narrow).toMatch(/\.game-board \{\s*grid-template-columns: minmax\(0, 1fr\);\s*grid-template-rows: minmax\(0, 1fr\) minmax\(0, 40%\);/);
    expect(narrow).toMatch(/\.board-side \{\s*grid-column: 1;\s*grid-row: 2;/);
    expect(narrow).toMatch(/\.rail-resize-x \{\s*display: none;/);
    expect(narrow).toMatch(/\.side-bottom:not\(\.table-hud\) \.hand \{\s*grid-column: 1 \/ -1;/);
  });

  it("the game's top bar keeps Undo, Concede and Leave on screen at phone width", () => {
    const game = cssOf('game/game.css');
    expect(mediaBlock(game, '(max-width: 640px)')).toMatch(/\.game-bar-title \{\s*display: none;/);
    expect(mediaBlock(game, '(max-width: 480px)')).toMatch(/\.game-bar-turn \{\s*display: none;/);
  });
});

describe('the top navigation in a narrow window', () => {
  it('has a compact level for each step down, the last two putting each name small under its icon (no bare pictures)', () => {
    const app = cssOf('app/app.css');
    expect(app).toContain(".app-nav:is([data-fit='1'], [data-fit='2'], [data-fit='3']) .app-nav-name {\n  display: none;");
    expect(app).toMatch(/\.app-nav:is\(\[data-fit='2'\], \[data-fit='3'\]\) \.app-nav-tab \{\s*flex-direction: column;/);
    expect(app).toMatch(/\.app-nav:is\(\[data-fit='2'\], \[data-fit='3'\]\) \.app-nav-tab span \{\s*font-size: 0\.62rem;/);
    expect(app).not.toMatch(/clip: rect\(0, 0, 0, 0\)/);
    expect(app).toMatch(/\.app-nav-home \{\s*flex: none;/);
    expect(app).not.toContain('@media (max-width: 720px)');
  });
});
