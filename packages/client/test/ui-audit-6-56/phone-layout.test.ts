import { describe, expect, it } from 'vitest';
import { cssOf } from '../css-rules';

const lastBlock = (css: string, start: string) => {
  const i = css.lastIndexOf(start);
  expect(i).toBeGreaterThan(-1);
  return css.slice(i);
};

describe('phone layout (upright short table, 320px top bar)', () => {
  it('an upright phone with a short table trims the hand peek and the row padding, so the own creatures stay under the turn strip', () => {
    const block = lastBlock(cssOf('board/board.css'), '@container board-table (max-height: 430px)');
    expect(block).toMatch(/:is\(:root, :root\[data-ui\]\) \.side-bottom:not\(\.table-hud\) \.hand-own \{[^}]*height: calc\(var\(--cw-hand\) \* var\(--ratio\) \* 0\.34 \+ 4px\);[^}]*padding-top: 4px;/);
    expect(block).toMatch(/\.board-bottom \.side-bottom > \.battlefield \.bf-row \{\s*padding-block: 0;/);
    const css = cssOf('board/board.css');
    const media = css.lastIndexOf('@media (max-width: 700px) and (min-height: 501px), (max-width: 1024px) and (orientation: portrait) {');
    expect(media).toBeGreaterThan(-1);
    expect(css.indexOf('@container board-table (max-height: 430px)', media)).toBeGreaterThan(media);
  });

  it('the hand rule outranks the looks\' own hand height (a look sets it with :root[data-ui] .side-bottom .hand-own)', () => {
    expect(cssOf('theme/sanctum.css')).toMatch(/:root\[data-ui='sanctum'\] \.side-bottom \.hand-own \{\s*height:/);
  });

  it('at 360px and narrower the top bar tightens its gaps, padding and letter spacing', () => {
    const block = lastBlock(cssOf('game/game.css'), '@media (max-width: 360px)');
    expect(block).toMatch(/\.game-bar \{\s*gap: 6px;\s*padding: 0 6px;/);
    expect(block).toMatch(/\.game-bar-actions \{\s*gap: 4px;/);
    expect(block).toMatch(/:is\(:root, :root\[data-ui\]\) \.game-bar :is\(\.game-bar-actions button, button\.game-bar-menu\) \{\s*padding-inline: 6px;\s*letter-spacing: 0\.02em;/);
  });
});
