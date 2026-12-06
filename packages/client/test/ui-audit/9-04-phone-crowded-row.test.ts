import { describe, expect, it } from 'vitest';
import { cssOf } from '../css-rules';

const rule = (css: string, selector: string) => {
  const i = css.indexOf(`\n${selector} {`);
  expect(i).toBeGreaterThan(-1);
  return css.slice(i, css.indexOf('}', i));
};

describe('the other-permanents row on a phone', () => {
  it('asks for the width its cards need at the 26px card floor, not at a smaller row card width', () => {
    const css = cssOf('board/board.css');
    // the floor the cards are really drawn at
    expect(rule(css, '.bf-slot')).toMatch(/--row-cw: max\(min\(26px, var\(--cw-row, var\(--cw-near\)\)\)/);
    const others = rule(css, '.bf-others');
    expect(others).toMatch(/--others-cw: max\(min\(26px, var\(--cw-row, var\(--cw-near\)\)\), var\(--cw-eff\)\);/);
    // the later declarations win: both the width and the cap use the floored card width
    const width = others.lastIndexOf('  width:');
    const max = others.lastIndexOf('max-width:');
    expect(others.slice(width)).toMatch(/^ {2}width: calc\(var\(--units, 1\) \* var\(--others-cw\)/);
    expect(others.slice(max)).toMatch(/^max-width: calc\(var\(--units, 1\) \* var\(--others-cw\)/);
  });

  it('no look overrides that row\'s width', () => {
    for (const f of ['theme/sanctum.css', 'theme/lcars.css', 'theme/fracture.css', 'theme/neon-grid.css']) {
      expect(cssOf(f)).not.toMatch(/\.bf-others[^{]*\{[^}]*width/);
    }
  });
});
