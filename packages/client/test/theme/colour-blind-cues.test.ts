/**
 * Signals that must not rest on color alone: a chosen answer chip carries a tick in every look, and the LCARS narrow menu strip draws the current
 * screen's picture in the block's ink with a black bar along its foot.
 */
import { describe, expect, it } from 'vitest';
import { cssOf } from '../css-rules';

describe('chosen chips', () => {
  it('a selected or pressed chip gets a tick that screen readers skip', () => {
    const sheet = cssOf('prompts/prompts.css');
    const rule = sheet.match(/\.prompt-chip\.is-selected::before,\s*\.prompt-chip\[aria-selected='true'\]::before \{([^}]*)\}/);
    expect(rule).not.toBeNull();
    expect(rule![1]).toContain("content: '✓' / '';");
  });

  it('no look hides the tick', () => {
    for (const file of ['theme/lcars.css', 'theme/sanctum.css', 'theme/fracture.css', 'theme/neon-grid.css']) {
      expect(cssOf(file), file).not.toMatch(/prompt-chip[^{]*::before\s*\{[^}]*(content:\s*none|display:\s*none)/);
    }
  });
});

describe('LCARS narrow menu strip', () => {
  const sheet = cssOf('theme/lcars.css');
  const narrow = [...sheet.matchAll(/@media \(max-width: 760px\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join('\n');

  it("draws the current screen's picture in the block's ink, not the neon (the same color as the block)", () => {
    expect(narrow).toMatch(/\.app-nav-tab-active \.nav-icon,[\s\S]*?\{\s*color: var\(--lc-highlight-ink, #000\);\s*filter: none;/);
  });

  it('marks the current screen with a bar along the foot of its block', () => {
    expect(narrow).toMatch(/\.app-nav-tab-active:hover \{\s*box-shadow: inset 0 -6px 0 #000;/);
  });
});
