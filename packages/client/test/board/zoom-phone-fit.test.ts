/**
 * The card zoom on a phone (jsdom does no layout: the rules are checked on the stylesheet; measured in Chromium at 390 x 844 on a live game with an
 * equipped, enchanted, goaded, attacking creature with two granted keywords: before, the zoom was 851 px tall in a 480 px table that clips it, so the
 * attachment lines and every symbol callout were cut off; after, 473 px with every line on screen).
 */
import { describe, expect, it } from 'vitest';
import { cssOf } from '../css-rules';

// A phone held upright (a phone held sideways, at most 500 px tall, has its own layout).
const PHONE = '@media (max-width: 700px) and (min-height: 501px), (max-width: 1024px) and (orientation: portrait)';

/** The bodies of every `@media` block with this exact condition. */
function mediaBlocks(css: string, condition: string): string[] {
  const out: string[] = [];
  for (let at = css.indexOf(condition); at >= 0; at = css.indexOf(condition, at + 1)) {
    let depth = 0;
    for (let i = css.indexOf('{', at); i < css.length; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}' && --depth === 0) {
        out.push(css.slice(at, i + 1));
        break;
      }
    }
  }
  return out;
}

describe('the card zoom on a phone fits the table', () => {
  const phone = mediaBlocks(cssOf('board/board.css'), PHONE).join('\n');

  it('the picture goes on the left and the lines beside it, not under it', () => {
    expect(phone).toMatch(/\.zoom-col \{\s*display: grid;\s*grid-template-columns: minmax\(0, 42%\) minmax\(0, 1fr\);/);
    expect(phone).toMatch(/\.zoom-col > \* \{\s*grid-column: 2;/);
    expect(phone).toMatch(/\.zoom-col > \.zoom-card \{\s*grid-column: 1;\s*grid-row: 1 \/ 13;/);
  });

  it('the symbol callouts are never a list that cannot scroll (the zoom takes no pointer)', () => {
    expect(phone).toMatch(/\.zoom-symbols \{\s*width: auto;\s*max-height: none;\s*overflow: visible;/);
  });
});
