import { describe, expect, it } from 'vitest';
import { cssOf } from '../css-rules';

describe('the log drawer on a phone held sideways', () => {
  it('a short, wide window gives the log up to 420px of the table instead of 46%', () => {
    const css = cssOf('board/board.css');
    const i = css.lastIndexOf('@media (max-height: 500px) and (orientation: landscape) {');
    expect(i).toBeGreaterThan(-1);
    expect(css.slice(i)).toMatch(/^@media \(max-height: 500px\) and \(orientation: landscape\) \{\s*\.game-log \{\s*width: min\(420px, calc\(100% - 16px\)\);/);
  });

  it('the header never squeezes its More and close buttons: the turn filter gives way', () => {
    const css = cssOf('board/board.css');
    expect(css).toMatch(/\.log-header > button \{\s*flex: none;/);
    expect(css).toMatch(/\.log-filter \{\s*min-width: 0;/);
    expect(css).toMatch(/\.log-filter select \{\s*max-width: 100%;/);
  });
});
