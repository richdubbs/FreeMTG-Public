/**
 * Browser zoom and bigger text, what was left: the turn steps in the rail were 7.5-8px and cut in their cells on narrow rails, the player's name was
 * cut in the life disc, and on a laptop at 200% zoom (a 683x384 window) the hand showed only the top strip of its cards. jsdom does no layout: the
 * rules are checked on the stylesheets; the layout was measured in Chromium at 100% to 200% zoom, laptop and tablet, in all four looks.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { cssRules } from '../board/css';

const BOARD = cssRules();
const SANCTUM = cssRules(readFileSync(path.resolve(__dirname, '../../src/theme/sanctum.css'), 'utf8'));
const find = (rules: typeof BOARD, selector: string, media?: string) =>
  // a selector with a comma inside :is() comes back split at it: compare the whole list too
  rules.filter((r) => (r.selectors.includes(selector) || r.selectors.join(', ') === selector) && r.media === media).at(-1)?.decls;
const RAIL = '@container board-rail (max-width: 28rem)';

describe('the turn steps', () => {
  it('follow the text size, in every look', () => {
    expect(find(BOARD, '.phase-step')?.['font-size']).toBe('0.6875rem');
    expect(find(SANCTUM, ":root[data-ui='sanctum'] .phase-step")?.['font-size']).toBe('0.6875rem');
  });

  it('the rail is a named container, so the strip follows its width', () => {
    expect(find(BOARD, '.board-side')?.['container-name']).toBe('board-rail');
  });

  it('a narrow rail keeps all twelve on one row, each stop light under its own step', () => {
    expect(find(BOARD, '.board-side > .phase-bar', RAIL)?.['grid-template-columns']).toBe('1.5em repeat(12, minmax(0, 1fr))');
    expect(find(BOARD, '.board-side > .phase-bar > :is(.phase-row, .stop-row)', RAIL)?.display).toBe('contents');
    expect(find(BOARD, '.board-side > .phase-bar > :is(.phase-head, .stop-caption)', RAIL)?.['grid-column']).toBe('1 / -1');
  });

  it('never grow wider than their cell, over any look', () => {
    expect(find(BOARD, ':is(:root, :root[data-ui]) .phase-bar .phase-step', RAIL)?.['font-size']).toMatch(/^clamp\(0\.47rem, calc\(\(100cqi - \d+px\) \/ \d+\), 0\.625rem\)$/);
  });
});

describe('the life disc', () => {
  it('the name may run over the disc rim, so "Computer" is not cut', () => {
    const d = find(BOARD, '.player-id.is-clickable');
    expect(d?.left).toBe('-10%');
    expect(d?.right).toBe('-10%');
  });
});

describe('the hand in a short narrow window held sideways', () => {
  it('the piles and disc stand beside the battlefield, and the hand takes their line', () => {
    const m = '@container board-table (min-width: 400px)';
    expect(find(BOARD, '.side-bottom:not(.table-hud) .seat-cluster', m)?.['grid-row']).toBe('1');
    expect(find(BOARD, '.side-bottom:not(.table-hud) > .battlefield', m)?.['grid-column']).toBe('2');
    expect(find(BOARD, ':is(:root, :root[data-ui]) .side-bottom:not(.table-hud) .hand-own', m)?.height).toBe('calc(var(--cw-hand) * var(--ratio) * 0.6 + 10px)');
  });
});
