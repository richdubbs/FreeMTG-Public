/**
 * The full-screen decision (prompts/stage.tsx: library searches, revealed hands, modes, the opening hand) on a narrow stage, such as a phone's table
 * above the rail. jsdom does no layout: the rules are checked on the stylesheet; the layout itself was measured in Chromium at 390 x 844 (a search of
 * 30 cards: the title, "View battlefield", Clear and OK all on screen and on top at their centres, no sideways page scroll) and at 1280, 1366 and 1920
 * wide (the stage there is wider than the query, so nothing changes).
 */
import { describe, expect, it } from 'vitest';
import { cssOf } from '../css-rules';

/** The body of the `@container` block whose condition is `condition`. */
function containerBlock(css: string, condition: string): string {
  const at = css.indexOf(`@container ${condition} {`);
  expect(at).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let i = css.indexOf('{', at); i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(at, i + 1);
  }
  throw new Error('unclosed block');
}

/** The declarations of `selector` inside `block`. */
function rule(block: string, selector: string): string {
  const at = block.indexOf(`\n  ${selector} {`);
  expect(at, selector).toBeGreaterThanOrEqual(0);
  return block.slice(at, block.indexOf('}', at));
}

describe('the decision stage on a narrow stage (a phone)', () => {
  const prompts = cssOf('prompts/prompts.css');
  const narrow = containerBlock(prompts, '(max-width: 600px)');

  it('is a query on the stage layer itself (a size container), so desktop widths keep their layout', () => {
    expect(cssOf('board/board.css')).toMatch(/\.decision-stage \{[^}]*container-type: size;/);
    expect(narrow).not.toMatch(/@media/);
  });

  it('"View battlefield" sits in the flow under the title, not over it', () => {
    expect(rule(narrow, '.prompt-stage')).toMatch(/grid-template-rows: auto auto minmax\(0, 1fr\) auto;/);
    expect(rule(narrow, '.prompt-stage-corner')).toMatch(/position: static;/);
    expect(rule(narrow, '.prompt-stage-head')).toMatch(/max-width: 100%;/);
  });

  it('the cards scroll inside their own area and never run over the title or the buttons', () => {
    const body = rule(narrow, '.prompt-stage-body');
    expect(body).toMatch(/overflow-y: auto;/);
    expect(body).toMatch(/overflow-x: hidden;/);
    expect(body).toMatch(/align-items: safe center;/);
  });

  it('OK and Clear stay above the cards and wrap to fit the width', () => {
    const actions = rule(narrow, '.prompt-stage-actions');
    expect(actions).toMatch(/position: relative;/);
    expect(actions).toMatch(/z-index: 1;/);
    expect(rule(narrow, '.prompt-on-stage')).toMatch(/flex-wrap: wrap;/);
    expect(rule(narrow, '.prompt-actions.prompt-on-stage button')).toMatch(/min-width: min\(150px, 40cqw\);/);
  });

  it('a search shows its cards three to a row, side by side, large enough to read and tap', () => {
    const search = rule(narrow, '.prompt-search,\n  .prompt-search.is-apart');
    expect(search).toMatch(/--search-w: min\(36cqh, calc\(\(100cqw - 44px\) \/ 3\)\);/);
    expect(search).toMatch(/flex-wrap: wrap;/);
    // room above the first row for a chosen card's lift (translateY -4.5cqh) inside the scrolling area
    expect(search).toMatch(/padding: 7cqh 0 2cqh;/);
    expect(rule(narrow, '.prompt-search .prompt-search-slot + .prompt-search-slot')).toMatch(/margin-left: 0;/);
  });
});

describe("the four-player table's own strip on a phone", () => {
  it('the hand gets the whole width under the disc and the action buttons (it was squeezed between them)', () => {
    const table = cssOf('board/table/table.css');
    const at = table.indexOf('@media (max-width: 700px) and (min-height: 501px), (max-width: 1024px) and (orientation: portrait) {');
    expect(at).toBeGreaterThanOrEqual(0);
    const block = table.slice(at);
    expect(block).toMatch(/\.table-hud\.side-bottom \{\s*grid-template-columns: max-content minmax\(0, 1fr\);\s*grid-template-rows: auto auto;/);
    expect(block).toMatch(/\.table-hud\.side-bottom \.hand \{\s*grid-column: 1 \/ -1;\s*grid-row: 2;/);
    expect(block).toMatch(/\.table-hud\.side-bottom \.table-actions \{\s*grid-column: 2;\s*grid-row: 1;/);
  });
});

describe('the opening hand on a narrow stage', () => {
  it('lays the cards out four to a row, upright, when they are side by side', () => {
    const narrow = containerBlock(cssOf('prompts/prompts.css'), '(max-width: 600px)');
    expect(rule(narrow, '.prompt-fan.is-apart')).toMatch(/flex-wrap: wrap;/);
    expect(rule(narrow, '.prompt-fan.is-apart')).toMatch(/--fan-w: min\(30cqh, calc\(\(100cqw - 60px\) \/ 4\)\);/);
    expect(rule(narrow, '.prompt-fan.is-apart .prompt-fan-slot')).toMatch(/transform: none;/);
  });
});

describe('the decision stage title beside "View battlefield" (wide and middle-sized stages)', () => {
  const prompts = cssOf('prompts/prompts.css');
  it('a long title ("Choose modes: Kolaghan\'s Command") keeps clear of the top right corner', () => {
    // measured in Chromium at 1024, 1280, 1366 and 1920 wide: before, at 1366 x 768 the title ran under the button; now no overlap at any of them
    expect(prompts).toMatch(/\.prompt-stage-head \{\n  max-width: min\(960px, 78%, calc\(100% - 2 \* 240px\)\);\n\}/);
    const mid = containerBlock(prompts, '(min-width: 601px) and (max-width: 1200px)');
    expect(rule(mid, '.prompt-stage-head')).toMatch(/max-width: calc\(100% - 240px\);\s*margin-right: 240px;/);
  });
});
