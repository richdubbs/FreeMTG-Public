import { describe, expect, it } from 'vitest';
import { cssOf } from '../css-rules';

const PHONE = '@media (max-width: 700px), (max-width: 1024px) and (orientation: portrait), (max-height: 500px) {';
const NARROW_SIDEWAYS = '@media (max-width: 700px) and (orientation: landscape) and (max-height: 500px) {';

/** The text of the last block that starts with `start`, up to the next top-level @media (or the end of the file). */
const block = (css: string, start: string) => {
  const i = css.lastIndexOf(start);
  expect(i).toBeGreaterThan(-1);
  const end = css.indexOf('\n@media', i + start.length);
  return css.slice(i, end === -1 ? undefined : end);
};

describe('phone prompts: the pinned buttons never cover a choice', () => {
  it('on a phone the prompt is never taller than the rail and scrolls in its own box', () => {
    const b = block(cssOf('board/board.css'), PHONE);
    expect(b).toMatch(/\.board-side > \.board-prompt \{\s*max-height: 100%;\s*overflow-y: auto;/);
  });

  it('the rule that caps the prompt comes after the one that let it grow past the rail', () => {
    const css = cssOf('board/board.css');
    const old = css.indexOf('.board-side > .board-prompt {\n    order: -1;\n    flex: none;\n    overflow: visible;');
    expect(old).toBeGreaterThan(-1);
    expect(css.lastIndexOf(PHONE)).toBeGreaterThan(old);
  });

  it('the notices above the question give up room first, at every size, down to their first line', () => {
    // every notice above the question (AwayNotice, RevealNotice ...) is a .game-reveal
    expect(cssOf('game/game.css')).toMatch(/\n\.game-prompt-slot > \.game-reveal \{\s*flex: 0 1000 auto;\s*min-height: 1\.75em;\s*overflow-y: auto;/);
  });

  it('on a phone a list of choices gives up room down to one whole row of 40px chips, the combat lists too', () => {
    const p = block(cssOf('prompts/prompts.css'), PHONE);
    expect(p).toMatch(/\.prompt-bar \.prompt-chips \{\s*min-height: 46px;/);
    // a touch chip is 40px high, the list's padding 3px top and bottom
    expect(cssOf('prompts/prompts.css')).toMatch(/@media \(pointer: coarse\) \{\s*\.prompt-actions button,\s*\.prompt-chip \{\s*min-height: 40px;/);
    expect(cssOf('prompts/prompts.css')).toMatch(/\.prompt-chips \{\s*flex: 0 1 auto;\s*min-height: 38px;\s*overflow-y: auto;\s*padding: 3px 2px;/);
    const b = block(cssOf('board/board.css'), PHONE);
    expect(b).toMatch(/\.game-board:is\(\[data-decision='declareAttackers'\], \[data-decision='declareBlockers'\]\) \.board-prompt \.prompt-chips \{\s*flex-shrink: 1;/);
  });

  it('on a phone the main button shares its row with Clear or Cancel and the gaps are tighter; the table\'s and the stage\'s rows are left alone', () => {
    const p = block(cssOf('prompts/prompts.css'), PHONE);
    expect(p).toMatch(/\.prompt-bar \{\s*gap: 4px;\s*padding: 6px 10px;/);
    expect(p).toMatch(/\.prompt-bar \.prompt-actions:not\(\.prompt-on-table, \.prompt-on-stage\) \{\s*margin: 0 -10px -6px;\s*padding: 4px 10px 6px;/);
    expect(p).toMatch(/\.prompt-bar \.prompt-actions:not\(\.prompt-on-stage\) \.button-primary \{\s*flex: 1 1 auto;/);
  });

  it('a narrow phone held sideways puts the rail beside the table', () => {
    const b = block(cssOf('board/board.css'), NARROW_SIDEWAYS);
    expect(b).toMatch(/\.game-board \{\s*--rail-w: clamp\(176px, 31vw, 236px\);\s*grid-template-columns: minmax\(0, 1fr\) var\(--rail-w\);\s*grid-template-rows: minmax\(0, 1fr\);/);
    expect(b).toMatch(/\.board-side \{\s*grid-column: 2;\s*grid-row: 1;/);
  });
});
