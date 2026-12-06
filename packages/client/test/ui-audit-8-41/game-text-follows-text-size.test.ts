/**
 * The game screen's reading text (the question, its buttons and choices, the stack list, the log) follows the player's text size: the browser's default
 * font size and the profile's Text size both set the root font size, so these sizes are in rem. At the normal 16px root each one is the same number of
 * pixels as before (jsdom does no layout: the rules are checked on the stylesheets; the screens were measured in Chromium at 16, 20 and 24px root sizes).
 */
import { describe, expect, it } from 'vitest';
import { cssOf } from '../css-rules';
import { cssRules } from '../board/css';

const BOARD = cssRules(cssOf('board/board.css'));
const PROMPTS = cssRules(cssOf('prompts/prompts.css'));
const SANCTUM = cssRules(cssOf('theme/sanctum.css'));

/** The font size of the rule with exactly this selector outside any @media block. */
const size = (rules: typeof BOARD, selector: string) => rules.find((r) => !r.media && r.selectors.includes(selector))?.decls['font-size'];
const px = (rem: string | undefined) => (rem?.endsWith('rem') ? Number(rem.slice(0, -3)) * 16 : NaN);

describe('game text follows the text size', () => {
  const cases: [typeof BOARD, string, number][] = [
    [BOARD, '.game-board', 13],
    [BOARD, '.game-board button', 12],
    [PROMPTS, '.prompt-text', 13],
    [PROMPTS, '.prompt-actions .button-primary', 15],
    [PROMPTS, '.prompt-chip', 12],
    [PROMPTS, '.prompt-chip-group-title', 10],
    [BOARD, '.stack-meta', 11],
    [BOARD, '.stack-text', 12],
    [BOARD, '.stack-targets', 12],
    [BOARD, '.log-list', 11.5],
    [BOARD, '.log-turn', 10],
    [BOARD, '.log-search', 11.5],
    [SANCTUM, ":root[data-ui='sanctum'] button.prompt-chip", 11.5],
  ];
  it.each(cases)('%#: %s is in rem, the same size as before at the normal text size', (rules, selector, before) => {
    const value = size(rules, selector);
    expect(value, selector).toMatch(/rem$/);
    expect(px(value)).toBeCloseTo(before, 3);
  });
});
