/**
 * The prompt text is where the keyboard lands after every answer (PromptBar moves the focus there). Its focus mark is hidden only for a mouse user:
 * a keyboard user keeps the theme's :focus-visible ring in every look (WCAG 2.4.7).
 */
import { describe, expect, it } from 'vitest';
import { cssOf, declarations } from '../css-rules';

const css = cssOf('prompts/prompts.css');

describe('prompt text focus mark', () => {
  it('the outline is removed only when the focus is not :focus-visible', () => {
    expect(declarations(css, '.prompt-text:focus:not(:focus-visible)').outline).toBe('none');
    // no rule that removes it for every focus (that would beat the base look's plain `:focus-visible` ring)
    expect(css).not.toMatch(/\.prompt-text:focus\s*\{[^}]*outline:\s*none/);
  });
});
