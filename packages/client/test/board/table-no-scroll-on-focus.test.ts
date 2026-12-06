/**
 * The table (`.board-main`) clips the hand's lower edge. A clipped box with `overflow: hidden` is still a scroll box: focusing a hand card (the
 * keyboard, or any `focus()` without preventScroll) scrolled the whole table up and hid the opponent's side until the next redraw. `overflow: clip`
 * clips the same way without being scrollable, so the table stays put.
 */
import { describe, expect, it } from 'vitest';
import { cssRules } from './css';

describe('table stays put when a hand card takes focus', () => {
  it('.board-main clips without being a scroll box', () => {
    const rules = cssRules().filter((r) => r.selectors.includes('.board-main') && r.decls.overflow !== undefined);
    expect(rules.length).toBeGreaterThan(0);
    for (const r of rules) expect(r.decls.overflow).toBe('clip');
  });

  it('no rule makes the table a scroll box again', () => {
    for (const r of cssRules()) {
      if (!r.selectors.some((s) => /(^|\s)\.board-main$/.test(s))) continue;
      for (const prop of ['overflow', 'overflow-y', 'overflow-block']) {
        const v = r.decls[prop];
        if (v !== undefined) expect(v, `${r.selectors.join(', ')} { ${prop} }`).not.toMatch(/hidden|auto|scroll/);
      }
    }
  });
});
