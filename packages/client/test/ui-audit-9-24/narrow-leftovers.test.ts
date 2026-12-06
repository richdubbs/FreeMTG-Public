import { describe, expect, it } from 'vitest';
import { cssOf } from '../css-rules';

/** The last `@media (<query>) {` block in a stylesheet, up to its closing brace. */
function lastMedia(css: string, query: string): string {
  const at = css.lastIndexOf(`@media (${query}) {`);
  expect(at).toBeGreaterThan(-1);
  let depth = 0;
  for (let i = css.indexOf('{', at); i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(at, i + 1);
  }
  return css.slice(at);
}

describe('the smallest phones (320px wide) and phones held sideways', () => {
  it('the top bar fits a 320px screen in the default and LCARS looks: narrower icon-only tabs at 360px and under', () => {
    const sanctum = lastMedia(cssOf('theme/sanctum.css'), 'max-width: 360px');
    expect(sanctum).toMatch(/:root\[data-ui='sanctum'\] \.app-nav\[data-fit\] \.app-nav-tab \{\s*padding: 0 7px;/);
    const lcars = lastMedia(cssOf('theme/lcars.css'), 'max-width: 360px');
    expect(lcars).toMatch(/:root\[data-ui='lcars'\] \.app-nav-tabs \{\s*gap: 3px;/);
    expect(lcars).toMatch(/:root\[data-ui='lcars'\] \.app-nav \.app-nav-tab:hover \{\s*padding: 0 8px;/);
  });

  it('the deck builder\'s Build / Details / Export drop their minimum width at 360px and under, so Export stays on the screen', () => {
    const block = lastMedia(cssOf('decks/decks.css'), 'max-width: 360px');
    expect(block).toMatch(/\.deck-header-actions button \{\s*min-width: 0;\s*padding-inline: 12px;/);
  });

  it('New game: the player-count choices wrap and the Format box can shrink at 380px and under', () => {
    const block = lastMedia(cssOf('game/game.css'), 'max-width: 380px');
    expect(block).toMatch(/\.new-game-count-choices \{\s*flex-wrap: wrap;/);
    expect(block).toMatch(/\.new-game \.new-game-quick select \{\s*min-width: 0;/);
  });

  it('Settings on a phone: each Test button gets its own line under its slider, the empty filler goes, and the looks list is one column', () => {
    const block = lastMedia(cssOf('settings/settings.css'), 'max-width: 480px');
    expect(block).toMatch(/\.settings-volumes \{\s*grid-template-columns: max-content minmax\(0, 1fr\) 3\.5em;/);
    expect(block).toMatch(/\.settings-volume > span:empty \{\s*display: none;/);
    expect(block).toMatch(/\.settings-volumes \.settings-test \{\s*grid-column: 2 \/ -1;[^}]*min-width: 0;/);
    expect(block).toMatch(/\.profile-list \{\s*grid-template-columns: minmax\(0, 1fr\);/);
  });

  it('a sideways phone\'s deck list fills the screen\'s height, the top bar scrolls away, and the buttons stay beside the name', () => {
    const block = lastMedia(cssOf('decks/decks.css'), 'orientation: landscape) and (max-height: 500px) and (max-width: 900px');
    expect(lastMedia(cssOf('app/app.css'), 'orientation: landscape) and (max-height: 500px) and (max-width: 900px')).toMatch(
      /\[data-screen='deckbuilder'\] > \.app-nav \{\s*position: relative;/,
    );
    expect(block).toMatch(/\.deck-lists \{\s*max-height: calc\(100dvh - 76px\);/);
    expect(block).toMatch(/\.deck-card-line \{\s*flex-wrap: nowrap;/);
    // It comes after the touch-phone rule that wraps the buttons under the name, so it wins.
    const css = cssOf('decks/decks.css');
    expect(css.lastIndexOf('@media (orientation: landscape) and (max-height: 500px)')).toBeGreaterThan(css.indexOf('@media (hover: none) and (max-width: 640px)'));
  });

  it('a game on a small phone held sideways keeps the rail beside the table: the under-the-table layout needs a window at least 501px high', () => {
    const phone = '@media (max-width: 700px) and (min-height: 501px), (max-width: 1024px) and (orientation: portrait) {';
    for (const file of ['board/board.css', 'board/table/table.css']) {
      const css = cssOf(file);
      expect(css).toContain(phone);
      expect(css).not.toContain('@media (max-width: 700px), (max-width: 1024px) and (orientation: portrait) {');
    }
    expect(cssOf('board/board.css')).toContain('@media (pointer: coarse) and (max-width: 700px) and (min-height: 501px), (pointer: coarse) and (max-width: 1024px)');
  });
});
