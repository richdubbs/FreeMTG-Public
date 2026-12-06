/**
 * Browser zoom and bigger text: in a short window (a laptop at 150% zoom is about 911x512, an upright tablet at 200% about 384x512) the board fits the window instead of its 520px floor,
 * and the table's reading text (the question, its choices and buttons, the stack, the log) is sized in rem, so the look's text size and the browser's own
 * text size enlarge it (jsdom does no layout: the rules are checked on the stylesheets; the layout was measured in Chromium at 100% to 200% zoom).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { cssRules } from '../board/css';

const read = (p: string) => readFileSync(path.resolve(__dirname, '../../src', p), 'utf8');
const BOARD = cssRules();
const PROMPTS = cssRules(read('prompts/prompts.css'));
const SANCTUM = cssRules(read('theme/sanctum.css'));
const plain = (rules: typeof BOARD, selector: string) => rules.find((r) => !r.media && r.selectors.includes(selector))?.decls;

describe('the table at large browser zoom', () => {
  it('a short window drops the board floor, so the hand and the action buttons stay in the window', () => {
    const r = BOARD.find((x) => x.media === '@media (max-height: 600px)' && x.selectors.includes('.game-board'));
    expect(r?.decls['min-height']).toBe('0');
  });
});

describe('the table text follows the text size', () => {
  it.each([
    [BOARD, '.game-board', '0.8125rem'],
    [BOARD, '.game-board button', '0.75rem'],
    [BOARD, '.log-list', '0.71875rem'],
    [BOARD, '.stack-text', '0.75rem'],
    [BOARD, '.stack-targets', '0.75rem'],
    [PROMPTS, '.prompt-text', '0.8125rem'],
    [PROMPTS, '.prompt-actions .button-primary', '0.9375rem'],
    [PROMPTS, '.prompt-chip', '0.75rem'],
    [PROMPTS, '.prompt-chip-group-title', '0.625rem'],
    [SANCTUM, ":root[data-ui='sanctum'] button.prompt-chip", '0.71875rem'],
  ])('%#: %s is in rem', (rules, selector, size) => {
    expect(plain(rules, selector)?.['font-size']).toBe(size);
  });
});
