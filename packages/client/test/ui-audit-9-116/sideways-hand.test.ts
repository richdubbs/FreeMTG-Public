/**
 * A small phone held sideways (568-667px wide, 320-375px high; the rail beside the table): the hand's cards were the width of the hand's cell divided
 * by the number of cards, 14-26px wide, too small to tell apart or to hit with a finger. The hand now also takes the empty cell to its right, the piles
 * and the disc stand closer, and the cards are still edge to edge (never covering one another). Measured live: 31-42px wide, battlefields unchanged.
 */
import { describe, expect, it } from 'vitest';
import { cssOf } from '../css-rules';

const QUERY = '@media (orientation: landscape) and (max-width: 700px) and (max-height: 500px) {';
const SMALL_SIDEWAYS = '@media (max-width: 700px) and (orientation: landscape) and (max-height: 500px) {';

const body = () => {
  const css = cssOf('board/board.css');
  const i = css.lastIndexOf(QUERY);
  expect(i).toBeGreaterThan(-1);
  const end = css.indexOf('\n@media', i + QUERY.length);
  return { css, i, body: css.slice(i, end === -1 ? undefined : end) };
};

describe('hand cards on a small phone held sideways', () => {
  it('comes after the small-sideways layout it builds on', () => {
    const { css, i } = body();
    expect(css.lastIndexOf(SMALL_SIDEWAYS)).toBeGreaterThan(-1);
    expect(i).toBeGreaterThan(css.lastIndexOf(SMALL_SIDEWAYS));
  });

  it('gives the hand the empty action cell to its right', () => {
    expect(body().body).toMatch(/\.side-bottom:not\(\.table-hud\) \.hand \{\s*grid-column: 2 \/ -1;/);
  });

  it('brings the piles and the disc closer together', () => {
    const { body: b } = body();
    expect(b).toMatch(/\.side-bottom:not\(\.table-hud\) \.seat-cluster \{\s*gap: 4px;/);
    expect(b).toMatch(/\.side-bottom:not\(\.table-hud\) \.piles \{\s*gap: 3px;/);
    expect(b).toMatch(/\.game-board \.side-bottom:not\(\.table-hud\) button\.pile \{\s*padding-inline: 0;/);
  });

  it('lets the cards use the whole width of the hand, still one card per share (edge to edge, no overlap)', () => {
    const { body: b } = body();
    expect(b).toMatch(/\.side-bottom:not\(\.table-hud\) \.hand-own \{\s*padding-inline: 0;/);
    expect(b).toMatch(/\.side-bottom:not\(\.table-hud\) \.hand-own \.hand-card \{\s*--hand-cw: min\(var\(--cw-hand\), calc\(100cqw \/ var\(--hand-n, 1\)\)\);/);
    expect(b).not.toMatch(/margin-left:\s*-|data-overlap/);
  });
});
