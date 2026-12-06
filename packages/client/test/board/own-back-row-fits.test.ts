/**
 * The viewer's own battlefield: the row behind the creatures (lands, other permanents) takes only the height left under the creatures, so on a short
 * table (1366 x 768) it never hangs into the strip with the hand and the action buttons, which would cover a Saga at its right end. jsdom does no layout:
 * the rules are checked on the stylesheet (measured in Chromium at 1366 x 768: the back row ends at the battlefield's bottom, nothing over the Saga; at
 * 1920 x 1080 the sizes are unchanged).
 */
import { describe, expect, it } from 'vitest';
import { decl } from './css';

describe("the viewer's own back row fits its battlefield", () => {
  it('the own battlefield is a size container', () => {
    expect(decl('.side-bottom > .battlefield')['container-type']).toBe('size');
  });

  it('the back row width is capped by the height left under a creature card (100cqh of the own battlefield)', () => {
    const w = decl('.side-bottom .bf-support > .bf-row')['--cw-row'];
    expect(w).toMatch(/100cqh - var\(--cw-near\) \* var\(--ratio\)/);
    expect(w).toMatch(/calc\(var\(--cw-near\) \* 0\.78\)/); // never larger than before
  });
});

describe('the short-table marker rule still asks the table, not the own battlefield', () => {
  it('the table is a named size container and the max-height query names it', async () => {
    const { readFileSync } = await import('node:fs');
    const path = await import('node:path');
    const arena = readFileSync(path.resolve(__dirname, '../../src/board/arena.css'), 'utf8');
    expect(decl('.board-main')['container-name']).toBe('board-table');
    expect(arena).toMatch(/@container board-table \(max-height: 600px\) \{\s*\.marker \{/);
    expect(arena).not.toMatch(/@container \(max-height/);
  });
});
