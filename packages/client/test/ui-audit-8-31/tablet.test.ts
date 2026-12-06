// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cssOf, injectCss } from '../css-rules';

/** The body of the last `@media <condition> {` block of a stylesheet (to its matching brace). */
function mediaBlock(css: string, condition: string): string {
  const at = css.lastIndexOf(`@media ${condition} {`);
  expect(at).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let i = css.indexOf('{', at); i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(at, i + 1);
  }
  throw new Error('unclosed block');
}

describe('upright tablet: the table keeps finger-sized cards', () => {
  const css = cssOf('board/board.css');
  const tablet = mediaBlock(css, '(min-width: 701px) and (max-width: 1024px) and (orientation: portrait)');

  it('gives the rail under the table 30% of the height and the viewer half more of the table', () => {
    expect(tablet).toMatch(/\.game-board \{\s*grid-template-rows: minmax\(0, 1fr\) minmax\(0, 30%\);/);
    expect(tablet).toMatch(/\.board-bottom \{\s*flex-grow: 1\.5;/);
  });

  it('leaves phones with the 40% rail (the shared phone and upright-tablet rule still says 40%, and the tablet rule comes after it)', () => {
    const shared = '@media (max-width: 700px) and (min-height: 501px), (max-width: 1024px) and (orientation: portrait) {';
    const phoneAt = css.indexOf(shared);
    expect(css.slice(phoneAt, phoneAt + 300)).toContain('grid-template-rows: minmax(0, 1fr) minmax(0, 40%);');
    expect(css.lastIndexOf('(min-width: 701px) and (max-width: 1024px) and (orientation: portrait)')).toBeGreaterThan(phoneAt);
  });
});

describe('LCARS deck tile: the Edit button keeps room for its word', () => {
  let undo: (() => void) | null = null;
  afterEach(() => {
    undo?.();
    undo = null;
    document.documentElement.removeAttribute('data-ui');
    document.body.innerHTML = '';
  });

  function tile(): { actions: HTMLElement; edit: HTMLElement } {
    document.body.innerHTML =
      '<ul class="deck-library"><li class="deck-row"><div class="deck-tile"><span class="deck-tile-actions"><button class="button-primary deck-tile-edit">Edit</button><button class="deck-icon-button">R</button></span></div></li></ul>';
    return { actions: document.querySelector('.deck-tile-actions') as HTMLElement, edit: document.querySelector('.deck-tile-edit') as HTMLElement };
  }

  it('in LCARS the row may wrap and Edit is at least 76px wide', () => {
    undo = injectCss('decks/decks.css', 'theme/lcars.css');
    document.documentElement.setAttribute('data-ui', 'lcars');
    const { actions, edit } = tile();
    expect(getComputedStyle(actions).flexWrap).toBe('wrap');
    expect(getComputedStyle(edit).minWidth).toBe('76px');
  });

  it('other looks keep their own Edit width (their tile buttons also wrap: Edit has its own row)', () => {
    undo = injectCss('decks/decks.css', 'theme/lcars.css');
    document.documentElement.setAttribute('data-ui', 'sanctum');
    const { actions, edit } = tile();
    expect(getComputedStyle(actions).flexWrap).toBe('wrap');
    expect(getComputedStyle(edit).minWidth).not.toBe('76px');
  });
});

describe('touch tablet: the top bar and the pile viewer close button are finger-sized', () => {
  it('Menu, Undo, Concede, Leave and Close are at least 40px high on a touch screen wider than a phone', () => {
    const touch = '(pointer: coarse) and (min-width: 701px)';
    const bar = mediaBlock(cssOf('game/game.css'), touch);
    expect(bar).toContain('.game-bar .game-bar-actions button');
    expect(bar).toContain('.game-bar button.game-bar-menu');
    expect(bar).toMatch(/min-height: 40px;/);
    // the pile viewer's Close button has its own rule, in the board's stylesheet
    const close = mediaBlock(cssOf('board/board.css'), touch);
    expect(close).toContain('.zone-viewer .zone-close');
    expect(close).toMatch(/min-height: 40px;/);
  });
});
